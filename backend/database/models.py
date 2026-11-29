import datetime
from sqlalchemy import Column, String, Integer, Float, DateTime, ForeignKey, Text, Boolean
from sqlalchemy.orm import relationship

try:
    from backend.database.session import Base
except ImportError:
    from database.session import Base


class AnonymousSession(Base):
    __tablename__ = "anonymous_sessions"

    id = Column(String(64), primary_key=True, index=True)
    session_token_hash = Column(String(128), unique=True, index=True, nullable=False)
    preferences_json = Column(Text, default="{}")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    last_active_at = Column(DateTime, default=datetime.datetime.utcnow)
    expires_at = Column(DateTime, nullable=False, index=True)

    projects = relationship("Project", back_populates="session", cascade="all, delete-orphan")
    clips = relationship("Clip", back_populates="session", cascade="all, delete-orphan")
    connected_accounts = relationship("ConnectedAccount", back_populates="session", cascade="all, delete-orphan")
    export_jobs = relationship("ExportJob", back_populates="session", cascade="all, delete-orphan")
    publishing_jobs = relationship("PublishingJob", back_populates="session", cascade="all, delete-orphan")


class User(Base):
    """Retained for backward DB compatibility; anonymous sessions are the primary owner."""
    __tablename__ = "users"

    id = Column(String(50), primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    email = Column(String(150), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    subscription_plan = Column(String(50), default="FREE")
    credits = Column(Integer, default=0)
    is_admin = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    projects = relationship("Project", back_populates="user")
    clips = relationship("Clip", back_populates="user")
    connected_accounts = relationship("ConnectedAccount", back_populates="user")


class Project(Base):
    __tablename__ = "projects"

    id = Column(String(50), primary_key=True, index=True)
    session_id = Column(String(64), ForeignKey("anonymous_sessions.id"), nullable=True, index=True)
    user_id = Column(String(50), ForeignKey("users.id"), nullable=True)
    project_name = Column(String(200), nullable=False)
    source_url = Column(String(500), nullable=True)
    source_type = Column(String(50), default="youtube")  # youtube, upload
    creation_mode = Column(String(32), default="ai_auto")  # ai_auto, manual, full_convert
    video_title = Column(String(300), nullable=True)
    video_duration = Column(Integer, default=0)
    video_thumbnail = Column(String(500), nullable=True)
    video_filepath = Column(String(500), nullable=True)
    source_available = Column(Boolean, default=False)
    source_reason = Column(Text, nullable=True)
    settings_json = Column(Text, default="{}")
    status = Column(String(50), default="created")
    created_at = Column(DateTime, default=datetime.datetime.utcnow, index=True)

    session = relationship("AnonymousSession", back_populates="projects")
    user = relationship("User", back_populates="projects")
    metadata_rel = relationship("VideoMetadata", back_populates="project", uselist=False, cascade="all, delete-orphan")
    analysis_job = relationship("AnalysisJob", back_populates="project", uselist=False, cascade="all, delete-orphan")
    transcripts = relationship("Transcript", back_populates="project", cascade="all, delete-orphan")
    detection_events = relationship("DetectionEvent", back_populates="project", cascade="all, delete-orphan")
    clips = relationship("Clip", back_populates="project", cascade="all, delete-orphan")
    comments = relationship("Comment", back_populates="project", cascade="all, delete-orphan")
    export_jobs = relationship("ExportJob", back_populates="project", cascade="all, delete-orphan")


class VideoMetadata(Base):
    __tablename__ = "video_metadata"

    id = Column(String(50), primary_key=True, index=True)
    project_id = Column(String(50), ForeignKey("projects.id"), nullable=False, index=True)
    view_count = Column(Integer, default=0)
    like_count = Column(Integer, default=0)
    comment_count = Column(Integer, default=0)
    channel_name = Column(String(150), default="")
    metadata_json = Column(Text, default="{}")

    project = relationship("Project", back_populates="metadata_rel")


class AnalysisJob(Base):
    __tablename__ = "analysis_jobs"

    id = Column(String(50), primary_key=True, index=True)
    project_id = Column(String(50), ForeignKey("projects.id"), nullable=False, index=True)
    session_id = Column(String(64), nullable=True, index=True)
    job_status = Column(String(50), default="QUEUED")
    progress = Column(Integer, default=0)
    current_stage = Column(String(200), default="Queued")
    error_code = Column(String(64), nullable=True)
    error_message = Column(Text, nullable=True)
    cancelled = Column(Boolean, default=False)
    started_at = Column(DateTime, default=datetime.datetime.utcnow)
    completed_at = Column(DateTime, nullable=True)

    project = relationship("Project", back_populates="analysis_job")


class Transcript(Base):
    __tablename__ = "transcripts"

    id = Column(String(50), primary_key=True, index=True)
    project_id = Column(String(50), ForeignKey("projects.id"), nullable=False, index=True)
    start_time = Column(Float, nullable=False)
    end_time = Column(Float, nullable=False)
    text = Column(Text, nullable=False)
    speaker = Column(String(100), default="Speaker 1")

    project = relationship("Project", back_populates="transcripts")


class DetectionEvent(Base):
    __tablename__ = "detection_events"

    id = Column(String(50), primary_key=True, index=True)
    project_id = Column(String(50), ForeignKey("projects.id"), nullable=False, index=True)
    start_time = Column(Float, nullable=False)
    end_time = Column(Float, nullable=False)
    event_category = Column(String(100), nullable=False)
    engagement_score = Column(Integer, default=80)
    explanation = Column(Text, nullable=True)

    project = relationship("Project", back_populates="detection_events")


class Clip(Base):
    __tablename__ = "clips"

    id = Column(String(50), primary_key=True, index=True)
    project_id = Column(String(50), ForeignKey("projects.id"), nullable=False, index=True)
    session_id = Column(String(64), ForeignKey("anonymous_sessions.id"), nullable=True, index=True)
    user_id = Column(String(50), ForeignKey("users.id"), nullable=True)
    clip_number = Column(Integer, nullable=False)
    title = Column(String(300), nullable=False)
    description = Column(Text, nullable=True)
    start_time = Column(Float, nullable=False)
    end_time = Column(Float, nullable=False)
    duration = Column(Integer, nullable=False)
    engagement_score = Column(Integer, default=0)
    category = Column(String(100), default="General")
    selection_reason = Column(Text, default="")
    output_format = Column(String(50), default="9:16")
    resolution = Column(String(32), default="1080p")
    customization_json = Column(Text, default="{}")
    file_path = Column(String(500), nullable=True)
    thumbnail_path = Column(String(500), nullable=True)
    status = Column(String(50), default="ready")
    created_at = Column(DateTime, default=datetime.datetime.utcnow, index=True)

    project = relationship("Project", back_populates="clips")
    session = relationship("AnonymousSession", back_populates="clips")
    user = relationship("User", back_populates="clips")
    publishing_jobs = relationship("PublishingJob", back_populates="clip", cascade="all, delete-orphan")


class ExportJob(Base):
    __tablename__ = "export_jobs"

    id = Column(String(50), primary_key=True, index=True)
    project_id = Column(String(50), ForeignKey("projects.id"), nullable=False, index=True)
    session_id = Column(String(64), ForeignKey("anonymous_sessions.id"), nullable=False, index=True)
    status = Column(String(32), default="QUEUED")
    progress = Column(Integer, default=0)
    output_path = Column(String(500), nullable=True)
    format_config_json = Column(Text, default="{}")
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    completed_at = Column(DateTime, nullable=True)

    project = relationship("Project", back_populates="export_jobs")
    session = relationship("AnonymousSession", back_populates="export_jobs")


class Comment(Base):
    __tablename__ = "comments"

    id = Column(String(50), primary_key=True, index=True)
    project_id = Column(String(50), ForeignKey("projects.id"), nullable=False)
    comment_text = Column(Text, nullable=False)
    like_count = Column(Integer, default=0)
    published_at = Column(String(100), nullable=True)
    timestamp_reference = Column(String(50), nullable=True)

    project = relationship("Project", back_populates="comments")


class ConnectedAccount(Base):
    __tablename__ = "connected_accounts"

    id = Column(String(50), primary_key=True, index=True)
    session_id = Column(String(64), ForeignKey("anonymous_sessions.id"), nullable=True, index=True)
    user_id = Column(String(50), ForeignKey("users.id"), nullable=True, index=True)
    provider = Column(String(50), default="youtube", nullable=False)  # youtube, instagram, facebook
    channel_id = Column(String(100), nullable=True)
    channel_title = Column(String(255), nullable=True)
    channel_handle = Column(String(100), nullable=True)
    channel_thumbnail = Column(String(500), nullable=True)
    subscriber_count = Column(Integer, default=0)
    encrypted_refresh_token = Column(Text, nullable=True)
    encrypted_access_token = Column(Text, nullable=True)
    access_token = Column(Text, nullable=True)  # Kept nullable only for legacy DB compat; no longer written plaintext
    token_expiry = Column(DateTime, nullable=True)
    granted_scopes = Column(Text, nullable=True)
    account_metadata_json = Column(Text, default="{}")
    default_privacy = Column(String(20), default="public")
    default_title = Column(String(200), default="{{clip_title}} #Shorts")
    default_description = Column(Text, default="Created with TM Clipper.")
    default_tags = Column(String(300), default="shorts, clips, video")
    connected_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    session = relationship("AnonymousSession", back_populates="connected_accounts")
    user = relationship("User", back_populates="connected_accounts")
    publishing_jobs = relationship("PublishingJob", back_populates="account", cascade="all, delete-orphan")


class PublishingJob(Base):
    __tablename__ = "publishing_jobs"

    id = Column(String(50), primary_key=True, index=True)
    session_id = Column(String(64), ForeignKey("anonymous_sessions.id"), nullable=False, index=True)
    clip_id = Column(String(50), ForeignKey("clips.id"), nullable=False, index=True)
    account_id = Column(String(50), ForeignKey("connected_accounts.id"), nullable=True)
    platform = Column(String(32), nullable=False)  # youtube, instagram, facebook
    status = Column(String(32), default="QUEUED")  # QUEUED, UPLOADING, PUBLISHED, FAILED
    title = Column(String(300), nullable=True)
    description = Column(Text, nullable=True)
    privacy = Column(String(32), default="public")
    target_page_id = Column(String(100), nullable=True)
    platform_post_id = Column(String(150), nullable=True)
    platform_url = Column(String(500), nullable=True)
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    session = relationship("AnonymousSession", back_populates="publishing_jobs")
    clip = relationship("Clip", back_populates="publishing_jobs")
    account = relationship("ConnectedAccount", back_populates="publishing_jobs")


class Subscription(Base):
    __tablename__ = "subscriptions"
    __table_args__ = {'extend_existing': True}

    id = Column(String(50), primary_key=True, index=True)
    user_id = Column(String(50), ForeignKey("users.id"), nullable=True)
    plan = Column(String(50), default="FREE")
    status = Column(String(50), default="active")
    billing_period = Column(String(50), default="monthly")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)


class UsageRecord(Base):
    __tablename__ = "usage_records"
    __table_args__ = {'extend_existing': True}

    id = Column(String(50), primary_key=True, index=True)
    user_id = Column(String(50), ForeignKey("users.id"), nullable=True)
    project_id = Column(String(50), ForeignKey("projects.id"), nullable=True)
    processing_minutes = Column(Float, default=0.0)
    credits_used = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
