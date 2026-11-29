import re
from typing import Dict, Any, List
import requests
import yt_dlp

try:
    from backend.config import FFMPEG_EXE, MAX_VIDEO_DURATION_SEC
except ImportError:
    from config import FFMPEG_EXE, MAX_VIDEO_DURATION_SEC

YOUTUBE_REGEX = (
    r"(?:https?:\/\/)?(?:[a-zA-Z0-9_-]+\.)?"
    r"(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/|v\/)|youtu\.be\/)"
    r"([a-zA-Z0-9_-]{11})"
)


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


def _classify_availability(info: Dict[str, Any]) -> Dict[str, Any]:
    """Honest assessment of whether the source can be acquired compliantly without bypassing restrictions."""
    if info.get("is_live"):
        return {
            "can_acquire_direct": False,
            "availability_status": "live_stream",
            "availability_reason": "This is an active live stream. Upload a recorded video file once the stream ends.",
        }
    if info.get("age_limit") and int(info.get("age_limit") or 0) >= 18:
        return {
            "can_acquire_direct": False,
            "availability_status": "restricted",
            "availability_reason": "Age-restricted or login-gated videos cannot be fetched automatically. Please upload your original video file instead.",
        }
    duration = int(info.get("duration") or 0)
    if duration > MAX_VIDEO_DURATION_SEC:
        max_min = MAX_VIDEO_DURATION_SEC // 60
        return {
            "can_acquire_direct": False,
            "availability_status": "exceeds_limit",
            "availability_reason": f"Video duration exceeds the server limit of {max_min} minutes.",
        }

    formats = info.get("formats") or []
    has_drm = any(f.get("has_drm") for f in formats)
    if has_drm:
        return {
            "can_acquire_direct": False,
            "availability_status": "drm_protected",
            "availability_reason": "This video uses DRM protection and cannot be downloaded. Please upload an authorized original video file.",
        }

    playable = [
        f for f in formats
        if f.get("url") and not f.get("has_drm") and f.get("vcodec") != "none"
    ]
    if playable:
        return {
            "can_acquire_direct": True,
            "availability_status": "available",
            "availability_reason": "Public non-DRM video stream metadata verified and ready to clip.",
        }

    return {
        "can_acquire_direct": False,
        "availability_status": "unavailable",
        "availability_reason": "No direct downloadable stream is exposed for this video. Please upload your original video file instead.",
    }


def _fetch_oembed_fallback(video_id: str, url: str) -> Dict[str, Any]:
    oembed_url = f"https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v={video_id}&format=json"
    try:
        res = requests.get(oembed_url, timeout=8)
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
                "availability_reason": "Direct stream access is restricted or unavailable for this URL. Upload your original video file to process clips.",
            }
    except Exception:
        pass

    return {
        "video_id": video_id,
        "title": f"YouTube Video ({video_id})",
        "duration": 0,
        "thumbnail": f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg",
        "channel_name": "Unknown Channel",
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
        "availability_status": "unavailable",
        "availability_reason": "We couldn't access this video's media stream. Upload your original video file instead.",
    }


def get_youtube_metadata(url: str) -> Dict[str, Any]:
    if not is_valid_youtube_url(url):
        raise ValueError("Please enter a valid supported YouTube video URL.")

    video_id = extract_youtube_video_id(url)
    canonical_url = f"https://www.youtube.com/watch?v={video_id}"

    ydl_opts = {
        "skip_download": True,
        "quiet": True,
        "no_warnings": True,
        "extract_flat": False,
        "noplaylist": True,
        "socket_timeout": 15,
        "extractor_args": {"youtube": {"player_client": ["android", "ios", "web"]}},
        "ffmpeg_location": FFMPEG_EXE,
    }

    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(canonical_url, download=False)
            if not info:
                return _fetch_oembed_fallback(video_id, canonical_url)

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

            return {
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
                **avail,
            }
    except Exception as exc:
        print(f"[youtube_service] yt-dlp metadata error for {video_id}: {exc}")
        return _fetch_oembed_fallback(video_id, canonical_url)
