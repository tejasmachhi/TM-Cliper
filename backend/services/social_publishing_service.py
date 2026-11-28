import datetime
from pathlib import Path
from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session

try:
    from backend.config import BASE_DIR
    from backend.database.models import PublishingJob, ConnectedAccount, Clip
    from backend.services.youtube_oauth import upload_clip_to_youtube
    from backend.services.meta_oauth import publish_to_facebook_page, publish_to_instagram_reels, PUBLIC_BASE_URL
except ImportError:
    from config import BASE_DIR
    from database.models import PublishingJob, ConnectedAccount, Clip
    from services.youtube_oauth import upload_clip_to_youtube
    from services.meta_oauth import publish_to_facebook_page, publish_to_instagram_reels, PUBLIC_BASE_URL


def execute_single_publishing_job(job_id: str, db: Session, extra: Optional[Dict[str, Any]] = None):
    job = db.query(PublishingJob).filter(PublishingJob.id == job_id).first()
    if not job:
        return

    clip = db.query(Clip).filter(Clip.id == job.clip_id, Clip.session_id == job.session_id).first()
    account = db.query(ConnectedAccount).filter(
        ConnectedAccount.id == job.account_id,
        ConnectedAccount.session_id == job.session_id,
    ).first()

    if not clip or not clip.file_path:
        job.status = "FAILED"
        job.error_message = "Clip file not found."
        db.commit()
        return

    file_path = BASE_DIR / clip.file_path
    if not file_path.exists():
        job.status = "FAILED"
        job.error_message = "Rendered video file missing on server disk."
        db.commit()
        return

    if not account:
        job.status = "FAILED"
        job.error_message = f"No connected {job.platform.title()} account found for this session."
        db.commit()
        return

    job.status = "UPLOADING"
    job.error_message = None
    job.updated_at = datetime.datetime.utcnow()
    db.commit()

    opts = extra or {}
    try:
        if job.platform == "youtube":
            res = upload_clip_to_youtube(
                account=account,
                file_path=str(file_path),
                title=job.title or clip.title,
                description=job.description or clip.description or "",
                tags=opts.get("tags") or account.default_tags or [],
                privacy_status=job.privacy or "public",
                db=db,
            )
            vid = res.get("youtube_video_id")
            upload_type = opts.get("upload_type", "shorts")
            job.platform_post_id = vid
            job.platform_url = (
                f"https://www.youtube.com/shorts/{vid}"
                if upload_type == "shorts"
                else f"https://www.youtube.com/watch?v={vid}"
            )
            job.status = "PUBLISHED"

        elif job.platform == "facebook":
            res = publish_to_facebook_page(
                account=account,
                file_path=str(file_path),
                title=job.title or clip.title,
                description=job.description or "",
                target_page_id=job.target_page_id,
            )
            job.platform_post_id = res.get("platform_post_id")
            job.platform_url = res.get("platform_url")
            job.status = "PUBLISHED"

        elif job.platform == "instagram":
            public_url = opts.get("public_video_url") or (
                f"{PUBLIC_BASE_URL}/api/clips/{clip.id}/stream" if PUBLIC_BASE_URL else ""
            )
            res = publish_to_instagram_reels(
                account=account,
                public_video_url=public_url,
                caption=f"{job.title or clip.title}\n\n{job.description or ''}".strip(),
            )
            job.platform_post_id = res.get("platform_post_id")
            job.platform_url = res.get("platform_url")
            job.status = "PUBLISHED"
        else:
            raise Exception(f"Unsupported platform: {job.platform}")

    except Exception as exc:
        job.status = "FAILED"
        job.error_message = str(exc)

    job.updated_at = datetime.datetime.utcnow()
    db.commit()


def run_publishing_batch(job_ids: List[str], extra_by_job: Dict[str, Dict[str, Any]]):
    try:
        from backend.database.session import SessionLocal
    except ImportError:
        from database.session import SessionLocal

    db = SessionLocal()
    try:
        for jid in job_ids:
            execute_single_publishing_job(jid, db, extra_by_job.get(jid))
    finally:
        db.close()
