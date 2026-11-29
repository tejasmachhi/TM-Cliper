'use client';

import { Eye, Clock, CheckCircle2, AlertTriangle, User } from 'lucide-react';
import { formatDuration, formatCount } from '@/utils/format';

export default function VideoPreview({
  metadata,
  sourceType,
  uploadedProject,
  onChangeSource,
  extractErrorCode = null,
}) {
  if (sourceType === 'upload' && uploadedProject) {
    return (
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <CheckCircle2 size={18} color="#22c55e" />
            <span>Uploaded Video Ready</span>
          </div>
          <button type="button" onClick={onChangeSource} className="btn btn-secondary btn-sm">
            Change Source
          </button>
        </div>
        <div className="card-body">
          <div className="video-source-grid">
            <div style={{ background: '#000', borderRadius: '6px', overflow: 'hidden', border: '1.5px solid var(--border-color)' }}>
              <video
                src={uploadedProject.source_url}
                controls
                style={{ width: '100%', maxHeight: '280px', display: 'block' }}
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 800, color: 'var(--text-primary)' }}>
                {uploadedProject.video_title}
              </h3>
              <div style={{ display: 'flex', gap: '14px', fontSize: '13px', color: 'var(--text-secondary)', flexWrap: 'wrap' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <Clock size={14} /> {formatDuration(uploadedProject.video_duration)}
                </span>
                <span className="badge green">Direct Local Source</span>
              </div>
              <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', padding: '10px 12px', borderRadius: '6px', border: '1.5px solid rgba(34, 197, 94, 0.4)', background: 'rgba(34, 197, 94, 0.08)' }}>
                Original video file is stored in your private session and ready for AI clipping, manual trimming, or full-length conversion.
              </div>
              {uploadedProject.original_source_url && (
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)', wordBreak: 'break-all' }}>
                  Original YouTube URL preserved: <strong>{uploadedProject.original_source_url}</strong>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!metadata) return null;

  const canAcquire = Boolean(metadata.can_acquire_direct);

  return (
    <div className="card">
      <div className="card-header">
        <div className="card-title">
          <Eye size={18} color="#7c3aed" />
          <span>Source Video Preview</span>
        </div>
        <button type="button" onClick={onChangeSource} className="btn btn-secondary btn-sm">
          Change Video
        </button>
      </div>

      <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div className="video-source-grid">
          {/* Official YouTube Embedded Player */}
          <div style={{ position: 'relative', aspectRatio: '16 / 9', background: '#000', borderRadius: '6px', overflow: 'hidden', border: '1.5px solid var(--border-color)' }}>
            {metadata.embed_url ? (
              <iframe
                src={metadata.embed_url}
                title={metadata.title}
                style={{ width: '100%', height: '100%', border: 'none' }}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <img src={metadata.thumbnail} alt={metadata.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            )}
          </div>

          {/* Video Metadata */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
              {metadata.thumbnail && (
                <img
                  src={metadata.thumbnail}
                  alt={metadata.title}
                  style={{ width: '88px', height: '52px', objectFit: 'cover', borderRadius: '6px', border: '1.5px solid var(--border-color)', flexShrink: 0 }}
                />
              )}
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.35 }}>
                  {metadata.title}
                </h3>
                <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <User size={13} />
                  <strong>{metadata.channel_name}</strong>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', fontSize: '12.5px', color: 'var(--text-secondary)' }}>
              <span className="badge purple">
                <Clock size={12} /> {metadata.duration ? formatDuration(metadata.duration) : 'Duration N/A'}
              </span>
              {metadata.view_count !== null && metadata.view_count !== undefined && (
                <span>{formatCount(metadata.view_count)} views</span>
              )}
              {metadata.chapters?.length > 0 && (
                <span>{metadata.chapters.length} chapters detected</span>
              )}
            </div>

            {/* Honest Source Acquisition Status */}
            <div
              style={{
                padding: '12px',
                borderRadius: '6px',
                border: `1.5px solid ${canAcquire ? '#22c55e' : '#f59e0b'}`,
                background: canAcquire ? 'rgba(34, 197, 94, 0.08)' : 'rgba(245, 158, 11, 0.08)',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                fontSize: '12.5px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, color: canAcquire ? '#15803d' : '#b45309' }}>
                {canAcquire ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
                <span>
                  {canAcquire
                    ? 'Video information loaded successfully.'
                    : extractErrorCode === 'YOUTUBE_BOT_VERIFICATION_REQUIRED'
                      ? 'YouTube requires additional verification.'
                      : 'This video cannot currently be processed.'}
                </span>
              </div>
              <div style={{ color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                {canAcquire
                  ? metadata.availability_reason || 'Video information loaded successfully.'
                  : metadata.availability_reason || 'This video cannot currently be processed. Try uploading your video file instead.'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
