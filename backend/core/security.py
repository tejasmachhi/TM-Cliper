import os
import re
import time
import threading
from collections import defaultdict, deque
from pathlib import Path
from fastapi import HTTPException, Request

try:
    from backend.config import BASE_DIR, STORAGE_DIR, SESSIONS_DIR, ALLOWED_VIDEO_EXTENSIONS, ALLOWED_IMAGE_EXTENSIONS
except ImportError:
    from config import BASE_DIR, STORAGE_DIR, SESSIONS_DIR, ALLOWED_VIDEO_EXTENSIONS, ALLOWED_IMAGE_EXTENSIONS


def sanitize_filename(filename: str, fallback: str = "file") -> str:
    """Strips directory components and unsafe characters from uploaded filenames."""
    base = os.path.basename(filename or "").strip()
    if not base:
        return fallback
    name, ext = os.path.splitext(base)
    safe_name = re.sub(r"[^a-zA-Z0-9._-]", "_", name)[:80] or fallback
    safe_ext = re.sub(r"[^a-zA-Z0-9.]", "", ext.lower())[:12]
    return f"{safe_name}{safe_ext}"


def validate_video_filename(filename: str) -> str:
    safe = sanitize_filename(filename, fallback="video.mp4")
    ext = Path(safe).suffix.lower()
    if ext not in ALLOWED_VIDEO_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"This video format is not supported. Allowed formats: {', '.join(sorted(ALLOWED_VIDEO_EXTENSIONS))}",
        )
    return safe


def validate_image_filename(filename: str) -> str:
    safe = sanitize_filename(filename, fallback="watermark.png")
    ext = Path(safe).suffix.lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"This image format is not supported. Allowed formats: {', '.join(sorted(ALLOWED_IMAGE_EXTENSIONS))}",
        )
    return safe


def safe_resolve_path(relative_or_abs: str, allowed_roots=None) -> Path:
    """Prevents directory traversal by verifying the resolved path lies under allowed roots."""
    if not relative_or_abs:
        raise HTTPException(status_code=404, detail="File not found")

    if allowed_roots is None:
        allowed_roots = [SESSIONS_DIR, STORAGE_DIR]

    candidate = Path(relative_or_abs)
    if not candidate.is_absolute():
        candidate = BASE_DIR / relative_or_abs

    resolved = candidate.resolve()
    for root in allowed_roots:
        try:
            root_resolved = Path(root).resolve()
            if resolved.is_relative_to(root_resolved):
                return resolved
        except Exception:
            continue

    raise HTTPException(status_code=403, detail="Access denied")


# Lightweight in-memory sliding-window rate limiter
_RATE_LOCK = threading.Lock()
_RATE_BUCKETS = defaultdict(deque)


def check_rate_limit(request: Request, bucket: str, max_requests: int = 60, window_sec: int = 60):
    client_ip = request.client.host if request.client else "unknown"
    key = f"{bucket}:{client_ip}"
    now = time.time()
    with _RATE_LOCK:
        dq = _RATE_BUCKETS[key]
        while dq and now - dq[0] > window_sec:
            dq.popleft()
        if len(dq) >= max_requests:
            raise HTTPException(status_code=429, detail="Too many requests. Please wait a moment and try again.")
        dq.append(now)
