import logging
import os
import re
import threading
import time
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional

import yt_dlp

try:
    from backend.config import (
        BASE_DIR,
        MAX_UPLOAD_MB,
        MAX_VIDEO_DURATION_SEC,
        SESSIONS_DIR,
        YOUTUBE_DOWNLOAD_TIMEOUT_SEC,
    )
    from backend.services.youtube_service import (
        YOUTUBE_BOT_VERIFICATION_REQUIRED,
        YOUTUBE_DOWNLOAD_FAILED,
        YOUTUBE_VIDEO_UNAVAILABLE,
        YouTubeExtractionError,
        build_ydl_base_opts,
        extract_youtube_video_id,
        fetch_youtube_transcript_cues,
        is_valid_youtube_url,
        run_with_backoff,
        sanitize_log_message,
    )
except ImportError:
    from config import (
        BASE_DIR,
        MAX_UPLOAD_MB,
        MAX_VIDEO_DURATION_SEC,
        SESSIONS_DIR,
        YOUTUBE_DOWNLOAD_TIMEOUT_SEC,
    )
    from services.youtube_service import (
        YOUTUBE_BOT_VERIFICATION_REQUIRED,
        YOUTUBE_DOWNLOAD_FAILED,
        YOUTUBE_VIDEO_UNAVAILABLE,
        YouTubeExtractionError,
        build_ydl_base_opts,
        extract_youtube_video_id,
        fetch_youtube_transcript_cues,
        is_valid_youtube_url,
        run_with_backoff,
        sanitize_log_message,
    )

logger = logging.getLogger("tm_clipper.media_source_service")

_DOWNLOAD_REGISTRY_LOCK = threading.Lock()
_ACTIVE_DOWNLOADS: set[str] = set()


class SourceUnavailableError(YouTubeExtractionError):
    """Raised when remote source media cannot be compliantly acquired."""

    def __init__(
        self,
        message: str,
        error_code: str = YOUTUBE_DOWNLOAD_FAILED,
        http_status: int = 502,
        retryable: bool = False,
    ):
        super().__init__(
            error_code=error_code,
            message=message,
            http_status=http_status,
            fallback_available=True,
            retryable=retryable,
        )


def get_isolated_project_dirs(session_id: str, project_id: str) -> Dict[str, Path]:
    proj_root = SESSIONS_DIR / session_id / "projects" / project_id
    dirs = {
        "root": proj_root,
        "source": proj_root / "source",
        "clips": proj_root / "clips",
        "thumbnails": proj_root / "thumbnails",
        "subtitles": proj_root / "subtitles",
        "exports": proj_root / "exports",
        "watermarks": proj_root / "watermarks",
    }
    for d in dirs.values():
        d.mkdir(parents=True, exist_ok=True)
    return dirs


def parse_vtt_or_srt(sub_path: str) -> List[Dict[str, Any]]:
    """Parses a VTT or SRT file into normalized subtitle cues [{index, start, end, text}]."""
    if not sub_path or not os.path.exists(sub_path):
        return []

    with open(sub_path, "r", encoding="utf-8", errors="replace") as f:
        raw = f.read()

    cues: List[Dict[str, Any]] = []
    time_re = re.compile(
        r"(?:(\d{1,2}):)?(\d{2}):(\d{2})[.,](\d{3})\s*-->\s*(?:(\d{1,2}):)?(\d{2}):(\d{2})[.,](\d{3})"
    )

    blocks = re.split(r"\r?\n\r?\n+", raw.strip())
    for block in blocks:
        lines = [ln.strip() for ln in block.splitlines() if ln.strip()]
        if not lines:
            continue
        m = None
        time_idx = -1
        for i, ln in enumerate(lines):
            m = time_re.search(ln)
            if m:
                time_idx = i
                break
        if not m:
            continue

        h1, m1, s1, ms1, h2, m2, s2, ms2 = m.groups()
        start = int(h1 or 0) * 3600 + int(m1) * 60 + int(s1) + int(ms1) / 1000.0
        end = int(h2 or 0) * 3600 + int(m2) * 60 + int(s2) + int(ms2) / 1000.0

        text_lines = lines[time_idx + 1 :]
        clean_text = re.sub(r"<[^>]+>", "", " ".join(text_lines)).strip()
        if not clean_text or end <= start:
            continue

        if cues and cues[-1]["text"] == clean_text and abs(cues[-1]["end"] - start) < 0.8:
            cues[-1]["end"] = max(cues[-1]["end"], end)
            continue

        cues.append({
            "index": len(cues) + 1,
            "start": round(start, 3),
            "end": round(end, 3),
            "text": clean_text,
        })

    return cues


def acquire_youtube_source(
    url: str,
    session_id: str,
    project_id: str,
    progress_callback: Optional[Callable[[int], None]] = None,
) -> Dict[str, Any]:
    """
    Compliantly acquires a publicly accessible, non-DRM YouTube video into the isolated session folder.
    Enforces duplicate-download locking, download timeouts, exponential backoff on transient failures,
    and sanitized error logging without bypassing restrictions or exposing cookies.
    """
    if not is_valid_youtube_url(url):
        raise SourceUnavailableError(
            "Please enter a valid supported YouTube video URL.",
            error_code=YOUTUBE_DOWNLOAD_FAILED,
            http_status=400,
        )

    video_id = extract_youtube_video_id(url)
    lock_key = f"{session_id}:{video_id}"
    with _DOWNLOAD_REGISTRY_LOCK:
        if lock_key in _ACTIVE_DOWNLOADS:
            raise SourceUnavailableError(
                "A download for this video is already in progress. Please wait for it to finish.",
                error_code=YOUTUBE_DOWNLOAD_FAILED,
                http_status=409,
                retryable=True,
            )
        _ACTIVE_DOWNLOADS.add(lock_key)

    try:
        canonical_url = f"https://www.youtube.com/watch?v={video_id}"
        dirs = get_isolated_project_dirs(session_id, project_id)
        out_template = str(dirs["source"] / f"source_{video_id}.%(ext)s")
        started_at = time.monotonic()

        def _hook(d: Dict[str, Any]):
            if time.monotonic() - started_at > YOUTUBE_DOWNLOAD_TIMEOUT_SEC:
                raise TimeoutError(f"Download exceeded {YOUTUBE_DOWNLOAD_TIMEOUT_SEC}s timeout")
            if progress_callback and d.get("status") == "downloading":
                total = d.get("total_bytes") or d.get("total_bytes_estimate") or 0
                downloaded = d.get("downloaded_bytes") or 0
                if total > 0:
                    pct = min(99, int(downloaded * 100 / total))
                    progress_callback(pct)

        ydl_opts = build_ydl_base_opts(
            socket_timeout=min(30, YOUTUBE_DOWNLOAD_TIMEOUT_SEC),
            extra_opts={
                "format": "bestvideo[height<=1080][ext=mp4]+bestaudio[ext=m4a]/best[height<=1080][ext=mp4]/best[ext=mp4]/best",
                "merge_output_format": "mp4",
                "outtmpl": out_template,
                "writesubtitles": True,
                "writeautomaticsub": True,
                "subtitleslangs": ["en", "hi"],
                "subtitlesformat": "vtt/srt/best",
                "max_filesize": MAX_UPLOAD_MB * 1024 * 1024,
                "progress_hooks": [_hook],
            },
        )

        def _download_attempt() -> Dict[str, Any]:
            with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                info = ydl.extract_info(canonical_url, download=False)
                if not info:
                    raise SourceUnavailableError(
                        "This video cannot currently be processed. Try uploading your video file instead.",
                        error_code=YOUTUBE_VIDEO_UNAVAILABLE,
                        http_status=404,
                    )
                if info.get("is_live"):
                    raise SourceUnavailableError(
                        "Live streams cannot currently be processed. Try uploading a recorded video file instead.",
                        error_code=YOUTUBE_VIDEO_UNAVAILABLE,
                        http_status=422,
                    )
                if info.get("age_limit") and int(info.get("age_limit") or 0) >= 18:
                    raise SourceUnavailableError(
                        "YouTube requires additional verification for this video. Try uploading your video file instead.",
                        error_code=YOUTUBE_BOT_VERIFICATION_REQUIRED,
                        http_status=403,
                    )
                dur = int(info.get("duration") or 0)
                if dur > MAX_VIDEO_DURATION_SEC:
                    raise SourceUnavailableError(
                        f"Video exceeds the {MAX_VIDEO_DURATION_SEC // 60}-minute limit. Try uploading a shorter video file instead.",
                        error_code=YOUTUBE_VIDEO_UNAVAILABLE,
                        http_status=422,
                    )
                formats = info.get("formats") or []
                if any(f.get("has_drm") for f in formats):
                    raise SourceUnavailableError(
                        "DRM-protected videos cannot currently be processed. Try uploading an authorized video file instead.",
                        error_code=YOUTUBE_VIDEO_UNAVAILABLE,
                        http_status=403,
                    )

                dl_info = ydl.extract_info(canonical_url, download=True)
                filename = ydl.prepare_filename(dl_info)
                if not os.path.exists(filename):
                    base_no_ext = os.path.splitext(filename)[0]
                    for ext in [".mp4", ".mkv", ".webm", ".mov"]:
                        if os.path.exists(base_no_ext + ext):
                            filename = base_no_ext + ext
                            break

                if not os.path.exists(filename) or os.path.getsize(filename) < 1024:
                    raise SourceUnavailableError(
                        "This video cannot currently be processed. Try uploading your video file instead.",
                        error_code=YOUTUBE_DOWNLOAD_FAILED,
                        http_status=502,
                    )

                return {"info": dl_info, "filename": filename}

        try:
            result = run_with_backoff(
                _download_attempt,
                default_code=YOUTUBE_DOWNLOAD_FAILED,
                context_label=f"download({video_id})",
            )
        except SourceUnavailableError:
            raise
        except YouTubeExtractionError as yte:
            logger.warning(
                "[media_source_service] Extraction error for %s (code=%s): %s",
                video_id,
                yte.error_code,
                sanitize_log_message(yte.message),
            )
            raise SourceUnavailableError(
                yte.message,
                error_code=yte.error_code,
                http_status=yte.http_status,
                retryable=yte.retryable,
            )

        info = result["info"]
        filename = result["filename"]

        subtitle_cues: List[Dict[str, Any]] = []
        for f in dirs["source"].iterdir():
            if f.suffix.lower() in {".vtt", ".srt"}:
                subtitle_cues = parse_vtt_or_srt(str(f))
                if subtitle_cues:
                    break
        if not subtitle_cues:
            subtitle_cues = fetch_youtube_transcript_cues(video_id)

        rel_path = os.path.relpath(filename, BASE_DIR).replace("\\", "/")
        return {
            "filepath": rel_path,
            "abs_path": str(Path(filename).resolve()),
            "duration_sec": int(info.get("duration") or 0),
            "subtitle_cues": subtitle_cues,
        }
    finally:
        with _DOWNLOAD_REGISTRY_LOCK:
            _ACTIVE_DOWNLOADS.discard(lock_key)
