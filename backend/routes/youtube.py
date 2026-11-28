import os
import uuid
import datetime
from typing import Optional, Any
from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import RedirectResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

try:
    from backend.config import FRONTEND_URL, BASE_DIR
    from backend.database.session import get_db
    from backend.database.models import AnonymousSession, ConnectedAccount, Clip
    from backend.core.sessions import get_or_create_session, verify_clip_owner
    from backend.services.token_encryption import encrypt_token
    from backend.services.youtube_oauth import (
        is_google_configured,
        generate_authorization_url,
        validate_and_consume_oauth_state,
        exchange_code_for_tokens,
        fetch_channel_details,
        revoke_google_token,
        upload_clip_to_youtube,
    )
except ImportError:
    from config import FRONTEND_URL, BASE_DIR
    from database.session import get_db
    from database.models import AnonymousSession, ConnectedAccount, Clip
    from core.sessions import get_or_create_session, verify_clip_owner
    from services.token_encryption import encrypt_token
    from services.youtube_oauth import (
        is_google_configured,
        generate_authorization_url,
        validate_and_consume_oauth_state,
        exchange_code_for_tokens,
        fetch_channel_details,
        revoke_google_token,
        upload_clip_to_youtube,
    )

router = APIRouter()


class YouTubePreferencesRequest(BaseModel):
    default_title: Optional[str] = None
    default_description: Optional[str] = None
    default_tags: Optional[str] = None
    default_privacy: Optional[str] = "public"


class UploadClipRequest(BaseModel):
    clip_id: str
    title: Optional[str] = None
    description: Optional[str] = None
    tags: Optional[Any] = None
    privacy_status: Optional[str] = "public"
    upload_type: Optional[str] = "shorts"


@router.get("/connect")
def start_youtube_connection(session: AnonymousSession = Depends(get_or_create_session)):
    if not is_google_configured():
        return {
            "status": "unconfigured",
            "message": "Google Client ID and Secret are not configured in backend/.env.",
            "auth_url": None,
        }
    auth_url, state = generate_authorization_url(session.id)
    return {"status": "success", "auth_url": auth_url, "state": state}


@router.get("/callback")
def youtube_oauth_callback(
    code: Optional[str] = Query(None),
    state: Optional[str] = Query(None),
    error: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    integrations_url = f"{FRONTEND_URL}/integrations"
    if error:
        return RedirectResponse(url=f"{integrations_url}?status=error&message={quote(error)}")
    if not code or not state:
        return RedirectResponse(url=f"{integrations_url}?status=error&message=Missing+code+or+state")

    state_entry = validate_and_consume_oauth_state(state)
    if not state_entry:
        return RedirectResponse(url=f"{integrations_url}?status=error&message=Invalid+or+expired+OAuth+session")

    session_id = state_entry["session_id"]
    sess = db.query(AnonymousSession).filter(AnonymousSession.id == session_id).first()
    if not sess:
        return RedirectResponse(url=f"{integrations_url}?status=error&message=Session+expired")

    try:
        token_data = exchange_code_for_tokens(code)
        access_token = token_data.get("access_token")
        refresh_token = token_data.get("refresh_token")
        expires_in = int(token_data.get("expires_in", 3600))
        channel_info = fetch_channel_details(access_token)

        account = db.query(ConnectedAccount).filter(
            ConnectedAccount.session_id == session_id,
            ConnectedAccount.provider == "youtube",
        ).first()
        now = datetime.datetime.utcnow()
        expiry_dt = now + datetime.timedelta(seconds=expires_in)

        if not account:
            account = ConnectedAccount(
                id=f"ca-{uuid.uuid4().hex[:12]}",
                session_id=session_id,
                provider="youtube",
                connected_at=now,
            )
            db.add(account)

        account.channel_id = channel_info.get("channel_id")
        account.channel_title = channel_info.get("channel_title")
        account.channel_handle = channel_info.get("channel_handle")
        account.channel_thumbnail = channel_info.get("channel_thumbnail")
        account.subscriber_count = channel_info.get("subscriber_count", 0)
        account.encrypted_access_token = encrypt_token(access_token) if access_token else None
        account.access_token = None
        if refresh_token:
            account.encrypted_refresh_token = encrypt_token(refresh_token)
        account.token_expiry = expiry_dt
        account.granted_scopes = token_data.get("scope", "")
        account.updated_at = now
        db.commit()

        return RedirectResponse(
            url=f"{integrations_url}?status=connected&provider=youtube&channel={quote(account.channel_title or 'YouTube')}"
        )
    except Exception as exc:
        return RedirectResponse(url=f"{integrations_url}?status=error&message={quote(str(exc))}")


@router.get("/status")
def get_youtube_status(
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    configured = is_google_configured()
    account = db.query(ConnectedAccount).filter(
        ConnectedAccount.session_id == session.id,
        ConnectedAccount.provider == "youtube",
    ).first()

    if not account:
        return {"status": "success", "connected": False, "configured": configured, "account": None}

    return {
        "status": "success",
        "connected": True,
        "configured": configured,
        "account": {
            "id": account.id,
            "provider": account.provider,
            "channel_id": account.channel_id,
            "channel_title": account.channel_title,
            "channel_handle": account.channel_handle,
            "channel_thumbnail": account.channel_thumbnail,
            "subscriber_count": account.subscriber_count,
            "granted_scopes": account.granted_scopes,
            "default_privacy": account.default_privacy,
            "default_title": account.default_title,
            "default_description": account.default_description,
            "default_tags": account.default_tags,
            "connected_at": account.connected_at.isoformat() if account.connected_at else None,
        },
    }


@router.get("/channel")
def get_youtube_channel(
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    account = db.query(ConnectedAccount).filter(
        ConnectedAccount.session_id == session.id,
        ConnectedAccount.provider == "youtube",
    ).first()
    if not account:
        raise HTTPException(status_code=404, detail="No YouTube channel connected for this session.")
    return {
        "status": "success",
        "channel": {
            "channel_id": account.channel_id,
            "channel_title": account.channel_title,
            "channel_handle": account.channel_handle,
            "channel_thumbnail": account.channel_thumbnail,
            "subscriber_count": account.subscriber_count,
            "default_privacy": account.default_privacy,
            "default_title": account.default_title,
            "default_description": account.default_description,
            "default_tags": account.default_tags,
        },
    }


@router.delete("/disconnect")
def disconnect_youtube_account(
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    account = db.query(ConnectedAccount).filter(
        ConnectedAccount.session_id == session.id,
        ConnectedAccount.provider == "youtube",
    ).first()
    if not account:
        return {"status": "success", "message": "No account was connected."}
    revoke_google_token(account)
    db.delete(account)
    db.commit()
    return {"status": "success", "message": "YouTube account disconnected."}


@router.post("/preferences")
def update_youtube_preferences(
    req: YouTubePreferencesRequest,
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    account = db.query(ConnectedAccount).filter(
        ConnectedAccount.session_id == session.id,
        ConnectedAccount.provider == "youtube",
    ).first()
    if not account:
        raise HTTPException(status_code=404, detail="Connect your YouTube channel first.")
    if req.default_title is not None:
        account.default_title = req.default_title
    if req.default_description is not None:
        account.default_description = req.default_description
    if req.default_tags is not None:
        account.default_tags = req.default_tags
    if req.default_privacy is not None:
        account.default_privacy = req.default_privacy
    account.updated_at = datetime.datetime.utcnow()
    db.commit()
    return {"status": "success", "message": "Preferences updated."}


@router.post("/upload")
def upload_clip(
    req: UploadClipRequest,
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    clip = verify_clip_owner(req.clip_id, session, db)
    account = db.query(ConnectedAccount).filter(
        ConnectedAccount.session_id == session.id,
        ConnectedAccount.provider == "youtube",
    ).first()
    if not account:
        raise HTTPException(status_code=400, detail="No YouTube account connected for this session.")

    if not clip.file_path:
        raise HTTPException(status_code=404, detail="Clip file not found.")
    target_file = BASE_DIR / clip.file_path
    if not target_file.exists():
        raise HTTPException(status_code=404, detail="Rendered clip video file was not found on server disk.")

    upload_type = req.upload_type or "shorts"
    title = req.title or clip.title or "Video Clip"
    if upload_type == "shorts" and "#Shorts" not in title and "#shorts" not in title:
        title = f"{title} #Shorts"
    description = req.description or clip.description or ""
    tags = req.tags or account.default_tags or []
    privacy = req.privacy_status or account.default_privacy or "public"

    try:
        result = upload_clip_to_youtube(
            account=account,
            file_path=str(target_file),
            title=title,
            description=description,
            tags=tags,
            privacy_status=privacy,
            db=db,
        )
        vid = result.get("youtube_video_id")
        result["upload_type"] = upload_type
        result["youtube_url"] = (
            f"https://www.youtube.com/shorts/{vid}"
            if upload_type == "shorts"
            else f"https://www.youtube.com/watch?v={vid}"
        )
        return result
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"YouTube publishing failed: {exc}")
