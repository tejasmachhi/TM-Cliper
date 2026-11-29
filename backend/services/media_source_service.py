import os
import re
from pathlib import Path
from typing import Dict, Any, Optional, List
import yt_dlp

try:
    from backend.config import FFMPEG_EXE, SESSIONS_DIR, BASE_DIR, MAX_UPLOAD_MB, MAX_VIDEO_DURATION_SEC
    from backend.services.youtube_service import extract_youtube_video_id, is_valid_youtube_url
except ImportError:
    from config import FFMPEG_EXE, SESSIONS_DIR, BASE_DIR, MAX_UPLOAD_MB, MAX_VIDEO_DURATION_SEC
    from services.youtube_service import extract_youtube_video_id, is_valid_youtube_url


class SourceUnavailableError(Exception):
    """Raised when remote source media cannot be compliantly acquired."""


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

        # Deduplicate overlapping rolling auto-captions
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
    progress_callback=None,
) -> Dict[str, Any]:
    """
    Compliantly acquires a publicly accessible, non-DRM YouTube video into the isolated session folder.
    Does not bypass DRM, login walls, private restrictions, or age gates.
    Also attempts to fetch official/auto captions if present.
    """
    if not is_valid_youtube_url(url):
        raise SourceUnavailableError("Please enter a valid supported YouTube video URL.")

    video_id = extract_youtube_video_id(url)
    canonical_url = f"https://www.youtube.com/watch?v={video_id}"
    dirs = get_isolated_project_dirs(session_id, project_id)
    out_template = str(dirs["source"] / f"source_{video_id}.%(ext)s")

    def _hook(d):
        if progress_callback and d.get("status") == "downloading":
            total = d.get("total_bytes") or d.get("total_bytes_estimate") or 0
            downloaded = d.get("downloaded_bytes") or 0
            if total > 0:
                pct = min(99, int(downloaded * 100 / total))
                progress_callback(pct)

    ydl_opts = {
        "format": "bestvideo[height<=1080][ext=mp4]+bestaudio[ext=m4a]/best[height<=1080][ext=mp4]/best[ext=mp4]/best",
        "merge_output_format": "mp4",
        "outtmpl": out_template,
        "extractor_args": {"youtube": {"player_client": ["android", "ios", "web"]}},
        "ffmpeg_location": FFMPEG_EXE,
        "noplaylist": True,
        "quiet": True,
        "no_warnings": True,
        "writesubtitles": True,
        "writeautomaticsub": True,
        "subtitleslangs": ["en", "hi"],
        "subtitlesformat": "vtt/srt/best",
        "max_filesize": MAX_UPLOAD_MB * 1024 * 1024,
        "progress_hooks": [_hook],
    }

    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(canonical_url, download=False)
            if not info:
                raise SourceUnavailableError("We couldn't access this video. Upload your original video file instead.")
            if info.get("is_live"):
                raise SourceUnavailableError("Live streams cannot be clipped until finished. Upload a recorded video file instead.")
            if info.get("age_limit") and int(info.get("age_limit") or 0) >= 18:
                raise SourceUnavailableError("Restricted or age-gated videos cannot be accessed automatically. Upload your original video file instead.")
            dur = int(info.get("duration") or 0)
            if dur > MAX_VIDEO_DURATION_SEC:
                raise SourceUnavailableError(
                    f"Video exceeds the {MAX_VIDEO_DURATION_SEC // 60}-minute limit. Upload a shorter video file instead."
                )
            formats = info.get("formats") or []
            if any(f.get("has_drm") for f in formats):
                raise SourceUnavailableError("DRM-protected videos cannot be processed from URL. Upload an authorized video file instead.")

            info = ydl.extract_info(canonical_url, download=True)
            filename = ydl.prepare_filename(info)
            if not os.path.exists(filename):
                base_no_ext = os.path.splitext(filename)[0]
                for ext in [".mp4", ".mkv", ".webm", ".mov"]:
                    if os.path.exists(base_no_ext + ext):
                        filename = base_no_ext + ext
                        break

            if not os.path.exists(filename) or os.path.getsize(filename) < 1024:
                raise SourceUnavailableError("We couldn't access this video. Upload your original video file instead.")

            # Find downloaded subtitle file if any
            subtitle_cues: List[Dict[str, Any]] = []
            for f in dirs["source"].iterdir():
                if f.suffix.lower() in {".vtt", ".srt"}:
                    subtitle_cues = parse_vtt_or_srt(str(f))
                    if subtitle_cues:
                        break

            rel_path = os.path.relpath(filename, BASE_DIR).replace("\\", "/")
            return {
                "filepath": rel_path,
                "abs_path": str(Path(filename).resolve()),
                "duration_sec": int(info.get("duration") or 0),
                "subtitle_cues": subtitle_cues,
            }
    except SourceUnavailableError:
        raise
    except Exception as exc:
        print(f"[media_source_service] yt-dlp download error for {video_id}: {exc}")
        msg = str(exc).lower()
        if any(k in msg for k in ["private", "sign in", "login", "cookies", "403", "drm", "unavailable", "age"]):
            raise SourceUnavailableError("We couldn't access this video due to platform access restrictions. Upload your original video file instead.")
        raise SourceUnavailableError("We couldn't access this video stream right now. Upload your original video file instead.")
