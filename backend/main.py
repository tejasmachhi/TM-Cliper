import os
import re
import json
import uuid
import shutil
import base64
import datetime
import threading
from pathlib import Path
from typing import Optional, List, Dict, Any

from fastapi import (
    FastAPI,
    UploadFile,
    File,
    Form,
    HTTPException,
    Depends,
    Query,
    Request,
)
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import sys
CURRENT_DIR = Path(__file__).resolve().parent
if str(CURRENT_DIR) not in sys.path:
    sys.path.insert(0, str(CURRENT_DIR))
if str(CURRENT_DIR.parent) not in sys.path:
    sys.path.insert(0, str(CURRENT_DIR.parent))

try:
    from backend.config import (
        BASE_DIR,
        SESSIONS_DIR,
        CORS_ORIGINS,
        CORS_ORIGIN_REGEX,
        MAX_UPLOAD_MB,
        MAX_VIDEO_DURATION_SEC,
        MAX_WATERMARK_MB,
        MAX_CONCURRENT_JOBS,
        FFMPEG_EXE,
    )
    from backend.database.session import engine, Base, get_db, SessionLocal, run_safe_migrations
    from backend.database.models import (
        AnonymousSession,
        Project,
        VideoMetadata,
        AnalysisJob,
        Transcript,
        Clip,
        ExportJob,
    )
    from backend.core.sessions import (
        get_or_create_session,
        verify_project_owner,
        verify_clip_owner,
        cleanup_expired_sessions,
        get_session_storage_dir,
    )
    from backend.core.security import (
        validate_video_filename,
        validate_image_filename,
        safe_resolve_path,
        check_rate_limit,
    )
    from backend.services.youtube_service import (
        get_youtube_metadata,
        is_valid_youtube_url,
        YouTubeExtractionError,
        YOUTUBE_METADATA_FAILED,
        YOUTUBE_DOWNLOAD_FAILED,
        sanitize_log_message,
    )
    from backend.services.media_source_service import (
        acquire_youtube_source,
        get_isolated_project_dirs,
        SourceUnavailableError,
    )
    from backend.services.ai_analyzer import analyze_video_for_clips
    from backend.services.video_service import (
        get_project_dirs,
        probe_video_info,
        render_video_segment,
        generate_thumbnail,
        generate_project_zip,
    )
    from backend.services.watermark_service import render_watermark_preview_frame
    from backend.services.subtitle_service import (
        is_local_stt_available,
        transcribe_audio_if_available,
        write_cues_to_srt,
    )
    from backend.routes.youtube import router as youtube_router
    from backend.routes.social import router as social_router
except ImportError:
    from config import (
        BASE_DIR,
        SESSIONS_DIR,
        CORS_ORIGINS,
        CORS_ORIGIN_REGEX,
        MAX_UPLOAD_MB,
        MAX_VIDEO_DURATION_SEC,
        MAX_WATERMARK_MB,
        MAX_CONCURRENT_JOBS,
        FFMPEG_EXE,
    )
    from database.session import engine, Base, get_db, SessionLocal, run_safe_migrations
    from database.models import (
        AnonymousSession,
        Project,
        VideoMetadata,
        AnalysisJob,
        Transcript,
        Clip,
        ExportJob,
    )
    from core.sessions import (
        get_or_create_session,
        verify_project_owner,
        verify_clip_owner,
        cleanup_expired_sessions,
        get_session_storage_dir,
    )
    from core.security import (
        validate_video_filename,
        validate_image_filename,
        safe_resolve_path,
        check_rate_limit,
    )
    from services.youtube_service import (
        get_youtube_metadata,
        is_valid_youtube_url,
        YouTubeExtractionError,
        YOUTUBE_METADATA_FAILED,
        YOUTUBE_DOWNLOAD_FAILED,
        sanitize_log_message,
    )
    from services.media_source_service import (
        acquire_youtube_source,
        get_isolated_project_dirs,
        SourceUnavailableError,
    )
    from services.ai_analyzer import analyze_video_for_clips
    from services.video_service import (
        get_project_dirs,
        probe_video_info,
        render_video_segment,
        generate_thumbnail,
        generate_project_zip,
    )
    from services.watermark_service import render_watermark_preview_frame
    from services.subtitle_service import (
        is_local_stt_available,
        transcribe_audio_if_available,
        write_cues_to_srt,
    )
    from routes.youtube import router as youtube_router
    from routes.social import router as social_router

Base.metadata.create_all(bind=engine)
run_safe_migrations()

app = FastAPI(title="TM Clipper Studio API", version="3.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_origin_regex=CORS_ORIGIN_REGEX or None,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["*"],
    expose_headers=["X-Session-Token"],
)

# Mount modular social & YouTube routers
app.include_router(youtube_router, prefix="/api/youtube", tags=["YouTube Integration"])
app.include_router(social_router)

# Concurrency cap for background FFmpeg processing
_PROCESSING_SEMAPHORE = threading.Semaphore(MAX_CONCURRENT_JOBS)


@app.get("/")
@app.get("/health")
@app.get("/api/health")
def health_check():
    """Lightweight health check for Render Free and uptime monitoring."""
    return {"status": "ok", "service": "tm-clipper-backend"}


@app.on_event("startup")
def on_startup():
    db = SessionLocal()
    try:
        cleanup_expired_sessions(db)
    except Exception:
        pass
    finally:
        db.close()


# ----------------- SCHEMAS -----------------
class YouTubePreviewRequest(BaseModel):
    url: str


class ManualClipSegment(BaseModel):
    title: Optional[str] = None
    start_time: float = Field(..., ge=0)
    end_time: float = Field(..., gt=0)


class SubtitleCue(BaseModel):
    start: float = Field(..., ge=0)
    end: float = Field(..., gt=0)
    text: str


class ProcessOptionsRequest(BaseModel):
    mode: str = "ai_auto"  # ai_auto, manual, full_convert
    aspect_ratio: str = "9:16"
    resolution: str = "1080p"
    crop_mode: str = "crop"  # crop, fit
    num_clips: int = 6
    target_duration: int = 45
    min_duration: Optional[int] = 30
    max_duration: Optional[int] = 60
    manual_clips: Optional[List[ManualClipSegment]] = None
    watermark: Optional[Dict[str, Any]] = None
    text_overlay: Optional[Dict[str, Any]] = None
    subtitle_style: Optional[Dict[str, Any]] = None
    burn_subtitles: bool = False


class CreateProjectRequest(BaseModel):
    project_name: Optional[str] = None
    source_url: Optional[str] = None
    source_type: str = "youtube"
    confirmed_rights: bool = True
    mode: str = "ai_auto"  # ai_auto, manual, full_convert, acquire_only
    aspect_ratio: str = "9:16"
    resolution: str = "1080p"
    crop_mode: str = "crop"
    num_clips: int = 6
    target_duration: int = 45
    min_duration: Optional[int] = 30
    max_duration: Optional[int] = 60
    manual_clips: Optional[List[ManualClipSegment]] = None
    watermark: Optional[Dict[str, Any]] = None
    text_overlay: Optional[Dict[str, Any]] = None
    subtitle_style: Optional[Dict[str, Any]] = None
    burn_subtitles: bool = False


class UpdateProjectRequest(BaseModel):
    project_name: Optional[str] = None


class UpdateClipRequest(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None


class BatchDeleteRequest(BaseModel):
    clip_ids: List[str]


class CustomizeRequest(BaseModel):
    clip_ids: Optional[List[str]] = None
    project_id: Optional[str] = None
    aspect_ratio: str = "9:16"
    resolution: str = "1080p"
    crop_mode: str = "crop"
    watermark: Optional[Dict[str, Any]] = None
    text_overlay: Optional[Dict[str, Any]] = None
    subtitle_style: Optional[Dict[str, Any]] = None
    burn_subtitles: bool = False


class WatermarkPreviewRequest(BaseModel):
    project_id: Optional[str] = None
    clip_id: Optional[str] = None
    timestamp_sec: float = 1.0
    aspect_ratio: str = "9:16"
    resolution: str = "720p"
    crop_mode: str = "crop"
    watermark: Optional[Dict[str, Any]] = None
    text_overlay: Optional[Dict[str, Any]] = None


class ExportRequest(BaseModel):
    project_id: Optional[str] = None
    clip_ids: Optional[List[str]] = None
    export_type: str = "zip"  # zip


def _resolve_watermark_logo_path(session: AnonymousSession, watermark: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not watermark:
        return watermark
    wm = dict(watermark)
    logo_id = wm.get("logo_id")
    if logo_id and wm.get("type") == "image":
        wm_dir = get_session_storage_dir(session.id) / "watermarks"
        for f in wm_dir.iterdir() if wm_dir.exists() else []:
            if f.stem == logo_id:
                wm["logo_path"] = str(f.resolve())
                break
    return wm


# ----------------- SESSION & SETTINGS -----------------
@app.get("/api/session")
def get_session_info(session: AnonymousSession = Depends(get_or_create_session)):
    prefs = {}
    try:
        prefs = json.loads(session.preferences_json or "{}")
    except Exception:
        pass
    return {
        "session_id": session.id,
        "expires_at": session.expires_at.isoformat(),
        "preferences": prefs,
    }


@app.get("/api/settings")
def get_settings(session: AnonymousSession = Depends(get_or_create_session)):
    defaults = {
        "default_clips": 6,
        "default_aspect_ratio": "9:16",
        "default_resolution": "1080p",
        "default_crop_mode": "crop",
        "default_watermark": {
            "enabled": False,
            "type": "text",
            "text": "",
            "position": "bottom-right",
            "opacity": 0.65,
            "size": 24,
            "margin": 24,
            "color": "#ffffff",
        },
    }
    try:
        stored = json.loads(session.preferences_json or "{}")
        defaults.update(stored)
    except Exception:
        pass
    return {"status": "success", "settings": defaults}


@app.post("/api/settings")
def update_settings(
    payload: Dict[str, Any],
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    current = {}
    try:
        current = json.loads(session.preferences_json or "{}")
    except Exception:
        pass
    current.update(payload)
    session.preferences_json = json.dumps(current)
    db.commit()
    return {"status": "success", "settings": current}


@app.get("/api/system/status")
def get_system_status(
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    total_projects = db.query(Project).filter(Project.session_id == session.id).count()
    total_clips = db.query(Clip).filter(Clip.session_id == session.id).count()
    completed_projects = db.query(Project).filter(
        Project.session_id == session.id, Project.status == "completed"
    ).count()

    sess_dir = get_session_storage_dir(session.id)
    total_bytes = 0
    for root, _, files in os.walk(sess_dir):
        for f in files:
            fp = os.path.join(root, f)
            if not os.path.islink(fp):
                total_bytes += os.path.getsize(fp)

    return {
        "status": "online",
        "capabilities": {
            "ffmpeg_available": bool(FFMPEG_EXE),
            "local_stt_available": is_local_stt_available(),
            "max_upload_mb": MAX_UPLOAD_MB,
            "max_video_duration_sec": MAX_VIDEO_DURATION_SEC,
        },
        "stats": {
            "projects_count": total_projects,
            "clips_count": total_clips,
            "completed_projects": completed_projects,
            "storage_used_mb": round(total_bytes / (1024 * 1024), 2),
        },
    }


# ----------------- VIDEO INGESTION & PREVIEW -----------------
def _error_response(
    error_code: str,
    message: str,
    http_status: int,
    *,
    fallback_available: bool = True,
    retryable: bool = False,
    partial_metadata: Optional[Dict[str, Any]] = None,
) -> JSONResponse:
    payload: Dict[str, Any] = {
        "status": "error",
        "error_code": error_code,
        "detail": message,
        "message": message,
        "fallback_available": fallback_available,
        "retryable": retryable,
    }
    if partial_metadata is not None:
        payload["partial_metadata"] = partial_metadata
    return JSONResponse(status_code=http_status, content=payload)


@app.post("/api/youtube/preview")
def preview_youtube(req: YouTubePreviewRequest, request: Request):
    check_rate_limit(request, "yt_preview", max_requests=30, window_sec=60)
    if not is_valid_youtube_url(req.url):
        return _error_response(
            YOUTUBE_METADATA_FAILED,
            "Please enter a valid supported YouTube video URL.",
            400,
            fallback_available=False,
            retryable=False,
        )
    try:
        meta = get_youtube_metadata(req.url)
        return {
            "status": "success",
            "message": "Video information loaded successfully.",
            "metadata": meta,
        }
    except YouTubeExtractionError as yte:
        return _error_response(
            yte.error_code,
            yte.message,
            yte.http_status,
            fallback_available=yte.fallback_available,
            retryable=yte.retryable,
            partial_metadata=yte.partial_metadata,
        )
    except Exception as exc:
        print(f"[api/youtube/preview] unexpected error: {sanitize_log_message(str(exc))}")
        return _error_response(
            YOUTUBE_METADATA_FAILED,
            "Could not retrieve metadata for this URL. Try uploading your video file instead.",
            502,
            fallback_available=True,
            retryable=True,
        )


@app.post("/api/videos/preview")
def preview_uploaded_or_project_video(
    project_id: str = Form(...),
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    project = verify_project_owner(project_id, session, db)
    if not project.video_filepath:
        raise HTTPException(status_code=404, detail="No source video file available for this project.")
    fp = safe_resolve_path(project.video_filepath)
    info = probe_video_info(str(fp))
    return {
        "status": "success",
        "project_id": project.id,
        "video_info": info,
        "source_url": f"/api/projects/{project.id}/source",
    }


async def _save_uploaded_video(
    file: UploadFile,
    session: AnonymousSession,
    project_name: Optional[str],
    db: Session,
    project_id: Optional[str] = None,
    source_url: Optional[str] = None,
) -> Project:
    existing_project: Optional[Project] = None
    if project_id:
        existing_project = verify_project_owner(project_id, session, db)
        proj_id = existing_project.id
    else:
        proj_id = f"prj-{uuid.uuid4().hex[:8]}"

    safe_name = validate_video_filename(file.filename or "uploaded_video.mp4")
    dirs = get_isolated_project_dirs(session.id, proj_id)
    dest_path = dirs["source"] / safe_name

    max_bytes = MAX_UPLOAD_MB * 1024 * 1024
    written = 0
    try:
        with open(dest_path, "wb") as out_f:
            while True:
                chunk = await file.read(1024 * 1024)
                if not chunk:
                    break
                written += len(chunk)
                if written > max_bytes:
                    out_f.close()
                    if not existing_project:
                        shutil.rmtree(dirs["root"], ignore_errors=True)
                    elif dest_path.exists():
                        dest_path.unlink(missing_ok=True)
                    raise HTTPException(
                        status_code=413,
                        detail=f"File exceeds the maximum upload size of {MAX_UPLOAD_MB} MB.",
                    )
                out_f.write(chunk)
    except HTTPException:
        raise
    except Exception:
        if not existing_project:
            shutil.rmtree(dirs["root"], ignore_errors=True)
        elif dest_path.exists():
            dest_path.unlink(missing_ok=True)
        raise HTTPException(status_code=500, detail="Failed to store uploaded video.")

    info = probe_video_info(str(dest_path))
    duration = int(info.get("duration_sec") or 0)
    if duration <= 0:
        if not existing_project:
            shutil.rmtree(dirs["root"], ignore_errors=True)
        elif dest_path.exists():
            dest_path.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail="This video format is not supported or the file is unreadable.")
    if duration > MAX_VIDEO_DURATION_SEC:
        if not existing_project:
            shutil.rmtree(dirs["root"], ignore_errors=True)
        elif dest_path.exists():
            dest_path.unlink(missing_ok=True)
        raise HTTPException(
            status_code=400,
            detail=f"Video duration exceeds the {MAX_VIDEO_DURATION_SEC // 60}-minute limit.",
        )

    thumb_path = dirs["thumbnails"] / "source_thumb.jpg"
    generate_thumbnail(str(dest_path), str(thumb_path), seek_sec=min(2.0, duration * 0.25))

    rel_video = os.path.relpath(dest_path, BASE_DIR).replace("\\", "/")
    rel_thumb = os.path.relpath(thumb_path, BASE_DIR).replace("\\", "/") if thumb_path.exists() else None
    clean_source_url = source_url.strip() if source_url and is_valid_youtube_url(source_url.strip()) else None

    if existing_project:
        if clean_source_url and not existing_project.source_url:
            existing_project.source_url = clean_source_url
        if project_name and not existing_project.video_title:
            existing_project.video_title = project_name
        existing_project.video_duration = duration
        if rel_thumb:
            existing_project.video_thumbnail = rel_thumb
        existing_project.video_filepath = rel_video
        existing_project.source_available = True
        existing_project.source_reason = "Local video file uploaded for processing."
        existing_project.status = "ready"

        job = db.query(AnalysisJob).filter(AnalysisJob.project_id == existing_project.id).first()
        if job:
            job.job_status = "READY"
            job.progress = 0
            job.error_code = None
            job.error_message = None
            job.cancelled = False
            job.current_stage = "Source video uploaded and ready"
        db.commit()
        db.refresh(existing_project)
        return existing_project

    project = Project(
        id=proj_id,
        session_id=session.id,
        project_name=project_name or Path(safe_name).stem,
        source_url=clean_source_url,
        source_type="upload",
        creation_mode="ai_auto",
        video_title=project_name or safe_name,
        video_duration=duration,
        video_thumbnail=rel_thumb,
        video_filepath=rel_video,
        source_available=True,
        source_reason="User-uploaded video file ready.",
        status="ready",
    )
    db.add(project)

    v_meta = VideoMetadata(
        id=f"vm-{uuid.uuid4().hex[:8]}",
        project_id=proj_id,
        channel_name="Uploaded Video" if not clean_source_url else "YouTube + Uploaded File",
        metadata_json=json.dumps({
            "width": info["width"],
            "height": info["height"],
            "fps": info["fps"],
            "has_audio": info["has_audio"],
            "file_size_mb": round(written / (1024 * 1024), 2),
            "original_source_url": clean_source_url,
        }),
    )
    db.add(v_meta)

    job = AnalysisJob(
        id=f"job-{uuid.uuid4().hex[:8]}",
        project_id=proj_id,
        session_id=session.id,
        job_status="READY",
        progress=0,
        current_stage="Source video uploaded and ready",
    )
    db.add(job)
    db.commit()
    db.refresh(project)
    return project


@app.post("/api/videos/upload")
async def upload_video(
    request: Request,
    file: UploadFile = File(...),
    project_name: Optional[str] = Form(None),
    project_id: Optional[str] = Form(None),
    source_url: Optional[str] = Form(None),
    auto_process: bool = Form(False),
    mode: str = Form("ai_auto"),
    aspect_ratio: str = Form("9:16"),
    resolution: str = Form("1080p"),
    crop_mode: str = Form("crop"),
    num_clips: int = Form(5),
    target_duration: int = Form(30),
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    check_rate_limit(request, "upload", max_requests=20, window_sec=60)
    project = await _save_uploaded_video(
        file,
        session,
        project_name,
        db,
        project_id=project_id,
        source_url=source_url,
    )

    if auto_process:
        opts = {
            "mode": mode,
            "aspect_ratio": aspect_ratio,
            "resolution": resolution,
            "crop_mode": crop_mode,
            "num_clips": num_clips,
            "target_duration": target_duration,
        }
        _launch_processing_thread(project.id, session.id, opts, db)

    return {
        "status": "success",
        "project_id": project.id,
        "video_duration": project.video_duration,
        "video_title": project.video_title or project.project_name,
        "original_source_url": project.source_url,
        "source_available": True,
        "source_url": f"/api/projects/{project.id}/source",
        "thumbnail_url": f"/api/projects/{project.id}/thumbnail",
    }


@app.post("/api/projects/upload")
async def upload_video_legacy_alias(
    request: Request,
    file: UploadFile = File(...),
    project_name: Optional[str] = Form(None),
    aspect_ratio: str = Form("9:16"),
    min_clips: int = Form(5),
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    return await upload_video(
        request=request,
        file=file,
        project_name=project_name,
        auto_process=True,
        mode="ai_auto",
        aspect_ratio=aspect_ratio,
        resolution="1080p",
        crop_mode="crop",
        num_clips=min_clips,
        target_duration=30,
        session=session,
        db=db,
    )


# ----------------- BACKGROUND VIDEO PROCESSING PIPELINE -----------------
def _is_job_cancelled(db: Session, job_id: str) -> bool:
    db.expire_all()
    job = db.query(AnalysisJob).filter(AnalysisJob.id == job_id).first()
    return bool(job and job.cancelled)


def background_processing_task(project_id: str, session_id: str, options: Dict[str, Any]):
    with _PROCESSING_SEMAPHORE:
        db = SessionLocal()
        try:
            project = db.query(Project).filter(Project.id == project_id, Project.session_id == session_id).first()
            if not project:
                return
            job = db.query(AnalysisJob).filter(AnalysisJob.project_id == project_id).first()
            if not job:
                return

            dirs = get_isolated_project_dirs(session_id, project_id)
            mode = options.get("mode", "ai_auto")
            aspect_ratio = options.get("aspect_ratio", "9:16")
            resolution = options.get("resolution", "1080p")
            crop_mode = options.get("crop_mode", "crop")
            watermark = options.get("watermark")
            text_overlay = options.get("text_overlay")
            subtitle_style = options.get("subtitle_style")
            burn_subtitles = bool(options.get("burn_subtitles", False))

            # 1. VALIDATING
            job.job_status = "VALIDATING"
            job.progress = 8
            job.current_stage = "Validating video source..."
            job.error_code = None
            job.error_message = None
            project.status = "processing"
            db.commit()

            if _is_job_cancelled(db, job.id):
                job.job_status = "CANCELLED"
                project.status = "cancelled"
                db.commit()
                return

            source_media_path = None
            if project.video_filepath:
                cand_path = BASE_DIR / project.video_filepath
                if cand_path.exists():
                    source_media_path = str(cand_path)

            # 2. DOWNLOADING (only if source not yet local and URL is provided)
            if not source_media_path and project.source_url:
                job.job_status = "DOWNLOADING"
                job.progress = 15
                job.current_stage = "Downloading source video from YouTube..."
                db.commit()

                last_reported = {"pct": -10}

                def _dl_progress(pct: int):
                    if pct - last_reported["pct"] >= 10 or pct >= 99:
                        last_reported["pct"] = pct
                        try:
                            j = db.query(AnalysisJob).filter(AnalysisJob.id == job.id).first()
                            if j:
                                j.progress = 15 + int(pct * 0.25)
                                j.current_stage = f"Downloading source video... {pct}%"
                                db.commit()
                        except Exception:
                            pass

                try:
                    dl_res = acquire_youtube_source(project.source_url, session_id, project_id, progress_callback=_dl_progress)
                    source_media_path = dl_res["abs_path"]
                    project.video_filepath = dl_res["filepath"]
                    project.source_available = True
                    project.source_reason = "Source video acquired."
                    if dl_res.get("duration_sec"):
                        project.video_duration = dl_res["duration_sec"]

                    # Store imported captions into Transcript table if available
                    cues = dl_res.get("subtitle_cues") or []
                    if cues:
                        db.query(Transcript).filter(Transcript.project_id == project.id).delete()
                        for c in cues:
                            db.add(Transcript(
                                id=f"tr-{uuid.uuid4().hex[:10]}",
                                project_id=project.id,
                                start_time=c["start"],
                                end_time=c["end"],
                                text=c["text"],
                            ))
                    db.commit()
                except SourceUnavailableError as sue:
                    project.source_available = False
                    project.source_reason = str(sue)
                    project.status = "source_unavailable"
                    job.job_status = "FAILED"
                    job.error_code = sue.error_code
                    job.error_message = str(sue)
                    job.current_stage = "YouTube extraction failed — verification required"
                    db.commit()
                    return

            if not source_media_path or not os.path.exists(source_media_path):
                job.job_status = "FAILED"
                job.error_message = "No source video file is available. Please upload your original video file."
                job.current_stage = "Missing source video"
                project.status = "failed"
                db.commit()
                return

            if mode == "acquire_only":
                info = probe_video_info(source_media_path)
                project.video_duration = info.get("duration_sec") or project.video_duration
                project.status = "ready"
                job.job_status = "COMPLETED"
                job.progress = 100
                job.current_stage = "Source video ready for clipping or conversion"
                job.completed_at = datetime.datetime.utcnow()
                db.commit()
                return

            if _is_job_cancelled(db, job.id):
                job.job_status = "CANCELLED"
                project.status = "cancelled"
                db.commit()
                return

            # Probe accurate source info
            src_info = probe_video_info(source_media_path)
            duration = int(src_info.get("duration_sec") or project.video_duration or 0)
            if duration <= 0:
                raise RuntimeError("Could not read valid video duration from source file.")
            project.video_duration = duration
            db.commit()

            # Load transcript cues (or run local Whisper STT if installed and captions absent)
            transcript_rows = db.query(Transcript).filter(Transcript.project_id == project.id).order_by(Transcript.start_time.asc()).all()
            cues = [{"start": t.start_time, "end": t.end_time, "text": t.text} for t in transcript_rows]
            if not cues and is_local_stt_available():
                import subprocess as _sp
                stt_wav = str(dirs["root"] / "stt_audio.wav")
                try:
                    _sp.run(
                        [FFMPEG_EXE, "-y", "-i", source_media_path, "-vn", "-acodec", "pcm_s16le", "-ar", "16000", "-ac", "1", stt_wav],
                        stdout=_sp.DEVNULL,
                        stderr=_sp.DEVNULL,
                        timeout=120,
                    )
                    if os.path.exists(stt_wav):
                        stt_res = transcribe_audio_if_available(stt_wav)
                        cues = stt_res.get("cues") or []
                        for c in cues:
                            db.add(Transcript(
                                id=f"tr-{uuid.uuid4().hex[:10]}",
                                project_id=project.id,
                                start_time=c["start"],
                                end_time=c["end"],
                                text=c["text"],
                            ))
                        db.commit()
                except Exception:
                    pass
                finally:
                    if os.path.exists(stt_wav):
                        try:
                            os.remove(stt_wav)
                        except Exception:
                            pass

            # Build segments depending on selected creation mode
            segments: List[Dict[str, Any]] = []
            if mode == "full_convert":
                job.job_status = "GENERATING_CLIPS"
                job.progress = 45
                job.current_stage = "Preparing full-length video conversion..."
                db.commit()
                segments = [{
                    "clip_number": 1,
                    "title": f"{project.video_title or project.project_name} ({aspect_ratio})",
                    "description": f"Full-length conversion ({duration}s) in {aspect_ratio} ({resolution}).",
                    "category": "Full Conversion",
                    "start_time": 0.0,
                    "end_time": float(duration),
                    "duration": duration,
                    "engagement_score": 0,
                    "selection_reason": "Full-length video conversion preserving original duration and audio sync.",
                    "output_format": aspect_ratio,
                }]
            elif mode == "manual":
                manual_list = options.get("manual_clips") or []
                if not manual_list:
                    raise RuntimeError("No manual clip timestamps were provided.")
                job.job_status = "GENERATING_CLIPS"
                job.progress = 45
                job.current_stage = f"Preparing {len(manual_list)} manual clip segment(s)..."
                db.commit()
                for idx, mc in enumerate(manual_list):
                    s_t = max(0.0, float(mc["start_time"]))
                    e_t = min(float(duration), float(mc["end_time"]))
                    if e_t <= s_t:
                        continue
                    segments.append({
                        "clip_number": idx + 1,
                        "title": (mc.get("title") or "").strip() or f"Manual Clip #{idx + 1}",
                        "description": f"Custom trimmed segment ({s_t:.1f}s – {e_t:.1f}s).",
                        "category": "Manual",
                        "start_time": s_t,
                        "end_time": e_t,
                        "duration": max(1, int(round(e_t - s_t))),
                        "engagement_score": 0,
                        "selection_reason": f"Manually selected from {s_t:.1f}s to {e_t:.1f}s.",
                        "output_format": aspect_ratio,
                    })
                if not segments:
                    raise RuntimeError("Manual clip start/end times were invalid.")
            else:
                # mode == "ai_auto"
                job.job_status = "ANALYZING"
                job.progress = 42
                job.current_stage = "Analyzing audio energy, scene changes, and transcript cues..."
                db.commit()

                meta = project.metadata_rel
                chapters = []
                has_real_audience = False
                if meta and meta.metadata_json:
                    try:
                        m_data = json.loads(meta.metadata_json)
                        chapters = (m_data.get("chapters") or []) + (m_data.get("description_timestamps") or [])
                        has_real_audience = bool(chapters or (meta.view_count and meta.view_count > 0))
                    except Exception:
                        pass

                analysis = analyze_video_for_clips(
                    video_path=source_media_path,
                    temp_dir=str(dirs["root"]),
                    video_title=project.video_title or project.project_name,
                    video_duration=duration,
                    category="General",
                    num_clips=int(options.get("num_clips", 6)),
                    target_duration=int(options.get("target_duration", 45)),
                    min_duration=options.get("min_duration", 30),
                    max_duration=options.get("max_duration", 60),
                    aspect_ratio=aspect_ratio,
                    transcript_cues=cues,
                    chapters_or_timestamps=chapters,
                    has_real_audience_data=has_real_audience,
                )
                segments = analysis["candidates"]

            if _is_job_cancelled(db, job.id):
                job.job_status = "CANCELLED"
                project.status = "cancelled"
                db.commit()
                return

            # Render each segment with FFmpeg
            has_overlay = bool(
                (watermark and watermark.get("enabled"))
                or (text_overlay and text_overlay.get("enabled"))
                or burn_subtitles
            )
            total_segs = len(segments)
            for idx, seg in enumerate(segments):
                if _is_job_cancelled(db, job.id):
                    job.job_status = "CANCELLED"
                    project.status = "cancelled"
                    db.commit()
                    return

                job.job_status = "APPLYING_WATERMARK" if has_overlay else "GENERATING_CLIPS"
                job.progress = 55 + int((idx / max(1, total_segs)) * 35)
                job.current_stage = f"Rendering output {idx + 1} of {total_segs} with FFmpeg..."
                db.commit()

                clip_id = f"clp-{uuid.uuid4().hex[:8]}"
                clip_file_path = dirs["clips"] / f"{clip_id}.mp4"
                thumb_file_path = dirs["thumbnails"] / f"{clip_id}.jpg"

                srt_file_path = None
                if burn_subtitles and cues:
                    cand_srt = str(dirs["subtitles"] / f"{clip_id}.srt")
                    start_offset = 0.0 if mode == "full_convert" else seg["start_time"]
                    clip_dur_limit = None if mode == "full_convert" else (seg["end_time"] - seg["start_time"])
                    if write_cues_to_srt(cues, cand_srt, clip_offset=start_offset, clip_duration=clip_dur_limit):
                        srt_file_path = cand_srt

                render_info = render_video_segment(
                    source_path=source_media_path,
                    output_path=str(clip_file_path),
                    start_sec=None if mode == "full_convert" else seg["start_time"],
                    duration_sec=None if mode == "full_convert" else max(1.0, seg["end_time"] - seg["start_time"]),
                    aspect_ratio=aspect_ratio,
                    resolution=resolution,
                    crop_mode=crop_mode,
                    watermark=watermark,
                    text_overlay=text_overlay,
                    subtitle_srt_path=srt_file_path,
                    subtitle_style=subtitle_style,
                )
                generate_thumbnail(str(clip_file_path), str(thumb_file_path), seek_sec=min(1.5, seg["duration"] * 0.25))

                rel_clip = os.path.relpath(clip_file_path, BASE_DIR).replace("\\", "/")
                rel_thumb = os.path.relpath(thumb_file_path, BASE_DIR).replace("\\", "/") if thumb_file_path.exists() else None

                db_clip = Clip(
                    id=clip_id,
                    project_id=project.id,
                    session_id=session_id,
                    clip_number=seg["clip_number"],
                    title=seg["title"],
                    description=seg["description"],
                    start_time=seg["start_time"],
                    end_time=seg["end_time"],
                    duration=seg["duration"],
                    engagement_score=seg["engagement_score"],
                    category=seg["category"],
                    selection_reason=seg["selection_reason"],
                    output_format=aspect_ratio,
                    resolution=render_info["actual_resolution"],
                    customization_json=json.dumps({
                        "crop_mode": crop_mode,
                        "width": render_info["width"],
                        "height": render_info["height"],
                        "was_capped": render_info["was_capped"],
                        "watermark": watermark or {},
                        "text_overlay": text_overlay or {},
                        "burn_subtitles": burn_subtitles,
                    }),
                    file_path=rel_clip,
                    thumbnail_path=rel_thumb,
                    status="ready",
                )
                db.add(db_clip)
                db.commit()

            # Package ZIP
            job.job_status = "EXPORTING"
            job.progress = 94
            job.current_stage = "Packaging ZIP archive..."
            db.commit()
            generate_project_zip(project.id, project.project_name, session_id=session_id)

            job.job_status = "COMPLETED"
            job.progress = 100
            job.current_stage = f"Completed — {total_segs} video output(s) ready"
            job.completed_at = datetime.datetime.utcnow()
            project.status = "completed"
            db.commit()

        except Exception as exc:
            print(f"Processing error on project {project_id}: {sanitize_log_message(str(exc))}")
            try:
                j = db.query(AnalysisJob).filter(AnalysisJob.project_id == project_id).first()
                p = db.query(Project).filter(Project.id == project_id).first()
                if j:
                    j.job_status = "FAILED"
                    j.error_code = "PROCESSING_FAILED"
                    j.error_message = "Video processing failed. Please check your source file and settings and try again."
                    j.current_stage = "Processing failed"
                if p:
                    p.status = "failed"
                db.commit()
            except Exception:
                pass
        finally:
            db.close()


def _launch_processing_thread(project_id: str, session_id: str, options: Dict[str, Any], db: Session):
    job = db.query(AnalysisJob).filter(AnalysisJob.project_id == project_id).first()
    if not job:
        job = AnalysisJob(
            id=f"job-{uuid.uuid4().hex[:8]}",
            project_id=project_id,
            session_id=session_id,
        )
        db.add(job)
    job.job_status = "QUEUED"
    job.progress = 3
    job.cancelled = False
    job.error_code = None
    job.error_message = None
    job.current_stage = "Queued for processing"
    db.commit()

    threading.Thread(
        target=background_processing_task,
        args=(project_id, session_id, options),
        daemon=True,
    ).start()


ACTIVE_JOB_STATUSES = {
    "QUEUED",
    "VALIDATING",
    "DOWNLOADING",
    "ANALYZING",
    "GENERATING_CLIPS",
    "APPLYING_WATERMARK",
    "EXPORTING",
}


# ----------------- PROJECT ENDPOINTS -----------------
@app.post("/api/projects/create")
def create_project(
    req: CreateProjectRequest,
    request: Request,
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    check_rate_limit(request, "create_proj", max_requests=25, window_sec=60)
    if not req.confirmed_rights:
        return _error_response(
            YOUTUBE_METADATA_FAILED,
            "Please confirm you have authorization to process this video.",
            400,
            fallback_available=False,
        )

    title = req.project_name or "Untitled Video Project"
    duration = 0
    thumb = None
    channel = ""
    views, likes, comments = 0, 0, 0
    raw_meta: Dict[str, Any] = {}
    can_acquire = False
    avail_reason = ""

    if req.source_url:
        if not is_valid_youtube_url(req.source_url):
            return _error_response(
                YOUTUBE_METADATA_FAILED,
                "Please enter a valid supported YouTube video URL.",
                400,
                fallback_available=False,
            )
        try:
            raw_meta = get_youtube_metadata(req.source_url)
        except YouTubeExtractionError as yte:
            return _error_response(
                yte.error_code,
                yte.message,
                yte.http_status,
                fallback_available=yte.fallback_available,
                retryable=yte.retryable,
                partial_metadata=yte.partial_metadata,
            )
        title = req.project_name or raw_meta.get("title") or title
        duration = int(raw_meta.get("duration") or 0)
        thumb = raw_meta.get("thumbnail")
        channel = raw_meta.get("channel_name", "")
        views = int(raw_meta.get("view_count") or 0)
        likes = int(raw_meta.get("like_count") or 0)
        comments = int(raw_meta.get("comment_count") or 0)
        can_acquire = bool(raw_meta.get("can_acquire_direct"))
        avail_reason = raw_meta.get("availability_reason", "")

    proj_id = f"prj-{uuid.uuid4().hex[:8]}"
    project = Project(
        id=proj_id,
        session_id=session.id,
        project_name=title,
        source_url=req.source_url,
        source_type=req.source_type or "youtube",
        creation_mode=req.mode,
        video_title=title,
        video_duration=duration,
        video_thumbnail=thumb,
        source_available=can_acquire,
        source_reason=avail_reason,
        settings_json=json.dumps(req.model_dump()),
        status="queued",
    )
    db.add(project)

    v_meta = VideoMetadata(
        id=f"vm-{uuid.uuid4().hex[:8]}",
        project_id=proj_id,
        view_count=views,
        like_count=likes,
        comment_count=comments,
        channel_name=channel,
        metadata_json=json.dumps(raw_meta),
    )
    db.add(v_meta)

    dirs = get_isolated_project_dirs(session.id, proj_id)
    with open(dirs["root"] / "source_metadata.json", "w", encoding="utf-8") as f:
        json.dump(raw_meta, f, indent=2)

    opts = req.model_dump()
    opts["watermark"] = _resolve_watermark_logo_path(session, opts.get("watermark"))
    _launch_processing_thread(proj_id, session.id, opts, db)

    return {"status": "success", "project_id": proj_id, "message": "Project created and queued."}


@app.post("/api/projects/{project_id}/process")
def process_existing_project(
    project_id: str,
    req: ProcessOptionsRequest,
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    project = verify_project_owner(project_id, session, db)
    existing_job = project.analysis_job
    if existing_job and existing_job.job_status in ACTIVE_JOB_STATUSES:
        return _error_response(
            YOUTUBE_DOWNLOAD_FAILED,
            "Processing is already in progress for this project.",
            409,
            fallback_available=False,
            retryable=True,
        )

    project.creation_mode = req.mode
    project.settings_json = json.dumps(req.model_dump())
    project.status = "queued"
    db.commit()

    opts = req.model_dump()
    opts["watermark"] = _resolve_watermark_logo_path(session, opts.get("watermark"))
    _launch_processing_thread(project.id, session.id, opts, db)
    return {"status": "success", "project_id": project.id}


@app.post("/api/projects/{project_id}/retry")
def retry_existing_project(
    project_id: str,
    req: Optional[ProcessOptionsRequest] = None,
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    """Retries processing on an existing project without creating duplicate project records."""
    project = verify_project_owner(project_id, session, db)
    existing_job = project.analysis_job
    if existing_job and existing_job.job_status in ACTIVE_JOB_STATUSES:
        return _error_response(
            YOUTUBE_DOWNLOAD_FAILED,
            "Processing is already in progress for this project.",
            409,
            fallback_available=False,
            retryable=True,
        )

    stored_opts: Dict[str, Any] = {}
    if project.settings_json:
        try:
            stored_opts = json.loads(project.settings_json)
        except Exception:
            stored_opts = {}

    opts = req.model_dump() if req else stored_opts
    if not opts:
        opts = {"mode": project.creation_mode or "ai_auto"}
    project.creation_mode = opts.get("mode", project.creation_mode or "ai_auto")
    project.settings_json = json.dumps(opts)
    project.status = "queued"
    db.commit()

    opts["watermark"] = _resolve_watermark_logo_path(session, opts.get("watermark"))
    _launch_processing_thread(project.id, session.id, opts, db)
    return {"status": "success", "project_id": project.id, "message": "Retrying project processing."}


@app.post("/api/projects/{project_id}/cancel")
def cancel_project_job(
    project_id: str,
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    project = verify_project_owner(project_id, session, db)
    job = project.analysis_job
    if job:
        job.cancelled = True
        job.job_status = "CANCELLED"
        job.current_stage = "Cancelled by user"
    project.status = "cancelled"
    db.commit()
    return {"status": "success"}


@app.get("/api/projects")
def list_projects(
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    projects = (
        db.query(Project)
        .filter(Project.session_id == session.id)
        .order_by(Project.created_at.desc())
        .all()
    )
    results = []
    for p in projects:
        clip_count = db.query(Clip).filter(Clip.project_id == p.id, Clip.session_id == session.id).count()
        job = p.analysis_job
        results.append({
            "id": p.id,
            "project_name": p.project_name,
            "source_url": p.source_url,
            "source_type": p.source_type,
            "creation_mode": p.creation_mode,
            "video_title": p.video_title,
            "video_duration": p.video_duration,
            "source_available": bool(p.source_available),
            "source_reason": p.source_reason,
            "status": p.status,
            "created_at": p.created_at.strftime("%Y-%m-%d %H:%M") if p.created_at else "",
            "clip_count": clip_count,
            "progress": job.progress if job else 0,
            "current_stage": job.current_stage if job else "",
            "job_status": job.job_status if job else p.status.upper(),
        })
    return {"projects": results}


@app.get("/api/projects/{project_id}")
def get_project_details(
    project_id: str,
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    project = verify_project_owner(project_id, session, db)
    job = project.analysis_job
    meta = project.metadata_rel
    clips = (
        db.query(Clip)
        .filter(Clip.project_id == project_id, Clip.session_id == session.id)
        .order_by(Clip.clip_number.asc(), Clip.created_at.desc())
        .all()
    )

    return {
        "id": project.id,
        "project_name": project.project_name,
        "source_url": project.source_url,
        "source_type": project.source_type,
        "creation_mode": project.creation_mode,
        "video_title": project.video_title,
        "video_duration": project.video_duration,
        "source_available": bool(project.source_available),
        "source_reason": project.source_reason,
        "source_stream_url": f"/api/projects/{project.id}/source" if project.video_filepath else None,
        "status": project.status,
        "job": {
            "progress": job.progress if job else 0,
            "stage": job.current_stage if job else "",
            "status": job.job_status if job else project.status.upper(),
            "error_code": job.error_code if job else None,
            "error": job.error_message if job else None,
        },
        "metadata": {
            "channel_name": meta.channel_name if meta else "",
            "view_count": meta.view_count if meta else 0,
            "like_count": meta.like_count if meta else 0,
            "comment_count": meta.comment_count if meta else 0,
        },
        "clips": [_serialize_clip(c) for c in clips],
    }


@app.get("/api/projects/{project_id}/source")
def stream_project_source(
    project_id: str,
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    project = verify_project_owner(project_id, session, db)
    if not project.video_filepath:
        raise HTTPException(status_code=404, detail="Source video not available.")
    fp = safe_resolve_path(project.video_filepath)
    if not fp.exists():
        raise HTTPException(status_code=404, detail="Source video file missing on disk.")
    return FileResponse(path=str(fp), media_type="video/mp4")


@app.get("/api/projects/{project_id}/thumbnail")
def get_project_thumbnail(
    project_id: str,
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    project = verify_project_owner(project_id, session, db)
    if not project.video_thumbnail:
        raise HTTPException(status_code=404, detail="Thumbnail not available.")
    if project.video_thumbnail.startswith("http://") or project.video_thumbnail.startswith("https://"):
        return JSONResponse({"thumbnail_url": project.video_thumbnail})
    fp = safe_resolve_path(project.video_thumbnail)
    if not fp.exists():
        raise HTTPException(status_code=404, detail="Thumbnail not found.")
    return FileResponse(path=str(fp), media_type="image/jpeg")


@app.get("/api/projects/{project_id}/subtitles")
def get_project_subtitles(
    project_id: str,
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    project = verify_project_owner(project_id, session, db)
    rows = db.query(Transcript).filter(Transcript.project_id == project.id).order_by(Transcript.start_time.asc()).all()
    return {
        "stt_available": is_local_stt_available(),
        "cues": [
            {"id": r.id, "start": r.start_time, "end": r.end_time, "text": r.text}
            for r in rows
        ],
    }


@app.put("/api/projects/{project_id}/subtitles")
def save_project_subtitles(
    project_id: str,
    cues: List[SubtitleCue],
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    project = verify_project_owner(project_id, session, db)
    db.query(Transcript).filter(Transcript.project_id == project.id).delete()
    for c in cues:
        if c.end > c.start and c.text.strip():
            db.add(Transcript(
                id=f"tr-{uuid.uuid4().hex[:10]}",
                project_id=project.id,
                start_time=c.start,
                end_time=c.end,
                text=c.text.strip(),
            ))
    db.commit()
    return {"status": "success", "count": len(cues)}


@app.get("/api/projects/{project_id}/zip")
def download_project_zip(
    project_id: str,
    clip_ids: Optional[str] = Query(None),
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    project = verify_project_owner(project_id, session, db)
    selected_paths = None
    if clip_ids:
        id_list = [x.strip() for x in clip_ids.split(",") if x.strip()]
        clips = db.query(Clip).filter(
            Clip.project_id == project.id,
            Clip.session_id == session.id,
            Clip.id.in_(id_list),
        ).all()
        selected_paths = [str(safe_resolve_path(c.file_path)) for c in clips if c.file_path]

    zip_file = generate_project_zip(project.id, project.project_name, session_id=session.id, clip_paths=selected_paths)
    if not os.path.exists(zip_file):
        raise HTTPException(status_code=404, detail="ZIP archive not available")
    return FileResponse(path=zip_file, filename=os.path.basename(zip_file), media_type="application/zip")


@app.patch("/api/projects/{project_id}")
def update_project(
    project_id: str,
    req: UpdateProjectRequest,
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    project = verify_project_owner(project_id, session, db)
    if req.project_name:
        project.project_name = req.project_name.strip()
    db.commit()
    return {"status": "success", "project": {"id": project.id, "project_name": project.project_name}}


@app.delete("/api/projects/{project_id}")
def delete_project(
    project_id: str,
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    project = verify_project_owner(project_id, session, db)
    dirs = get_isolated_project_dirs(session.id, project.id)
    if dirs["root"].exists():
        shutil.rmtree(dirs["root"], ignore_errors=True)
    db.delete(project)
    db.commit()
    return {"status": "success"}


# ----------------- CLIPS & CUSTOMIZATION -----------------
def _serialize_clip(c: Clip) -> Dict[str, Any]:
    custom = {}
    try:
        custom = json.loads(c.customization_json or "{}")
    except Exception:
        pass
    return {
        "id": c.id,
        "project_id": c.project_id,
        "clip_number": c.clip_number,
        "title": c.title,
        "description": c.description,
        "start_time": c.start_time,
        "end_time": c.end_time,
        "duration": c.duration,
        "score": c.engagement_score,
        "engagement_score": c.engagement_score,
        "category": c.category,
        "selection_reason": c.selection_reason,
        "aspect_ratio": c.output_format,
        "output_format": c.output_format,
        "resolution": c.resolution or "1080p",
        "width": custom.get("width"),
        "height": custom.get("height"),
        "was_capped": custom.get("was_capped", False),
        "customization": custom,
        "created_at": c.created_at.strftime("%Y-%m-%d %H:%M") if c.created_at else "",
        "video_url": f"/api/clips/{c.id}/stream",
        "thumbnail_url": f"/api/clips/{c.id}/thumbnail",
    }


@app.get("/api/clips")
def list_clips(
    category: Optional[str] = None,
    min_score: Optional[int] = None,
    project_id: Optional[str] = None,
    limit: Optional[int] = 100,
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    query = db.query(Clip).filter(Clip.session_id == session.id)
    if project_id:
        query = query.filter(Clip.project_id == project_id)
    if category and category != "ALL":
        query = query.filter(Clip.category == category)
    if min_score:
        query = query.filter(Clip.engagement_score >= min_score)

    clips = query.order_by(Clip.created_at.desc()).limit(limit or 100).all()
    return {"clips": [_serialize_clip(c) for c in clips]}


@app.get("/api/clips/{clip_id}")
def get_clip(
    clip_id: str,
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    clip = verify_clip_owner(clip_id, session, db)
    return _serialize_clip(clip)


@app.get("/api/clips/{clip_id}/stream")
def stream_clip_video(
    clip_id: str,
    download: bool = Query(False),
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    clip = verify_clip_owner(clip_id, session, db)
    if not clip.file_path:
        raise HTTPException(status_code=404, detail="Clip media not found")
    fp = safe_resolve_path(clip.file_path)
    if not fp.exists():
        raise HTTPException(status_code=404, detail="Media file not found on disk")
    safe_dl_name = re.sub(r"[^a-zA-Z0-9_-]", "_", clip.title or "clip")[:60] + ".mp4"
    return FileResponse(
        path=str(fp),
        media_type="video/mp4",
        filename=safe_dl_name if download else None,
    )


@app.get("/api/clips/{clip_id}/thumbnail")
def get_clip_thumbnail(
    clip_id: str,
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    clip = verify_clip_owner(clip_id, session, db)
    # 1. Check clip's own thumbnail file if already on disk
    if clip.thumbnail_path:
        fp = safe_resolve_path(clip.thumbnail_path)
        if fp.exists():
            return FileResponse(path=str(fp), media_type="image/jpeg")

    # 2. Generate thumbnail dynamically from clip MP4 if available
    if clip.file_path:
        clip_fp = safe_resolve_path(clip.file_path)
        if clip_fp.exists():
            try:
                dest_thumb = dirs["thumbnails"] / f"{clip.id}.jpg"
                seek = min(1.0, max(0.1, (clip.duration or 2.0) * 0.25))
                generate_thumbnail(str(clip_fp), str(dest_thumb), seek_sec=seek)
                if dest_thumb.exists():
                    clip.thumbnail_path = os.path.relpath(dest_thumb, BASE_DIR).replace("\\", "/")
                    db.commit()
                    return FileResponse(path=str(dest_thumb), media_type="image/jpeg")
            except Exception:
                pass

    # 3. Fallback to parent project's thumbnail if exists
    if clip.project_id:
        proj = db.query(Project).filter(Project.id == clip.project_id).first()
        if proj and proj.video_thumbnail:
            p_fp = safe_resolve_path(proj.video_thumbnail)
            if p_fp.exists():
                return FileResponse(path=str(p_fp), media_type="image/jpeg")

    raise HTTPException(status_code=404, detail="Thumbnail not available")


@app.patch("/api/clips/{clip_id}")
def update_clip(
    clip_id: str,
    req: UpdateClipRequest,
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    clip = verify_clip_owner(clip_id, session, db)
    if req.title is not None:
        clip.title = req.title.strip()
    if req.description is not None:
        clip.description = req.description
    db.commit()
    return {"status": "success", "clip": _serialize_clip(clip)}


@app.delete("/api/clips/{clip_id}")
def delete_clip(
    clip_id: str,
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    clip = verify_clip_owner(clip_id, session, db)
    for p in [clip.file_path, clip.thumbnail_path]:
        if p:
            try:
                fp = safe_resolve_path(p)
                if fp.exists():
                    fp.unlink()
            except Exception:
                pass
    db.delete(clip)
    db.commit()
    return {"status": "success"}


@app.post("/api/clips/batch-delete")
def batch_delete_clips(
    req: BatchDeleteRequest,
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    clips = db.query(Clip).filter(Clip.session_id == session.id, Clip.id.in_(req.clip_ids)).all()
    deleted = 0
    for c in clips:
        for p in [c.file_path, c.thumbnail_path]:
            if p:
                try:
                    fp = safe_resolve_path(p)
                    if fp.exists():
                        fp.unlink()
                except Exception:
                    pass
        db.delete(c)
        deleted += 1
    db.commit()
    return {"status": "success", "deleted_count": deleted}


@app.post("/api/clips/cleanup-old")
def cleanup_old_clips(
    days: int = Query(3, ge=1, le=90),
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    cutoff = datetime.datetime.utcnow() - datetime.timedelta(days=days)
    old_clips = db.query(Clip).filter(Clip.session_id == session.id, Clip.created_at < cutoff).all()
    deleted = 0
    for c in old_clips:
        for p in [c.file_path, c.thumbnail_path]:
            if p:
                try:
                    fp = safe_resolve_path(p)
                    if fp.exists():
                        fp.unlink()
                except Exception:
                    pass
        db.delete(c)
        deleted += 1
    db.commit()
    return {"status": "success", "deleted_count": deleted}


# ----------------- WATERMARK & VIDEO CUSTOMIZATION -----------------
@app.post("/api/watermark/upload")
async def upload_watermark_logo(
    file: UploadFile = File(...),
    session: AnonymousSession = Depends(get_or_create_session),
):
    safe_name = validate_image_filename(file.filename or "logo.png")
    ext = Path(safe_name).suffix.lower()
    wm_id = f"wm-{uuid.uuid4().hex[:10]}"
    wm_dir = get_session_storage_dir(session.id) / "watermarks"
    wm_dir.mkdir(parents=True, exist_ok=True)
    dest = wm_dir / f"{wm_id}{ext}"

    content = await file.read()
    if len(content) > MAX_WATERMARK_MB * 1024 * 1024:
        raise HTTPException(status_code=413, detail=f"Watermark image exceeds {MAX_WATERMARK_MB} MB.")
    with open(dest, "wb") as f:
        f.write(content)

    return {
        "status": "success",
        "logo_id": wm_id,
        "filename": safe_name,
        "preview_url": f"/api/watermark/logo/{wm_id}",
    }


@app.get("/api/watermark/logo/{logo_id}")
def get_watermark_logo(
    logo_id: str,
    session: AnonymousSession = Depends(get_or_create_session),
):
    wm_dir = get_session_storage_dir(session.id) / "watermarks"
    if wm_dir.exists():
        for f in wm_dir.iterdir():
            if f.stem == logo_id:
                return FileResponse(path=str(f))
    raise HTTPException(status_code=404, detail="Watermark logo not found")


@app.post("/api/watermark/preview")
def preview_watermark_frame(
    req: WatermarkPreviewRequest,
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    source_path = None
    if req.clip_id:
        clip = verify_clip_owner(req.clip_id, session, db)
        if clip.file_path:
            source_path = str(safe_resolve_path(clip.file_path))
    elif req.project_id:
        project = verify_project_owner(req.project_id, session, db)
        if project.video_filepath:
            source_path = str(safe_resolve_path(project.video_filepath))

    if not source_path or not os.path.exists(source_path):
        raise HTTPException(status_code=404, detail="Source video not available for frame preview.")

    info = probe_video_info(source_path)
    out_img = get_session_storage_dir(session.id) / f"preview_{uuid.uuid4().hex[:8]}.jpg"
    wm = _resolve_watermark_logo_path(session, req.watermark)
    try:
        ok = render_watermark_preview_frame(
            source_video=source_path,
            output_image=str(out_img),
            timestamp_sec=req.timestamp_sec,
            src_w=info["width"],
            src_h=info["height"],
            aspect_ratio=req.aspect_ratio,
            resolution=req.resolution,
            crop_mode=req.crop_mode,
            watermark=wm,
            text_overlay=req.text_overlay,
        )
        if not ok:
            raise HTTPException(status_code=500, detail="Could not render preview frame.")
        with open(out_img, "rb") as img_f:
            b64 = base64.b64encode(img_f.read()).decode("ascii")
        return {"status": "success", "image_data_url": f"data:image/jpeg;base64,{b64}"}
    finally:
        if out_img.exists():
            try:
                out_img.unlink()
            except Exception:
                pass


@app.post("/api/videos/customize")
def customize_clips(
    req: CustomizeRequest,
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    if not req.clip_ids:
        raise HTTPException(status_code=400, detail="Provide at least one clip_id to customize.")

    clips = db.query(Clip).filter(Clip.session_id == session.id, Clip.id.in_(req.clip_ids)).all()
    if not clips:
        raise HTTPException(status_code=404, detail="No matching clips found.")

    wm = _resolve_watermark_logo_path(session, req.watermark)
    updated = []
    for clip in clips:
        project = db.query(Project).filter(Project.id == clip.project_id, Project.session_id == session.id).first()
        # Re-render from original project source if available so repeated edits don't double-burn old watermarks!
        source_path = None
        if project and project.video_filepath:
            cand = safe_resolve_path(project.video_filepath)
            if cand.exists():
                source_path = str(cand)
                use_start = clip.start_time
                use_dur = max(1.0, clip.end_time - clip.start_time)
        if not source_path and clip.file_path:
            cand = safe_resolve_path(clip.file_path)
            if cand.exists():
                source_path = str(cand)
                use_start = None
                use_dur = None

        if not source_path:
            continue

        dirs = get_isolated_project_dirs(session.id, clip.project_id)
        out_path = dirs["clips"] / f"{clip.id}_custom.mp4"
        thumb_path = dirs["thumbnails"] / f"{clip.id}.jpg"

        srt_file = None
        if req.burn_subtitles and project:
            rows = db.query(Transcript).filter(Transcript.project_id == project.id).order_by(Transcript.start_time.asc()).all()
            cues = [{"start": r.start_time, "end": r.end_time, "text": r.text} for r in rows]
            if cues:
                cand_srt = str(dirs["subtitles"] / f"{clip.id}.srt")
                offset = use_start if use_start is not None else 0.0
                if write_cues_to_srt(cues, cand_srt, clip_offset=offset, clip_duration=use_dur):
                    srt_file = cand_srt

        render_info = render_video_segment(
            source_path=source_path,
            output_path=str(out_path),
            start_sec=use_start,
            duration_sec=use_dur,
            aspect_ratio=req.aspect_ratio,
            resolution=req.resolution,
            crop_mode=req.crop_mode,
            watermark=wm,
            text_overlay=req.text_overlay,
            subtitle_srt_path=srt_file,
            subtitle_style=req.subtitle_style,
        )

        final_path = dirs["clips"] / f"{clip.id}.mp4"
        shutil.move(str(out_path), str(final_path))
        generate_thumbnail(str(final_path), str(thumb_path))

        clip.output_format = req.aspect_ratio
        clip.resolution = render_info["actual_resolution"]
        clip.file_path = os.path.relpath(final_path, BASE_DIR).replace("\\", "/")
        clip.thumbnail_path = os.path.relpath(thumb_path, BASE_DIR).replace("\\", "/")
        clip.customization_json = json.dumps({
            "crop_mode": req.crop_mode,
            "width": render_info["width"],
            "height": render_info["height"],
            "was_capped": render_info["was_capped"],
            "watermark": req.watermark or {},
            "text_overlay": req.text_overlay or {},
            "burn_subtitles": req.burn_subtitles,
        })
        updated.append(_serialize_clip(clip))

    db.commit()
    return {"status": "success", "updated_count": len(updated), "clips": updated}


# ----------------- EXPORT JOBS -----------------
@app.post("/api/export")
def create_export(
    req: ExportRequest,
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    clips_query = db.query(Clip).filter(Clip.session_id == session.id)
    if req.project_id:
        verify_project_owner(req.project_id, session, db)
        clips_query = clips_query.filter(Clip.project_id == req.project_id)
    if req.clip_ids:
        clips_query = clips_query.filter(Clip.id.in_(req.clip_ids))

    clips = clips_query.all()
    if not clips:
        raise HTTPException(status_code=404, detail="No clips found to export.")

    export_id = f"exp-{uuid.uuid4().hex[:8]}"
    sess_exports = get_session_storage_dir(session.id) / "exports"
    sess_exports.mkdir(parents=True, exist_ok=True)
    zip_path = sess_exports / f"{export_id}_clips.zip"

    import zipfile
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
        for c in clips:
            if c.file_path:
                fp = safe_resolve_path(c.file_path)
                if fp.exists():
                    safe_title = re.sub(r"[^a-zA-Z0-9_-]", "_", c.title or c.id)[:50]
                    zf.write(fp, arcname=f"{safe_title}_{c.id}.mp4")

    job = ExportJob(
        id=export_id,
        project_id=req.project_id or clips[0].project_id,
        session_id=session.id,
        status="COMPLETED",
        progress=100,
        output_path=os.path.relpath(zip_path, BASE_DIR).replace("\\", "/"),
        completed_at=datetime.datetime.utcnow(),
    )
    db.add(job)
    db.commit()

    return {
        "status": "success",
        "export_id": export_id,
        "download_url": f"/api/export/{export_id}",
    }


@app.get("/api/export/{export_id}")
def download_export(
    export_id: str,
    session: AnonymousSession = Depends(get_or_create_session),
    db: Session = Depends(get_db),
):
    job = db.query(ExportJob).filter(ExportJob.id == export_id, ExportJob.session_id == session.id).first()
    if not job or not job.output_path:
        raise HTTPException(status_code=404, detail="Export not found")
    fp = safe_resolve_path(job.output_path)
    if not fp.exists():
        raise HTTPException(status_code=404, detail="Export file missing")
    return FileResponse(path=str(fp), filename=fp.name, media_type="application/zip")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.main:app", host="127.0.0.1", port=8000, reload=True)
