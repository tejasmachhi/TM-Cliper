import os
import hmac
import shutil
import hashlib
import secrets
import datetime
from pathlib import Path
from typing import Optional
from fastapi import Request, Response, Depends, HTTPException
from sqlalchemy.orm import Session

try:
    from backend.config import (
        SECRET_KEY,
        SESSION_COOKIE_NAME,
        SESSION_TTL_DAYS,
        COOKIE_SECURE,
        COOKIE_SAMESITE,
        SESSIONS_DIR,
    )
    from backend.database.session import get_db
    from backend.database.models import AnonymousSession, Project, Clip, ConnectedAccount
except ImportError:
    from config import (
        SECRET_KEY,
        SESSION_COOKIE_NAME,
        SESSION_TTL_DAYS,
        COOKIE_SECURE,
        COOKIE_SAMESITE,
        SESSIONS_DIR,
    )
    from database.session import get_db
    from database.models import AnonymousSession, Project, Clip, ConnectedAccount


def _sign_token(raw_token: str) -> str:
    sig = hmac.new(SECRET_KEY.encode("utf-8"), raw_token.encode("utf-8"), hashlib.sha256).hexdigest()
    return f"{raw_token}.{sig}"


def _verify_signed_token(cookie_value: str) -> Optional[str]:
    if not cookie_value or "." not in cookie_value:
        return None
    raw_token, sig = cookie_value.rsplit(".", 1)
    expected_sig = hmac.new(SECRET_KEY.encode("utf-8"), raw_token.encode("utf-8"), hashlib.sha256).hexdigest()
    if hmac.compare_digest(sig, expected_sig):
        return raw_token
    return None


def _hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def get_session_storage_dir(session_id: str) -> Path:
    d = SESSIONS_DIR / session_id
    d.mkdir(parents=True, exist_ok=True)
    return d


def set_session_cookie(response: Response, signed_cookie: str):
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=signed_cookie,
        httponly=True,
        samesite=COOKIE_SAMESITE,
        secure=COOKIE_SECURE,
        max_age=SESSION_TTL_DAYS * 86400,
        path="/",
    )


def _extract_session_token(request: Request) -> Optional[str]:
    return (
        request.cookies.get(SESSION_COOKIE_NAME)
        or request.headers.get("X-Session-Token")
        or request.query_params.get("st")
    )


def get_or_create_session(request: Request, response: Response, db: Session = Depends(get_db)) -> AnonymousSession:
    """Resolves the visitor's isolated anonymous session from cookie or signed header, or creates a new one."""
    now = datetime.datetime.utcnow()
    cookie_val = _extract_session_token(request)
    raw_token = _verify_signed_token(cookie_val) if cookie_val else None

    if raw_token:
        token_hash = _hash_token(raw_token)
        session = db.query(AnonymousSession).filter(AnonymousSession.session_token_hash == token_hash).first()
        if session and session.expires_at > now:
            session.last_active_at = now
            session.expires_at = now + datetime.timedelta(days=SESSION_TTL_DAYS)
            db.commit()
            response.headers["X-Session-Token"] = cookie_val
            return session
        elif session:
            # Expired session: remove old record and issue fresh session
            _delete_session_storage(session.id)
            db.delete(session)
            db.commit()

    # Create a brand new isolated anonymous session
    new_raw = secrets.token_urlsafe(32)
    session_id = f"sess-{secrets.token_hex(8)}"
    new_session = AnonymousSession(
        id=session_id,
        session_token_hash=_hash_token(new_raw),
        created_at=now,
        last_active_at=now,
        expires_at=now + datetime.timedelta(days=SESSION_TTL_DAYS),
    )
    db.add(new_session)
    db.commit()
    db.refresh(new_session)
    get_session_storage_dir(session_id)

    signed = _sign_token(new_raw)
    set_session_cookie(response, signed)
    response.headers["X-Session-Token"] = signed
    return new_session


def get_existing_session_optional(request: Request, db: Session) -> Optional[AnonymousSession]:
    """Reads an existing valid session without setting cookies (useful for OAuth callbacks)."""
    cookie_val = _extract_session_token(request)
    raw_token = _verify_signed_token(cookie_val) if cookie_val else None
    if not raw_token:
        return None
    token_hash = _hash_token(raw_token)
    now = datetime.datetime.utcnow()
    session = db.query(AnonymousSession).filter(AnonymousSession.session_token_hash == token_hash).first()
    if session and session.expires_at > now:
        return session
    return None


def verify_project_owner(project_id: str, session: AnonymousSession, db: Session) -> Project:
    project = db.query(Project).filter(Project.id == project_id, Project.session_id == session.id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


def verify_clip_owner(clip_id: str, session: AnonymousSession, db: Session) -> Clip:
    clip = db.query(Clip).filter(Clip.id == clip_id, Clip.session_id == session.id).first()
    if not clip:
        raise HTTPException(status_code=404, detail="Clip not found")
    return clip


def verify_account_owner(account_id: str, session: AnonymousSession, db: Session) -> ConnectedAccount:
    account = db.query(ConnectedAccount).filter(
        ConnectedAccount.id == account_id,
        ConnectedAccount.session_id == session.id,
    ).first()
    if not account:
        raise HTTPException(status_code=404, detail="Connected account not found")
    return account


def _delete_session_storage(session_id: str):
    session_dir = SESSIONS_DIR / session_id
    if session_dir.exists() and session_dir.is_dir():
        try:
            shutil.rmtree(session_dir, ignore_errors=True)
        except Exception:
            pass


def cleanup_expired_sessions(db: Session) -> int:
    """Deletes expired anonymous sessions and their isolated files."""
    now = datetime.datetime.utcnow()
    expired = db.query(AnonymousSession).filter(AnonymousSession.expires_at <= now).all()
    count = 0
    for sess in expired:
        _delete_session_storage(sess.id)
        db.delete(sess)
        count += 1
    if count:
        db.commit()
    return count
