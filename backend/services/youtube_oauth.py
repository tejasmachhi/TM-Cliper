import os
import time
import secrets
import threading
import datetime
from typing import Optional, Tuple, Dict, Any
import requests

from google.oauth2.credentials import Credentials
import googleapiclient.discovery
from googleapiclient.http import MediaFileUpload
from sqlalchemy.orm import Session

try:
    from backend.config import FRONTEND_URL
    from backend.services.token_encryption import encrypt_token, decrypt_token
    from backend.database.models import ConnectedAccount
except ImportError:
    from config import FRONTEND_URL
    from services.token_encryption import encrypt_token, decrypt_token
    from database.models import ConnectedAccount

GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "")
GOOGLE_CLIENT_SECRET = os.getenv("GOOGLE_CLIENT_SECRET", "")
GOOGLE_REDIRECT_URI = os.getenv("GOOGLE_REDIRECT_URI", "http://127.0.0.1:8000/api/youtube/callback")

YOUTUBE_SCOPES = [
    "https://www.googleapis.com/auth/youtube.readonly",
    "https://www.googleapis.com/auth/youtube.upload",
]

_STATE_LOCK = threading.Lock()
_OAUTH_STATES: Dict[str, Dict[str, Any]] = {}


def is_google_configured() -> bool:
    return bool(
        GOOGLE_CLIENT_ID
        and GOOGLE_CLIENT_SECRET
        and not GOOGLE_CLIENT_ID.startswith("your_")
        and not GOOGLE_CLIENT_SECRET.startswith("your_")
    )


def create_oauth_state(session_id: str, provider: str = "youtube", extra: Optional[Dict[str, Any]] = None) -> str:
    state = secrets.token_urlsafe(32)
    with _STATE_LOCK:
        now = time.time()
        expired = [k for k, v in _OAUTH_STATES.items() if now - v["created_at"] > 900]
        for k in expired:
            _OAUTH_STATES.pop(k, None)
        _OAUTH_STATES[state] = {
            "session_id": session_id,
            "provider": provider,
            "extra": extra or {},
            "created_at": now,
        }
    return state


def validate_and_consume_oauth_state(state: str) -> Optional[Dict[str, Any]]:
    with _STATE_LOCK:
        entry = _OAUTH_STATES.pop(state, None)
        if not entry or (time.time() - entry["created_at"] > 900):
            return None
        return entry


def generate_authorization_url(session_id: str, redirect_uri: Optional[str] = None) -> Tuple[str, str]:
    state = create_oauth_state(session_id, provider="youtube")
    params = {
        "client_id": GOOGLE_CLIENT_ID,
        "redirect_uri": redirect_uri or GOOGLE_REDIRECT_URI,
        "response_type": "code",
        "scope": " ".join(YOUTUBE_SCOPES),
        "access_type": "offline",
        "prompt": "consent",
        "include_granted_scopes": "true",
        "state": state,
    }
    query = "&".join(f"{k}={requests.utils.quote(str(v))}" for k, v in params.items())
    return f"https://accounts.google.com/o/oauth2/v2/auth?{query}", state


def exchange_code_for_tokens(code: str, redirect_uri: Optional[str] = None) -> Dict[str, Any]:
    res = requests.post(
        "https://oauth2.googleapis.com/token",
        data={
            "code": code,
            "client_id": GOOGLE_CLIENT_ID,
            "client_secret": GOOGLE_CLIENT_SECRET,
            "redirect_uri": redirect_uri or GOOGLE_REDIRECT_URI,
            "grant_type": "authorization_code",
        },
        timeout=15,
    )
    if not res.ok:
        raise Exception(f"Google Token Exchange Failed ({res.status_code})")
    return res.json()


def refresh_google_access_token(encrypted_refresh_token: str) -> Dict[str, Any]:
    refresh_token = decrypt_token(encrypted_refresh_token)
    if not refresh_token:
        raise Exception("Missing or invalid refresh token.")
    res = requests.post(
        "https://oauth2.googleapis.com/token",
        data={
            "client_id": GOOGLE_CLIENT_ID,
            "client_secret": GOOGLE_CLIENT_SECRET,
            "refresh_token": refresh_token,
            "grant_type": "refresh_token",
        },
        timeout=15,
    )
    if not res.ok:
        raise Exception("Your YouTube account connection has expired. Please reconnect.")
    return res.json()


def fetch_channel_details(access_token: str) -> Dict[str, Any]:
    res = requests.get(
        "https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true",
        headers={"Authorization": f"Bearer {access_token}"},
        timeout=15,
    )
    if not res.ok:
        raise Exception("Failed to fetch YouTube channel profile.")
    items = res.json().get("items", [])
    if not items:
        return {
            "channel_id": "",
            "channel_title": "YouTube Account (No Channel Created)",
            "channel_handle": "",
            "channel_thumbnail": "",
            "subscriber_count": 0,
        }
    item = items[0]
    snippet = item.get("snippet", {})
    statistics = item.get("statistics", {})
    thumbs = snippet.get("thumbnails", {})
    thumb_url = thumbs.get("medium", {}).get("url") or thumbs.get("default", {}).get("url") or ""
    return {
        "channel_id": item.get("id", ""),
        "channel_title": snippet.get("title", "YouTube Channel"),
        "channel_handle": snippet.get("customUrl", ""),
        "channel_thumbnail": thumb_url,
        "subscriber_count": int(statistics.get("subscriberCount", 0)),
    }


def _get_account_access_token(account: ConnectedAccount) -> Optional[str]:
    if account.encrypted_access_token:
        try:
            return decrypt_token(account.encrypted_access_token)
        except Exception:
            pass
    return account.access_token


def get_valid_youtube_service(account: ConnectedAccount, db: Session):
    now = datetime.datetime.utcnow()
    access_token = _get_account_access_token(account)

    needs_refresh = (
        not access_token
        or not account.token_expiry
        or account.token_expiry <= now + datetime.timedelta(seconds=60)
    )

    decrypted_refresh_token = decrypt_token(account.encrypted_refresh_token) if account.encrypted_refresh_token else None

    if needs_refresh and account.encrypted_refresh_token:
        refreshed = refresh_google_access_token(account.encrypted_refresh_token)
        access_token = refreshed.get("access_token")
        expires_in = int(refreshed.get("expires_in", 3600))
        account.encrypted_access_token = encrypt_token(access_token)
        account.access_token = None
        account.token_expiry = now + datetime.timedelta(seconds=expires_in)
        account.updated_at = now
        db.commit()
    elif needs_refresh and not access_token:
        raise Exception("Your YouTube account connection has expired. Please reconnect.")

    creds = Credentials(
        token=access_token,
        refresh_token=decrypted_refresh_token,
        token_uri="https://oauth2.googleapis.com/token",
        client_id=GOOGLE_CLIENT_ID,
        client_secret=GOOGLE_CLIENT_SECRET,
        scopes=YOUTUBE_SCOPES,
    )
    return googleapiclient.discovery.build("youtube", "v3", credentials=creds)


def revoke_google_token(account: ConnectedAccount) -> bool:
    token_to_revoke = None
    if account.encrypted_refresh_token:
        try:
            token_to_revoke = decrypt_token(account.encrypted_refresh_token)
        except Exception:
            pass
    if not token_to_revoke:
        token_to_revoke = _get_account_access_token(account)
    if token_to_revoke:
        try:
            res = requests.post(
                "https://oauth2.googleapis.com/revoke",
                data={"token": token_to_revoke},
                headers={"Content-Type": "application/x-www-form-urlencoded"},
                timeout=10,
            )
            return res.ok
        except Exception:
            pass
    return False


def upload_clip_to_youtube(
    account: ConnectedAccount,
    file_path: str,
    title: str,
    description: str,
    tags: Any,
    privacy_status: str,
    db: Session,
) -> Dict[str, Any]:
    if not os.path.exists(file_path):
        raise FileNotFoundError("Clip file not found on disk.")

    youtube = get_valid_youtube_service(account, db)

    safe_title = (title or "Video Clip").strip()[:100]
    safe_description = (description or "").strip()[:5000]
    safe_privacy = privacy_status.lower() if str(privacy_status).lower() in ["public", "unlisted", "private"] else "public"

    if isinstance(tags, str):
        safe_tags = [t.strip() for t in tags.split(",") if t.strip()]
    elif isinstance(tags, list):
        safe_tags = [str(t).strip() for t in tags if str(t).strip()]
    else:
        safe_tags = []

    body = {
        "snippet": {
            "title": safe_title,
            "description": safe_description,
            "tags": safe_tags[:50],
            "categoryId": "22",
        },
        "status": {
            "privacyStatus": safe_privacy,
            "selfDeclaredMadeForKids": False,
        },
    }

    media = MediaFileUpload(file_path, mimetype="video/mp4", resumable=True, chunksize=1024 * 1024 * 5)
    request = youtube.videos().insert(part="snippet,status", body=body, media_body=media)

    response = None
    while response is None:
        _, response = request.next_chunk()

    video_id = response.get("id")
    if not video_id:
        raise Exception("YouTube did not return a video ID upon upload.")

    return {
        "status": "success",
        "youtube_video_id": video_id,
        "youtube_url": f"https://www.youtube.com/watch?v={video_id}",
        "channel_id": account.channel_id,
        "title": safe_title,
        "privacy": safe_privacy,
    }
