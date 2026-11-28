'use client';

import { useState, useRef, useEffect } from 'react';
import { X, Download, Trash2, Film, Share2, Gauge, Volume2, VolumeX, Maximize, Play, Pause } from 'lucide-react';
import ConfirmModal from '@/components/ConfirmModal';
import PublishModal from '@/components/PublishModal';
import { useToast } from '@/context/ToastContext';
import { api } from '@/utils/api';
import { formatDuration, formatTimestamp } from '@/utils/format';

export default function VideoPlayerModal({ clip, onClose, onDelete }) {
  const { toast } = useToast();
  const videoRef = useRef(null);
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(false);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.key === 'Escape') onClose();
      if (!videoRef.current) return;
      if (e.key === ' ' || e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (videoRef.current.paused) videoRef.current.play();
        else videoRef.current.pause();
      } else if (e.key.toLowerCase() === 'm') {
        videoRef.current.muted = !videoRef.current.muted;
        setIsMuted(videoRef.current.muted);
      } else if (e.key.toLowerCase() === 'f') {
        if (videoRef.current.requestFullscreen) videoRef.current.requestFullscreen();
      } else if (e.key === 'ArrowRight') {
        videoRef.current.currentTime += 5;
      } else if (e.key === 'ArrowLeft') {
        videoRef.current.currentTime = Math.max(0, videoRef.current.currentTime - 5);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  if (!clip) return null;

  const streamUrl = api.getClipStreamUrl(clip.id, false);
  const downloadUrl = api.getClipStreamUrl(clip.id, true);

  const handleSpeedChange = (speed) => {
    setPlaybackSpeed(speed);
    if (videoRef.current) videoRef.current.playbackRate = speed;
  };

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (videoRef.current.paused) videoRef.current.play();
    else videoRef.current.pause();
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    videoRef.current.muted = !videoRef.current.muted;
    setIsMuted(videoRef.current.muted);
  };

  return (
    <>
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '720px' }}>
          <div className="modal-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
              <Film size={18} color="#7c3aed" />
              <h3 style={{ fontSize: '15.5px', fontWeight: 800, margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {clip.title || 'Clip Preview'}
              </h3>
              <span className="badge purple">{clip.aspect_ratio || '9:16'}</span>
              <span className="badge green">{clip.resolution || '1080p'}</span>
            </div>
            <button onClick={onClose} style={{ color: 'var(--text-secondary)' }} aria-label="Close modal">
              <X size={20} />
            </button>
          </div>

          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ background: '#000', borderRadius: '6px', overflow: 'hidden', display: 'flex', justifyContent: 'center', minHeight: '300px' }}>
              <video
                ref={videoRef}
                src={streamUrl}
                controls
                autoPlay
                playsInline
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                style={{ maxHeight: '480px', maxWidth: '100%' }}
              />
            </div>

            {/* Playback Controls */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', background: 'var(--pill-bg)', padding: '8px 12px', borderRadius: '6px', border: '1.5px solid var(--border-color)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <button type="button" onClick={togglePlay} className="btn btn-secondary btn-sm">
                  {isPlaying ? <Pause size={13} /> : <Play size={13} />}
                  <span>{isPlaying ? 'Pause' : 'Play'}</span>
                </button>
                <button type="button" onClick={toggleMute} className="btn btn-secondary btn-sm">
                  {isMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
                </button>
                <button type="button" onClick={() => videoRef.current?.requestFullscreen?.()} className="btn btn-secondary btn-sm" title="Fullscreen (F)">
                  <Maximize size={13} />
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Gauge size={14} color="#7c3aed" />
                {[0.5, 1, 1.25, 1.5, 2].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => handleSpeedChange(s)}
                    className="btn btn-sm"
                    style={{
                      padding: '4px 8px',
                      background: playbackSpeed === s ? '#7c3aed' : 'var(--bg-card)',
                      color: playbackSpeed === s ? '#fff' : 'var(--text-primary)',
                      border: '1.5px solid var(--border-color)',
                    }}
                  >
                    {s}x
                  </button>
                ))}
              </div>
            </div>

            {/* Metadata */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px', background: 'var(--pill-bg)', padding: '10px 12px', borderRadius: '6px', border: '1.5px solid var(--border-color)', fontSize: '12.5px' }}>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '11px' }}>Resolution</div>
                <strong>{clip.width && clip.height ? `${clip.width}×${clip.height}` : clip.resolution || '1080p'}</strong>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '11px' }}>Duration</div>
                <strong>{formatDuration(clip.duration)}</strong>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '11px' }}>Source Range</div>
                <strong>{formatTimestamp(clip.start_time)} – {formatTimestamp(clip.end_time)}</strong>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '11px' }}>Score</div>
                <strong>{clip.engagement_score > 0 ? `${clip.engagement_score}/100` : 'N/A'}</strong>
              </div>
            </div>

            {clip.selection_reason && (
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', padding: '8px 12px', borderRadius: '6px', border: '1.5px solid var(--border-color)' }}>
                {clip.selection_reason}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
              {onDelete && (
                <button type="button" className="btn btn-danger btn-sm" onClick={() => setShowDeleteConfirm(true)}>
                  <Trash2 size={14} /> Delete Clip
                </button>
              )}

              <div style={{ display: 'flex', gap: '8px', marginLeft: 'auto' }}>
                <button
                  type="button"
                  onClick={() => setShowPublishModal(true)}
                  className="btn btn-secondary btn-sm"
                  style={{ borderColor: '#7c3aed', color: '#7c3aed', fontWeight: 700 }}
                >
                  <Share2 size={14} /> Publish
                </button>
                <a
                  href={downloadUrl}
                  download={`${clip.title || 'clip'}.mp4`}
                  className="btn btn-sm"
                  style={{ background: '#7c3aed', color: '#ffffff', fontWeight: 700 }}
                >
                  <Download size={14} /> Download MP4
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      {showPublishModal && <PublishModal clip={clip} onClose={() => setShowPublishModal(false)} />}

      <ConfirmModal
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={() => {
          onDelete && onDelete(clip.id);
          setShowDeleteConfirm(false);
          toast.success('Clip deleted.');
          onClose();
        }}
        title="Delete this Clip?"
        description="This clip file and thumbnail will be permanently removed from your session."
        confirmText="Delete Clip"
        variant="danger"
      />
    </>
  );
}
