import json
import uuid
import datetime
import threading
from typing import Optional, List, Any, Dict
from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import RedirectResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

try:
    from backend.config import FRONTEND_URL
    from backend.database.session import get_db
    from backend.database.models import AnonymousSession, ConnectedAccount, Clip, PublishingJob
    from backend.core.sessions import get_or_create_session, verify_account_owner, verify_clip_owner
    from backend.services.token_encryption import encrypt_token
    from backend.services.youtube_oauth import (
        is_google_configured,
        generate_authorization_url,
        validate_and_consume_oauth_state,
        exchange_code_for_tokens,
        fetch_channel_details,
        revoke_google_token,
    )
    from backend.services.meta_oauth import (
        is_meta_configured,
        get_meta_requirements_info,
        generate_meta_authorization_url,
        exchange_meta_code_for_token,
        fetch_meta_pages_and_ig,
        META_REDIRECT_URI,
    )
    from backend.services.social_publishing_service import run_publishing_batch
except ImportError:
    from config import FRONTEND_URL
    from database.session import get_db
    from database.models import AnonymousSession, ConnectedAccount, Clip, PublishingJob
    from core.sessions import get_or_create_session, verify_account_owner, verify_clip_owner
    from services.token_encryption import encrypt_token
    from services.youtube_oauth import (
        is_google_configured,
        generate_authorization_url,
        validate_and_consume_oauth_state,
        exchange_code_for_tokens,
        fetch_channel_details,
        revoke_google_token,
    )
    from services.meta_oauth import (
        is_meta_configured,
        get_meta_requirements_info,
        generate_meta_authorization_url,
        exchange_meta_code_for_token,
        fetch_meta_pages_and_ig,
        META_REDIRECT_URI,
    )
    from services.social_publishing_service import run_publishing_batch

router = APIRouter(prefix="/api/social", tags=["Social Integrations"])


class MultiPublishRequest(BaseModel):
    clip_id: str
    platforms: List[str]  # ["youtube", "instagram", "facebook"]
    title: Optional[str] = None
    description: Optional[str] = None
    hashtags: Optional[str] = ""
    privacy: Optional[str] = "public"
    upload_type: Optional[str] = "shorts"
    facebook_page_id: Optional[str] = None


def _serialize_account(acc: ConnectedAccount) -> Dict[str, Any]:
    meta = {}
    try:
        meta = json.loads(acc.account_metadata_json or "{}")
    except Exception:
        pass
    # Never include secrets/tokens in serialized pages
    safe_pages = [
        {"page_id": p.get("page_id"), "page_name": p.get("page_name"), "picture": p.get("picture", "")}
        for p in meta.get("pages", [])
    ]
    return {
        "id": acc.id,
        "provider": acc.provider,
        "channel_id": acc.channel_id,
        "channel_title": acc.channel_title,
        "channel_handle": acc.channel_handle,
        "channel_thumbnail": acc.channel_thumbnail,
        "subscriber_count": acc.subscriber_count,
        "default_privacy": acc.default_privacy,
        "default_title": acc.default_title,
        "default_description": acc.default_description,
        "default_tags": acc.default_tags,
        "pages": safe_pages,
        "connected_at": acc.connected_at.isoformat() if acc.connected_at else None,
    }


@router.get("/accounts")
def list_connected_accounts(
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    accounts = db.query(ConnectedAccount).filter(ConnectedAccount.session_id == session.id).all()
    return {
        "accounts": [_serialize_account(a) for a in accounts],
        "platforms": {
            "youtube": {"configured": is_google_configured()},
            "instagram": get_meta_requirements_info("instagram"),
            "facebook": get_meta_requirements_info("facebook"),
        },
    }


@router.get("/youtube/connect")
def connect_youtube(session: AnonymousSession = Depends(get_or_create_session)):
    if not is_google_configured():
        return {
            "status": "unconfigured",
            "message": "Google OAuth credentials (GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET) are not configured.",
            "auth_url": None,
        }
    auth_url, state = generate_authorization_url(session.id)
    return {"status": "success", "auth_url": auth_url, "state": state}


@router.get("/instagram/connect")
def connect_instagram(session: AnonymousSession = Depends(get_or_create_session)):
    info = get_meta_requirements_info("instagram")
    if not is_meta_configured():
        return {
            "status": "unconfigured",
            "message": "Meta Graph API credentials (META_APP_ID and META_APP_SECRET) are not configured.",
            "auth_url": None,
            **info,
        }
    auth_url, state = generate_meta_authorization_url(session.id, target_platform="instagram")
    return {"status": "success", "auth_url": auth_url, "state": state, **info}


@router.get("/facebook/connect")
def connect_facebook(session: AnonymousSession = Depends(get_or_create_session)):
    info = get_meta_requirements_info("facebook")
    if not is_meta_configured():
        return {
            "status": "unconfigured",
            "message": "Meta Graph API credentials (META_APP_ID and META_APP_SECRET) are not configured.",
            "auth_url": None,
            **info,
        }
    auth_url, state = generate_meta_authorization_url(session.id, target_platform="facebook")
    return {"status": "success", "auth_url": auth_url, "state": state, **info}


@router.get("/callback")
def unified_social_callback(
    provider: Optional[str] = Query(None),
    code: Optional[str] = Query(None),
    state: Optional[str] = Query(None),
    error: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    redirect_base = f"{FRONTEND_URL}/integrations"
    if error:
        return RedirectResponse(url=f"{redirect_base}?status=error&message={quote(error)}")
    if not code or not state:
        return RedirectResponse(url=f"{redirect_base}?status=error&message=Missing+code+or+state")

    state_entry = validate_and_consume_oauth_state(state)
    if not state_entry:
        return RedirectResponse(url=f"{redirect_base}?status=error&message=Invalid+or+expired+OAuth+session")

    session_id = state_entry["session_id"]
    sess = db.query(AnonymousSession).filter(AnonymousSession.id == session_id).first()
    if not sess:
        return RedirectResponse(url=f"{redirect_base}?status=error&message=Session+expired")

    resolved_provider = provider or state_entry.get("provider", "youtube")
    now = datetime.datetime.utcnow()

    try:
        if resolved_provider == "youtube":
            token_data = exchange_code_for_tokens(code)
            access_token = token_data.get("access_token")
            refresh_token = token_data.get("refresh_token")
            expires_in = int(token_data.get("expires_in", 3600))
            channel_info = fetch_channel_details(access_token)

            account = db.query(ConnectedAccount).filter(
                ConnectedAccount.session_id == session_id,
                ConnectedAccount.provider == "youtube",
            ).first()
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
            account.token_expiry = now + datetime.timedelta(seconds=expires_in)
            account.granted_scopes = token_data.get("scope", "")
            account.updated_at = now
            db.commit()
            return RedirectResponse(url=f"{redirect_base}?status=connected&provider=youtube&channel={quote(account.channel_title or 'YouTube')}")

        # Meta Graph API callback (Instagram / Facebook)
        token_data = exchange_meta_code_for_token(code)
        user_token = token_data.get("access_token")
        expires_in = int(token_data.get("expires_in", 5184000))
        assets = fetch_meta_pages_and_ig(user_token)
        target = state_entry.get("extra", {}).get("meta_target", "facebook")

        if target == "instagram":
            ig_list = assets.get("instagram_accounts", [])
            if not ig_list:
                return RedirectResponse(url=f"{redirect_base}?status=error&message=No+Instagram+Professional+account+linked+to+your+Facebook+Pages")
            ig = ig_list[0]
            account = db.query(ConnectedAccount).filter(
                ConnectedAccount.session_id == session_id,
                ConnectedAccount.provider == "instagram",
            ).first()
            if not account:
                account = ConnectedAccount(id=f"ca-{uuid.uuid4().hex[:12]}", session_id=session_id, provider="instagram", connected_at=now)
                db.add(account)
            account.channel_id = ig["ig_id"]
            account.channel_title = f"@{ig['username']}"
            account.channel_thumbnail = ig.get("profile_picture", "")
            account.encrypted_access_token = encrypt_token(user_token)
            account.access_token = None
            account.token_expiry = now + datetime.timedelta(seconds=expires_in)
            account.updated_at = now
            db.commit()
            return RedirectResponse(url=f"{redirect_base}?status=connected&provider=instagram&channel={quote(account.channel_title)}")

        pages = assets.get("facebook_pages", [])
        if not pages:
            return RedirectResponse(url=f"{redirect_base}?status=error&message=No+authorized+Facebook+Pages+found")
        encrypted_pages = [
            {
                "page_id": p["page_id"],
                "page_name": p["page_name"],
                "picture": p.get("picture", ""),
                "page_token_encrypted": encrypt_token(p["page_access_token"]) if p.get("page_access_token") else "",
            }
            for p in pages
        ]
        account = db.query(ConnectedAccount).filter(
            ConnectedAccount.session_id == session_id,
            ConnectedAccount.provider == "facebook",
        ).first()
        if not account:
            account = ConnectedAccount(id=f"ca-{uuid.uuid4().hex[:12]}", session_id=session_id, provider="facebook", connected_at=now)
            db.add(account)
        account.channel_id = pages[0]["page_id"]
        account.channel_title = pages[0]["page_name"]
        account.channel_thumbnail = pages[0].get("picture", "")
        account.encrypted_access_token = encrypt_token(user_token)
        account.access_token = None
        account.account_metadata_json = json.dumps({"pages": encrypted_pages})
        account.token_expiry = now + datetime.timedelta(seconds=expires_in)
        account.updated_at = now
        db.commit()
        return RedirectResponse(url=f"{redirect_base}?status=connected&provider=facebook&channel={quote(account.channel_title)}")

    except Exception as exc:
        return RedirectResponse(url=f"{redirect_base}?status=error&message={quote(str(exc))}")


@router.delete("/accounts/{account_id}")
def disconnect_social_account(
    account_id: str,
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    account = verify_account_owner(account_id, session, db)
    if account.provider == "youtube":
        revoke_google_token(account)
    db.delete(account)
    db.commit()
    return {"status": "success", "message": "Account disconnected."}


@router.post("/publish")
def publish_multi_platform(
    req: MultiPublishRequest,
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    clip = verify_clip_owner(req.clip_id, session, db)
    requested = list(dict.fromkeys(p.lower().strip() for p in req.platforms if p.strip()))
    if not requested:
        raise HTTPException(status_code=400, detail="Select at least one destination platform.")

    accounts = {
        a.provider: a
        for a in db.query(ConnectedAccount).filter(ConnectedAccount.session_id == session.id).all()
    }

    full_desc = (req.description or clip.description or "").strip()
    if req.hashtags:
        full_desc = f"{full_desc}\n\n{req.hashtags.strip()}".strip()

    job_ids: List[str] = []
    extra_by_job: Dict[str, Dict[str, Any]] = {}
    created_jobs: List[Dict[str, Any]] = []

    for plat in requested:
        acc = accounts.get(plat)
        job_id = f"pub-{uuid.uuid4().hex[:10]}"
        title = req.title or clip.title
        if plat == "youtube" and req.upload_type == "shorts" and "#Shorts" not in title and "#shorts" not in title:
            title = f"{title} #Shorts"

        job = PublishingJob(
            id=job_id,
            session_id=session.id,
            clip_id=clip.id,
            account_id=acc.id if acc else None,
            platform=plat,
            status="QUEUED" if acc else "FAILED",
            title=title,
            description=full_desc,
            privacy=req.privacy or "public",
            target_page_id=req.facebook_page_id,
            error_message=None if acc else f"No connected {plat.title()} account in this session.",
        )
        db.add(job)
        created_jobs.append({
            "id": job.id,
            "platform": plat,
            "status": job.status,
            "error_message": job.error_message,
        })
        if acc:
            job_ids.append(job_id)
            extra_by_job[job_id] = {
                "upload_type": req.upload_type or "shorts",
                "tags": [t.strip().lstrip("#") for t in (req.hashtags or "").replace(",", " ").split() if t.strip()],
            }

    db.commit()

    if job_ids:
        threading.Thread(target=run_publishing_batch, args=(job_ids, extra_by_job), daemon=True).start()

    return {
        "status": "success",
        "batch_id": job_ids[0] if job_ids else created_jobs[0]["id"],
        "jobs": created_jobs,
    }


@router.get("/publish/{job_id}")
def get_publishing_status(
    job_id: str,
    clip_id: Optional[str] = Query(None),
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    if clip_id:
        verify_clip_owner(clip_id, session, db)
        jobs = db.query(PublishingJob).filter(
            PublishingJob.session_id == session.id,
            PublishingJob.clip_id == clip_id,
        ).order_by(PublishingJob.created_at.desc()).all()
    else:
        job = db.query(PublishingJob).filter(
            PublishingJob.id == job_id,
            PublishingJob.session_id == session.id,
        ).first()
        if not job:
            raise HTTPException(status_code=404, detail="Publishing job not found")
        jobs = [job]

    return {
        "jobs": [
            {
                "id": j.id,
                "clip_id": j.clip_id,
                "platform": j.platform,
                "status": j.status,
                "platform_post_id": j.platform_post_id,
                "platform_url": j.platform_url,
                "error_message": j.error_message,
                "updated_at": j.updated_at.isoformat() if j.updated_at else None,
            }
            for j in jobs
        ]
    }


@router.post("/publish/{job_id}/retry")
def retry_publishing_job(
    job_id: str,
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    job = db.query(PublishingJob).filter(
        PublishingJob.id == job_id,
        PublishingJob.session_id == session.id,
    ).first()
    if not job:
        raise HTTPException(status_code=404, detail="Publishing job not found")

    acc = db.query(ConnectedAccount).filter(
        ConnectedAccount.session_id == session.id,
        ConnectedAccount.provider == job.platform,
    ).first()
    if not acc:
        raise HTTPException(status_code=400, detail=f"Connect your {job.platform.title()} account first.")

    job.account_id = acc.id
    job.status = "QUEUED"
    job.error_message = None
    db.commit()

    threading.Thread(target=run_publishing_batch, args=([job.id], {job.id: {}}), daemon=True).start()
    return {"status": "success", "job_id": job.id}
