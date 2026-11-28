'use client';

import { useState, useRef } from 'react';
import { X, Play, Download, Trash2, Film, Sparkles, Upload, Share2, Copy, Gauge } from 'lucide-react';
import YouTubeLogo from '@/components/YouTubeLogo';
import UploadToYouTubeModal from '@/components/UploadToYouTubeModal';
import ConfirmModal from '@/components/ConfirmModal';
import { useToast } from '@/context/ToastContext';
import { api } from '@/utils/api';

export default function VideoPlayerModal({ clip, onClose, onDelete }) {
  const { toast } = useToast();
  const videoRef = useRef(null);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);

  if (!clip) return null;

  const streamUrl = api.getMediaUrl(clip.video_url || `/api/clips/${clip.id}/stream`);

  const handleSpeedChange = (speed) => {
    setPlaybackSpeed(speed);
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
    toast.info(`Playback speed set to ${speed}x`);
  };

  const handleCopyLink = () => {
    if (typeof window !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(streamUrl);
      toast.success('Direct video link copied to clipboard!');
    }
  };

  return (
    <>
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '680px' }}>
          <div className="modal-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Film size={20} color="#7c3aed" />
              <h3 style={{ fontSize: '16px', fontWeight: '800', color: 'var(--text-primary)' }}>
                {clip.title || 'Clip Preview'}
              </h3>
              <span className="badge green">HD 1080p</span>
              <span className="badge purple">{clip.aspect_ratio || clip.output_format || '9:16 Shorts'}</span>
            </div>
            <button onClick={onClose} style={{ color: 'var(--text-secondary)', background: 'none', border: 'none', cursor: 'pointer' }}>
              <X size={20} />
            </button>
          </div>

          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* HTML5 Video Player */}
            <div style={{ background: '#000', borderRadius: '6px', overflow: 'hidden', display: 'flex', justifyContent: 'center', minHeight: '340px', position: 'relative' }}>
              <video
                ref={videoRef}
                src={streamUrl}
                controls
                autoPlay
                playsInline
                style={{ maxHeight: '520px', maxWidth: '100%', borderRadius: '6px' }}
              >
                Your browser does not support HTML5 video preview.
              </video>
            </div>

            {/* Playback Speed Controls */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--pill-bg)', padding: '8px 14px', borderRadius: '6px', border: '1.5px solid var(--border-color)', flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                <Gauge size={14} color="#7c3aed" />
                <span>Playback Speed:</span>
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                {[0.75, 1, 1.25, 1.5, 2].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => handleSpeedChange(s)}
                    style={{
                      padding: '3px 8px',
                      borderRadius: '6px',
                      fontSize: '11px',
                      fontWeight: 700,
                      background: playbackSpeed === s ? '#7c3aed' : 'var(--bg-card)',
                      color: playbackSpeed === s ? '#ffffff' : 'var(--text-primary)',
                      border: '1.5px solid var(--border-color)',
                      cursor: 'pointer'
                    }}
                  >
                    {s}x
                  </button>
                ))}
              </div>
            </div>

            {/* Clip Metadata Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px', background: 'var(--pill-bg)', padding: '12px', borderRadius: '6px', border: '1.5px solid var(--border-color)' }}>
              <div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Resolution</div>
                <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>1080x1920 HD</div>
              </div>
              <div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Duration</div>
                <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{clip.duration ? `${clip.duration}s` : '30s'}</div>
              </div>
              <div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>AI Score</div>
                <div style={{ fontWeight: 700, color: '#7c3aed' }}>{clip.score || clip.engagement_score || 94}/100</div>
              </div>
              <div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Format</div>
                <div style={{ fontWeight: 700, color: '#22c55e' }}>{clip.aspect_ratio || '9:16 Shorts'}</div>
              </div>
            </div>

            {clip.selection_reason && (
              <div style={{ background: 'var(--bg-card)', padding: '10px 14px', borderRadius: '6px', fontSize: '12px', color: 'var(--text-secondary)', border: '1.5px solid var(--border-color)' }}>
                <span style={{ color: '#7c3aed', fontWeight: 700 }}>AI Highlight Analysis: </span>
                {clip.selection_reason}
              </div>
            )}

            {/* Action Bar */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowDeleteConfirm(true)}
                  style={{ color: '#ef4444', borderColor: 'rgba(239, 68, 68, 0.3)' }}
                >
                  <Trash2 size={14} /> Delete Clip
                </button>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={handleCopyLink}
                >
                  <Copy size={14} /> Copy Link
                </button>
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  onClick={() => setShowUploadModal(true)}
                  className="btn btn-secondary btn-sm"
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'rgba(255,0,0,0.08)', color: '#FF0000', borderColor: 'rgba(255,0,0,0.3)', fontWeight: 700 }}
                >
                  <YouTubeLogo size={14} />
                  <span>Publish to Shorts</span>
                </button>

                <a
                  href={streamUrl}
                  download={`${clip.title || 'clip'}.mp4`}
                  className="btn btn-primary btn-sm"
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)', fontWeight: 700 }}
                >
                  <Download size={14} /> Download HD MP4
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Upload Modal */}
      {showUploadModal && (
        <UploadToYouTubeModal
          clip={clip}
          onClose={() => setShowUploadModal(false)}
        />
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={() => {
          onDelete && onDelete(clip.id);
          setShowDeleteConfirm(false);
          toast.success('Clip deleted successfully.');
          onClose();
        }}
        title="Delete this Clip?"
        description="Are you sure you want to remove this highlight clip? It will be permanently removed from your project history."
        confirmText="Yes, Delete"
        variant="danger"
      />
    </>
  );
}
