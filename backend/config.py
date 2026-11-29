import os
import shutil
from pathlib import Path
from typing import List
from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent
BASE_DIR = BACKEND_DIR.parent if (BACKEND_DIR.parent / "frontend").exists() else BACKEND_DIR

load_dotenv(BACKEND_DIR / ".env", override=True)
load_dotenv()

STORAGE_DIR = BASE_DIR / "storage"
SESSIONS_DIR = STORAGE_DIR / "sessions"
PROJECTS_DIR = STORAGE_DIR / "projects"
RECORDINGS_DIR = STORAGE_DIR / "recordings"
CLIPS_DIR = STORAGE_DIR / "clips"
PROCESSING_DIR = STORAGE_DIR / "processing"
THUMBNAILS_DIR = STORAGE_DIR / "thumbnails"
SUBTITLES_DIR = STORAGE_DIR / "subtitles"
EXPORTS_DIR = STORAGE_DIR / "exports"
CREDENTIALS_DIR = STORAGE_DIR / "credentials"

for d in [
    STORAGE_DIR,
    SESSIONS_DIR,
    PROJECTS_DIR,
    RECORDINGS_DIR,
    CLIPS_DIR,
    PROCESSING_DIR,
    THUMBNAILS_DIR,
    SUBTITLES_DIR,
    EXPORTS_DIR,
    CREDENTIALS_DIR,
]:
    d.mkdir(parents=True, exist_ok=True)

APP_ENV = os.getenv("APP_ENV", "development").lower()
SECRET_KEY = os.getenv("SECRET_KEY", "tmcliper_dev_secret_change_in_production")
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:3000").rstrip("/")

# Trusted CORS origins (explicit list, never wildcard '*')
_raw_origins = os.getenv(
    "CORS_ORIGINS",
    f"http://localhost:3000,http://127.0.0.1:3000,{FRONTEND_URL}"
)
CORS_ORIGINS: List[str] = list(dict.fromkeys(
    o.strip().rstrip("/") for o in _raw_origins.split(",") if o.strip() and o.strip() != "*"
))
if not CORS_ORIGINS:
    CORS_ORIGINS = ["http://localhost:3000", "http://127.0.0.1:3000"]
CORS_ORIGIN_REGEX = os.getenv("CORS_ORIGIN_REGEX", r"^https://[a-zA-Z0-9-]+\.vercel\.app$")

# Session & Storage Retention
SESSION_COOKIE_NAME = os.getenv("SESSION_COOKIE_NAME", "tm_session")
SESSION_TTL_DAYS = int(os.getenv("SESSION_TTL_DAYS", "7"))
COOKIE_SECURE = os.getenv("COOKIE_SECURE", "true" if APP_ENV == "production" and FRONTEND_URL.startswith("https://") else "false").lower() == "true"
COOKIE_SAMESITE = os.getenv("COOKIE_SAMESITE", "none" if COOKIE_SECURE else "lax").lower()

# Media Limits (free to use, protects server from unbounded consumption)
MAX_UPLOAD_MB = int(os.getenv("MAX_UPLOAD_MB", "2048"))
MAX_VIDEO_DURATION_SEC = int(os.getenv("MAX_VIDEO_DURATION_SEC", "14400"))  # 4 hours
ALLOWED_VIDEO_EXTENSIONS = {".mp4", ".mov", ".mkv", ".webm", ".avi", ".m4v"}
ALLOWED_IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp"}
MAX_WATERMARK_MB = 10

_raw_db_url = os.getenv("DATABASE_URL", f"sqlite:///{STORAGE_DIR / 'tmcliper.db'}")
if _raw_db_url.startswith("postgres://"):
    _raw_db_url = "postgresql://" + _raw_db_url[len("postgres://"):]
DATABASE_URL = _raw_db_url

FFMPEG_THREADS = int(os.getenv("FFMPEG_THREADS", "2" if APP_ENV == "production" else "0"))
MAX_CONCURRENT_JOBS = int(os.getenv("MAX_CONCURRENT_JOBS", "1" if APP_ENV == "production" else "2"))

# Server-side YouTube extraction configuration (cookies and keys are never exposed to clients or logged)
YOUTUBE_API_KEY = os.getenv("YOUTUBE_API_KEY", "").strip()
YOUTUBE_COOKIES_FILE = os.getenv("YOUTUBE_COOKIES_FILE", "").strip()
YOUTUBE_COOKIES = os.getenv("YOUTUBE_COOKIES", "").strip()
YOUTUBE_COOKIES_B64 = os.getenv("YOUTUBE_COOKIES_B64", "").strip()
YOUTUBE_PROXY_URL = os.getenv("YOUTUBE_PROXY_URL", "").strip()
YOUTUBE_PLAYER_CLIENTS = [
    c.strip()
    for c in os.getenv("YOUTUBE_PLAYER_CLIENTS", "android,ios,web").split(",")
    if c.strip()
] or ["android", "ios", "web"]
YOUTUBE_METADATA_TIMEOUT_SEC = int(os.getenv("YOUTUBE_METADATA_TIMEOUT_SEC", "20"))
YOUTUBE_DOWNLOAD_TIMEOUT_SEC = int(os.getenv("YOUTUBE_DOWNLOAD_TIMEOUT_SEC", "300"))
YOUTUBE_RETRY_ATTEMPTS = max(1, int(os.getenv("YOUTUBE_RETRY_ATTEMPTS", "3")))
YOUTUBE_RETRY_BACKOFF_SEC = float(os.getenv("YOUTUBE_RETRY_BACKOFF_SEC", "1.5"))


def get_ffmpeg_executable() -> str:
    """Detects available FFmpeg executable from imageio-ffmpeg, custom path, or PATH."""
    try:
        import imageio_ffmpeg
        exe = imageio_ffmpeg.get_ffmpeg_exe()
        if exe and os.path.exists(exe):
            return exe
    except Exception:
        pass

    for p in [r"C:\ffmpeg\bin\ffmpeg.exe", shutil.which("ffmpeg")]:
        if p and os.path.exists(p):
            return p
    return "ffmpeg"


FFMPEG_EXE = get_ffmpeg_executable()
