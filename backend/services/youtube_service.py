import base64
import logging
import os
import re
import shutil
import threading
import time
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional

import requests
import yt_dlp

try:
    from backend.config import (
        CREDENTIALS_DIR,
        FFMPEG_EXE,
        MAX_VIDEO_DURATION_SEC,
        YOUTUBE_API_KEY,
        YOUTUBE_COOKIES,
        YOUTUBE_COOKIES_B64,
        YOUTUBE_COOKIES_FILE,
        YOUTUBE_METADATA_TIMEOUT_SEC,
        YOUTUBE_PLAYER_CLIENTS,
        YOUTUBE_PROXY_URL,
        YOUTUBE_RETRY_ATTEMPTS,
        YOUTUBE_RETRY_BACKOFF_SEC,
    )
except ImportError:
    from config import (
        CREDENTIALS_DIR,
        FFMPEG_EXE,
        MAX_VIDEO_DURATION_SEC,
        YOUTUBE_API_KEY,
        YOUTUBE_COOKIES,
        YOUTUBE_COOKIES_B64,
        YOUTUBE_COOKIES_FILE,
        YOUTUBE_METADATA_TIMEOUT_SEC,
        YOUTUBE_PLAYER_CLIENTS,
        YOUTUBE_PROXY_URL,
        YOUTUBE_RETRY_ATTEMPTS,
        YOUTUBE_RETRY_BACKOFF_SEC,
    )

logger = logging.getLogger("tm_clipper.youtube_service")

# Required structured error codes
YOUTUBE_BOT_VERIFICATION_REQUIRED = "YOUTUBE_BOT_VERIFICATION_REQUIRED"
YOUTUBE_VIDEO_UNAVAILABLE = "YOUTUBE_VIDEO_UNAVAILABLE"
YOUTUBE_PRIVATE_VIDEO = "YOUTUBE_PRIVATE_VIDEO"
YOUTUBE_REGION_RESTRICTED = "YOUTUBE_REGION_RESTRICTED"
YOUTUBE_DOWNLOAD_FAILED = "YOUTUBE_DOWNLOAD_FAILED"
YOUTUBE_METADATA_FAILED = "YOUTUBE_METADATA_FAILED"

YOUTUBE_REGEX = (
    r"(?:https?:\/\/)?(?:[a-zA-Z0-9_-]+\.)?"
    r"(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/|v\/)|youtu\.be\/)"
    r"([a-zA-Z0-9_-]{11})"
)

_COOKIE_LOCK = threading.Lock()
_COOKIES_B64_PATH = CREDENTIALS_DIR / ".yt_cookies.txt"


class YouTubeExtractionError(Exception):
    """Structured error raised for YouTube metadata or download extraction failures."""

    def __init__(
        self,
        error_code: str,
        message: str,
        http_status: int = 502,
        fallback_available: bool = True,
        retryable: bool = False,
        partial_metadata: Optional[Dict[str, Any]] = None,
    ):
        super().__init__(message)
        self.error_code = error_code
        self.message = message
        self.http_status = http_status
        self.fallback_available = fallback_available
        self.retryable = retryable
        self.partial_metadata = partial_metadata


def sanitize_log_message(text: str) -> str:
    """Removes local cookie paths, proxy credentials, and query tokens from log lines."""
    if not text:
        return ""
    cleaned = re.sub(r"([A-Za-z]:)?[^\s'\"]*cookie[^\s'\"]*", "[redacted-cookie-path]", str(text), flags=re.IGNORECASE)
    cleaned = re.sub(r"(Cookie|Authorization|Set-Cookie)\s*:\s*[^\r\n]+", r"\1: [redacted]", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"(https?|socks5h?)://[^:\s/@]+:[^@\s/@]+@", r"\1://[redacted]@", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"([?&](?:token|st|key|signature|sig|auth)=)[^&\s]+", r"\1[redacted]", cleaned, flags=re.IGNORECASE)
    return cleaned


def resolve_server_cookie_file() -> Optional[str]:
    """
    Returns an existing server-side cookiefile path if explicitly configured by the operator.
    Supports YOUTUBE_COOKIES_FILE, YOUTUBE_COOKIES (raw Netscape text), or YOUTUBE_COOKIES_B64 (base64 or raw).
    Never logs cookie contents or paths and never reads browser cookies automatically.
    """
    if YOUTUBE_COOKIES_FILE:
        cand = Path(YOUTUBE_COOKIES_FILE)
        if cand.is_file() and os.access(cand, os.R_OK):
            return str(cand)

    raw_env_val = YOUTUBE_COOKIES or YOUTUBE_COOKIES_B64
    if raw_env_val:
        with _COOKIE_LOCK:
            try:
                if not _COOKIES_B64_PATH.exists() or _COOKIES_B64_PATH.stat().st_size == 0:
                    if raw_env_val.lstrip().startswith("#") or "\t" in raw_env_val:
                        normalized = raw_env_val.replace("\r\n", "\n").strip() + "\n"
                        raw_bytes = normalized.encode("utf-8")
                    else:
                        cleaned_b64 = re.sub(r"\s+", "", raw_env_val)
                        raw_bytes = base64.b64decode(cleaned_b64.encode("ascii"), validate=True)
                        # Ensure Unix LF line endings for Netscape cookies on Linux containers
                        raw_bytes = raw_bytes.replace(b"\r\n", b"\n")
                    _COOKIES_B64_PATH.parent.mkdir(parents=True, exist_ok=True)
                    with open(_COOKIES_B64_PATH, "wb") as f:
                        f.write(raw_bytes)
                    try:
                        os.chmod(_COOKIES_B64_PATH, 0o600)
                    except OSError:
                        pass
                if _COOKIES_B64_PATH.is_file() and _COOKIES_B64_PATH.stat().st_size > 0:
                    return str(_COOKIES_B64_PATH)
            except Exception:
                logger.warning("[youtube_service] Failed to initialize server-configured cookie file (invalid format).")
    return None


def build_ydl_base_opts(
    *,
    socket_timeout: int = YOUTUBE_METADATA_TIMEOUT_SEC,
    extra_opts: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Builds shared, production-safe yt-dlp options with supported Deno/Node JS runtime."""
    js_runtimes: Dict[str, Dict[str, Any]] = {}
    if shutil.which("deno"):
        js_runtimes["deno"] = {}
    elif shutil.which("node"):
        js_runtimes["node"] = {}

    cookie_path = resolve_server_cookie_file()
    if cookie_path and not os.getenv("YOUTUBE_PLAYER_CLIENTS", "").strip():
        clients = ["web", "mweb"]
    else:
        clients = list(YOUTUBE_PLAYER_CLIENTS)

    opts: Dict[str, Any] = {
        "quiet": True,
        "no_warnings": True,
        "noplaylist": True,
        "socket_timeout": max(5, int(socket_timeout)),
        "retries": 2,
        "fragment_retries": 2,
        "extractor_args": {"youtube": {"player_client": clients}},
        "remote_components": ["ejs:github"],
        "ffmpeg_location": FFMPEG_EXE,
    }
    if js_runtimes:
        opts["js_runtimes"] = js_runtimes
    if YOUTUBE_PROXY_URL:
        opts["proxy"] = YOUTUBE_PROXY_URL
    if cookie_path:
        opts["cookiefile"] = cookie_path
    if extra_opts:
        opts.update(extra_opts)
    return opts


def is_valid_youtube_url(url: str) -> bool:
    if not url:
        return False
    return bool(re.search(YOUTUBE_REGEX, url.strip()))


def extract_youtube_video_id(url: str) -> str:
    if not url:
        return ""
    match = re.search(YOUTUBE_REGEX, url.strip())
    return match.group(1) if match else ""


def parse_timestamps_from_text(text: str) -> List[Dict[str, Any]]:
    found = []
    if not text:
        return found
    pattern = r"(?:^|\n)\s*(\b(?:(\d{1,2}):)?([0-5]?\d):([0-5]\d)\b)\s*[-–—:]?\s*(.{0,80})"
    for match in re.finditer(pattern, text):
        raw = match.group(1)
        label = (match.group(5) or "").strip()
        parts = [int(p) for p in raw.split(":")]
        if len(parts) == 3:
            sec = parts[0] * 3600 + parts[1] * 60 + parts[2]
        else:
            sec = parts[0] * 60 + parts[1]
        found.append({"raw": raw, "seconds": sec, "label": label})
    return found


def classify_ytdlp_error(
    exc: Exception,
    default_code: str = YOUTUBE_METADATA_FAILED,
) -> YouTubeExtractionError:
    """Maps raw yt-dlp exceptions to structured TM Clipper error codes and HTTP status codes."""
    if isinstance(exc, YouTubeExtractionError):
        return exc

    msg = str(exc or "").lower()

    if any(k in msg for k in [
        "sign in to confirm you're not a bot",
        "sign in to confirm you\u2019re not a bot",
        "confirm you're not a bot",
        "confirm you are not a bot",
        "use --cookies-from-browser",
        "sign in to confirm",
        "login required",
    ]):
        return YouTubeExtractionError(
            error_code=YOUTUBE_BOT_VERIFICATION_REQUIRED,
            message="YouTube requires additional verification. This video cannot currently be processed from this server without configured YouTube session cookies.",
            http_status=403,
            fallback_available=False,
            retryable=False,
        )

    if any(k in msg for k in ["private video", "this video is private"]):
        return YouTubeExtractionError(
            error_code=YOUTUBE_PRIVATE_VIDEO,
            message="This YouTube video is private and cannot currently be processed.",
            http_status=403,
            fallback_available=False,
            retryable=False,
        )

    if any(k in msg for k in [
        "not available in your country",
        "blocked it in your country",
        "geo-restricted",
        "region restricted",
        "uploader has not made this video available",
    ]):
        return YouTubeExtractionError(
            error_code=YOUTUBE_REGION_RESTRICTED,
            message="This video is region-restricted and cannot currently be processed from this server.",
            http_status=403,
            fallback_available=False,
            retryable=False,
        )

    if any(k in msg for k in [
        "video unavailable",
        "this video is no longer available",
        "has been removed",
        "does not exist",
        "account associated with this video has been terminated",
        "copyright claim",
        "members-only",
        "join this channel",
    ]):
        return YouTubeExtractionError(
            error_code=YOUTUBE_VIDEO_UNAVAILABLE,
            message="This video is unavailable or restricted on YouTube and cannot currently be processed.",
            http_status=404,
            fallback_available=False,
            retryable=False,
        )

    is_timeout = isinstance(exc, TimeoutError) or any(k in msg for k in ["timed out", "timeout", "read timed out"])
    is_transient = is_timeout or any(k in msg for k in [
        "429",
        "too many requests",
        "502",
        "503",
        "504",
        "connection reset",
        "connection aborted",
        "temporary failure",
        "ssl",
        "eof occurred",
        "incomplete read",
    ])

    if is_timeout:
        return YouTubeExtractionError(
            error_code=default_code,
            message="YouTube request timed out while processing this video. Please retry.",
            http_status=504,
            fallback_available=False,
            retryable=True,
        )

    if is_transient:
        return YouTubeExtractionError(
            error_code=default_code,
            message="Temporary network error communicating with YouTube. Please retry.",
            http_status=502,
            fallback_available=False,
            retryable=True,
        )

    if default_code == YOUTUBE_DOWNLOAD_FAILED:
        return YouTubeExtractionError(
            error_code=YOUTUBE_DOWNLOAD_FAILED,
            message="Could not download this video from YouTube. This video cannot currently be processed.",
            http_status=502,
            fallback_available=False,
            retryable=False,
        )

    return YouTubeExtractionError(
        error_code=YOUTUBE_METADATA_FAILED,
        message="Could not load video information from YouTube.",
        http_status=502,
        fallback_available=False,
        retryable=False,
    )


def run_with_backoff(
    operation: Callable[[], Any],
    *,
    default_code: str,
    context_label: str,
    max_attempts: int = YOUTUBE_RETRY_ATTEMPTS,
    base_delay: float = YOUTUBE_RETRY_BACKOFF_SEC,
) -> Any:
    """Runs a yt-dlp operation, retrying only on transient errors with exponential backoff."""
    last_err: Optional[YouTubeExtractionError] = None
    attempts = max(1, int(max_attempts))

    for attempt in range(attempts):
        try:
            return operation()
        except Exception as exc:
            classified = classify_ytdlp_error(exc, default_code=default_code)
            last_err = classified
            safe_msg = sanitize_log_message(str(exc))
            logger.warning(
                "[youtube_service] %s failed (attempt %d/%d, code=%s, retryable=%s): %s",
                context_label,
                attempt + 1,
                attempts,
                classified.error_code,
                classified.retryable,
                safe_msg,
            )
            if not classified.retryable or attempt + 1 >= attempts:
                raise classified
            delay = min(10.0, base_delay * (2 ** attempt))
            time.sleep(delay)

    if last_err:
        raise last_err
    raise YouTubeExtractionError(default_code, "YouTube extraction failed.")


def _classify_availability(info: Dict[str, Any]) -> Dict[str, Any]:
    """Assesses whether extracted non-DRM metadata provides an acquirable direct stream."""
    if info.get("is_live"):
        return {
            "can_acquire_direct": False,
            "availability_status": "live_stream",
            "availability_reason": "This is an active live stream and cannot currently be processed.",
            "error_code": YOUTUBE_VIDEO_UNAVAILABLE,
            "http_status": 422,
        }
    if info.get("age_limit") and int(info.get("age_limit") or 0) >= 18:
        return {
            "can_acquire_direct": False,
            "availability_status": "restricted",
            "availability_reason": "YouTube requires additional verification for this video.",
            "error_code": YOUTUBE_BOT_VERIFICATION_REQUIRED,
            "http_status": 403,
        }
    duration = int(info.get("duration") or 0)
    if duration > MAX_VIDEO_DURATION_SEC:
        max_min = MAX_VIDEO_DURATION_SEC // 60
        return {
            "can_acquire_direct": False,
            "availability_status": "exceeds_limit",
            "availability_reason": f"Video duration exceeds the server limit of {max_min} minutes.",
            "error_code": YOUTUBE_VIDEO_UNAVAILABLE,
            "http_status": 422,
        }

    formats = info.get("formats") or []
    if any(f.get("has_drm") for f in formats):
        return {
            "can_acquire_direct": False,
            "availability_status": "drm_protected",
            "availability_reason": "This video uses DRM protection and cannot currently be processed.",
            "error_code": YOUTUBE_VIDEO_UNAVAILABLE,
            "http_status": 403,
        }

    playable = [
        f for f in formats
        if f.get("url") and not f.get("has_drm") and f.get("vcodec") != "none"
    ]
    if playable:
        return {
            "can_acquire_direct": True,
            "availability_status": "available",
            "availability_reason": "Video information loaded successfully.",
        }

    return {
        "can_acquire_direct": False,
        "availability_status": "unavailable",
        "availability_reason": "This video cannot currently be processed from URL.",
        "error_code": YOUTUBE_VIDEO_UNAVAILABLE,
        "http_status": 422,
    }


def _parse_iso8601_duration(iso_str: str) -> int:
    if not iso_str:
        return 0
    m = re.match(r"^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$", iso_str.strip())
    if not m:
        return 0
    hours = int(m.group(1) or 0)
    minutes = int(m.group(2) or 0)
    seconds = int(m.group(3) or 0)
    return hours * 3600 + minutes * 60 + seconds


def fetch_youtube_data_api_metadata(video_id: str) -> Optional[Dict[str, Any]]:
    """
    Uses official YouTube Data API v3 (when YOUTUBE_API_KEY is configured) to retrieve
    accurate duration, statistics, description timestamps, and channel details.
    """
    if not YOUTUBE_API_KEY or not video_id:
        return None
    try:
        res = requests.get(
            "https://www.googleapis.com/youtube/v3/videos",
            params={
                "part": "snippet,contentDetails,statistics,status",
                "id": video_id,
                "key": YOUTUBE_API_KEY,
            },
            timeout=8,
        )
        if not res.ok:
            return None
        items = res.json().get("items") or []
        if not items:
            return None
        item = items[0]
        snippet = item.get("snippet") or {}
        content = item.get("contentDetails") or {}
        stats = item.get("statistics") or {}
        thumbs = snippet.get("thumbnails") or {}
        thumb_url = (
            (thumbs.get("maxres") or {}).get("url")
            or (thumbs.get("standard") or {}).get("url")
            or (thumbs.get("high") or {}).get("url")
            or f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg"
        )
        description = snippet.get("description") or ""
        return {
            "video_id": video_id,
            "title": snippet.get("title") or f"YouTube Video ({video_id})",
            "duration": _parse_iso8601_duration(content.get("duration", "")),
            "thumbnail": thumb_url,
            "channel_name": snippet.get("channelTitle") or "Unknown Channel",
            "view_count": int(stats["viewCount"]) if stats.get("viewCount") is not None else None,
            "like_count": int(stats["likeCount"]) if stats.get("likeCount") is not None else None,
            "comment_count": int(stats["commentCount"]) if stats.get("commentCount") is not None else None,
            "description": description[:1500],
            "category": "General",
            "tags": (snippet.get("tags") or [])[:12],
            "chapters": [],
            "description_timestamps": parse_timestamps_from_text(description),
            "embed_url": f"https://www.youtube.com/embed/{video_id}",
            "can_acquire_direct": False,
            "availability_status": "metadata_only",
            "availability_reason": "Video metadata loaded via YouTube Data API, but direct stream extraction on this server requires verification.",
        }
    except Exception as exc:
        logger.warning("[youtube_service] YouTube Data API v3 lookup failed: %s", sanitize_log_message(str(exc)))
        return None


def fetch_youtube_transcript_cues(video_id: str, languages: Optional[List[str]] = None) -> List[Dict[str, Any]]:
    """Fetches timestamped public captions via youtube-transcript-api (v0.6+ or v1.x)."""
    if not video_id:
        return []
    langs = languages or ["en", "en-US", "hi", "a.en"]
    try:
        from youtube_transcript_api import YouTubeTranscriptApi
    except ImportError:
        return []

    raw_items = None
    try:
        api_obj = YouTubeTranscriptApi()
        if hasattr(api_obj, "fetch"):
            fetched = api_obj.fetch(video_id, languages=langs)
            raw_items = [
                {
                    "start": getattr(s, "start", 0.0),
                    "duration": getattr(s, "duration", 0.0),
                    "text": getattr(s, "text", ""),
                }
                for s in fetched
            ]
        elif hasattr(YouTubeTranscriptApi, "get_transcript"):
            raw_items = YouTubeTranscriptApi.get_transcript(video_id, languages=langs)
    except Exception:
        return []

    if not raw_items:
        return []

    cues: List[Dict[str, Any]] = []
    for idx, entry in enumerate(raw_items):
        text = re.sub(r"\s+", " ", str(entry.get("text") or "")).strip()
        if not text:
            continue
        start = round(float(entry.get("start") or 0.0), 3)
        dur = max(0.2, float(entry.get("duration") or 2.0))
        cues.append({
            "index": idx + 1,
            "start": start,
            "end": round(start + dur, 3),
            "text": text,
        })
    return cues


def fetch_oembed_preview(video_id: str) -> Optional[Dict[str, Any]]:
    """
    Retrieves safe preview metadata via official YouTube Data API v3 (if key configured)
    or public oEmbed when direct yt-dlp extraction is blocked.
    """
    api_meta = fetch_youtube_data_api_metadata(video_id)
    if api_meta:
        return api_meta

    oembed_url = f"https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v={video_id}&format=json"
    try:
        res = requests.get(oembed_url, timeout=6)
        if res.ok:
            data = res.json()
            return {
                "video_id": video_id,
                "title": data.get("title") or f"YouTube Video ({video_id})",
                "duration": 0,
                "thumbnail": data.get("thumbnail_url") or f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg",
                "channel_name": data.get("author_name") or "Unknown Channel",
                "view_count": None,
                "like_count": None,
                "comment_count": None,
                "description": "",
                "category": "General",
                "tags": [],
                "chapters": [],
                "description_timestamps": [],
                "embed_url": f"https://www.youtube.com/embed/{video_id}",
                "can_acquire_direct": False,
                "availability_status": "metadata_only",
                "availability_reason": "This video cannot currently be processed directly from this server.",
            }
    except Exception:
        pass
    return None


def get_youtube_metadata(url: str) -> Dict[str, Any]:
    if not is_valid_youtube_url(url):
        raise YouTubeExtractionError(
            error_code=YOUTUBE_METADATA_FAILED,
            message="Please enter a valid supported YouTube video URL.",
            http_status=400,
            fallback_available=False,
            retryable=False,
        )

    video_id = extract_youtube_video_id(url)
    canonical_url = f"https://www.youtube.com/watch?v={video_id}"
    ydl_opts = build_ydl_base_opts(
        socket_timeout=YOUTUBE_METADATA_TIMEOUT_SEC,
        extra_opts={"skip_download": True, "extract_flat": False},
    )

    def _extract():
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            extracted = ydl.extract_info(canonical_url, download=False)
            if not extracted:
                raise YouTubeExtractionError(
                    error_code=YOUTUBE_METADATA_FAILED,
                    message="Could not retrieve video metadata from YouTube.",
                    http_status=502,
                    fallback_available=False,
                    retryable=True,
                )
            return extracted

    try:
        info = run_with_backoff(
            _extract,
            default_code=YOUTUBE_METADATA_FAILED,
            context_label=f"metadata({video_id})",
        )
    except YouTubeExtractionError as err:
        if err.error_code in {
            YOUTUBE_BOT_VERIFICATION_REQUIRED,
            YOUTUBE_REGION_RESTRICTED,
            YOUTUBE_METADATA_FAILED,
        }:
            err.partial_metadata = fetch_oembed_preview(video_id)
        raise

    title = info.get("title") or f"YouTube Video ({video_id})"
    duration = int(info.get("duration") or 0)
    thumbnail = info.get("thumbnail") or f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg"
    channel = info.get("channel") or info.get("uploader") or "Unknown Channel"
    view_count = info.get("view_count")
    like_count = info.get("like_count")
    comment_count = info.get("comment_count")
    description = info.get("description") or ""
    categories = info.get("categories") or ["General"]
    tags = info.get("tags") or []
    chapters = info.get("chapters") or []
    desc_timestamps = parse_timestamps_from_text(description)
    avail = _classify_availability(info)

    metadata = {
        "video_id": video_id,
        "title": title,
        "duration": duration,
        "thumbnail": thumbnail,
        "channel_name": channel,
        "view_count": int(view_count) if view_count is not None else None,
        "like_count": int(like_count) if like_count is not None else None,
        "comment_count": int(comment_count) if comment_count is not None else None,
        "description": description[:1500],
        "category": categories[0] if categories else "General",
        "tags": tags[:12],
        "chapters": [
            {
                "start_time": float(c.get("start_time", 0)),
                "end_time": float(c.get("end_time", 0)),
                "title": c.get("title", ""),
            }
            for c in chapters
        ],
        "description_timestamps": desc_timestamps,
        "embed_url": f"https://www.youtube.com/embed/{video_id}",
        "can_acquire_direct": avail["can_acquire_direct"],
        "availability_status": avail["availability_status"],
        "availability_reason": avail["availability_reason"],
    }

    if not avail["can_acquire_direct"]:
        raise YouTubeExtractionError(
            error_code=avail.get("error_code", YOUTUBE_VIDEO_UNAVAILABLE),
            message=avail["availability_reason"],
            http_status=int(avail.get("http_status", 422)),
            fallback_available=True,
            retryable=False,
            partial_metadata=metadata,
        )

    return metadata
