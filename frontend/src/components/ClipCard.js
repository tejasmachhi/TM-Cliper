'use client';

import { useState } from 'react';
import { Play, Download, Trash2, Share2, Edit2, Check, X, Film } from 'lucide-react';
import { api } from '@/utils/api';
import { formatDuration, formatTimestamp } from '@/utils/format';

export default function ClipCard({
  clip,
  selected = false,
  selectable = false,
  onToggleSelect,
  onPreview,
  onPublish,
  onDelete,
  onRenamed,
}) {
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleInput, setTitleInput] = useState(clip.title || '');

  const thumbUrl = api.getClipThumbnailUrl(clip.id);
  const downloadUrl = api.getClipStreamUrl(clip.id, true);

  const handleSaveTitle = async () => {
    if (!titleInput.trim()) return;
    try {
      const res = await api.updateClip(clip.id, { title: titleInput.trim() });
      setEditingTitle(false);
      onRenamed && onRenamed(res.clip || { ...clip, title: titleInput.trim() });
    } catch {
      setEditingTitle(false);
    }
  };

  return (
    <div
      className="card"
      style={{
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        borderColor: selected ? '#7c3aed' : 'var(--border-color)',
      }}
    >
      {/* Thumbnail */}
      <div
        onClick={() => onPreview && onPreview(clip)}
        style={{ position: 'relative', height: '175px', background: '#0f172a', cursor: 'pointer', overflow: 'hidden' }}
      >
        {selectable && (
          <div
            onClick={(e) => {
              e.stopPropagation();
              onToggleSelect && onToggleSelect(clip.id);
            }}
            style={{
              position: 'absolute',
              top: '10px',
              left: '10px',
              zIndex: 5,
              width: '22px',
              height: '22px',
              borderRadius: '6px',
              border: `1.5px solid ${selected ? '#7c3aed' : '#ffffff'}`,
              background: selected ? '#7c3aed' : 'rgba(15, 23, 42, 0.7)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {selected && <Check size={14} color="#ffffff" strokeWidth={3} />}
          </div>
        )}

        <img
          src={thumbUrl}
          alt={clip.title}
          loading="lazy"
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '6px', background: 'rgba(255,255,255,0.9)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Play size={18} fill="#0f172a" color="#0f172a" />
          </div>
        </div>

        {clip.engagement_score > 0 && (
          <div style={{ position: 'absolute', top: '10px', right: '10px', background: '#7c3aed', color: '#fff', padding: '2px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: 700 }}>
            {clip.engagement_score}/100
          </div>
        )}

        <div style={{ position: 'absolute', bottom: '8px', right: '8px', background: 'rgba(0,0,0,0.8)', color: '#fff', padding: '2px 7px', borderRadius: '4px', fontSize: '11px', fontFamily: 'Inter, sans-serif', fontWeight: 600 }}>
          {formatDuration(clip.duration)}
        </div>
        <div style={{ position: 'absolute', bottom: '8px', left: '8px', background: 'rgba(0,0,0,0.8)', color: '#cbd5e1', padding: '2px 7px', borderRadius: '4px', fontSize: '11px', fontFamily: 'Inter, sans-serif' }}>
          {clip.aspect_ratio || '9:16'} • {clip.resolution || '1080p'}
        </div>
      </div>

      {/* Details */}
      <div style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px', flex: 1, justifyContent: 'space-between' }}>
        <div>
          {editingTitle ? (
            <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
              <input
                type="text"
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                style={{ flex: 1, padding: '4px 8px', fontSize: '13px' }}
                autoFocus
              />
              <button type="button" onClick={handleSaveTitle} className="btn btn-primary btn-sm" style={{ padding: '5px 8px' }}>
                <Check size={13} />
              </button>
              <button type="button" onClick={() => setEditingTitle(false)} className="btn btn-secondary btn-sm" style={{ padding: '5px 8px' }}>
                <X size={13} />
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '6px' }}>
              <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.35 }}>
                {clip.title}
              </h4>
              <button type="button" onClick={() => setEditingTitle(true)} style={{ color: 'var(--text-muted)', flexShrink: 0 }} title="Edit title">
                <Edit2 size={13} />
              </button>
            </div>
          )}

          <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '4px', fontFamily: 'Inter, sans-serif' }}>
            Source: {formatTimestamp(clip.start_time)} – {formatTimestamp(clip.end_time)}
          </div>
        </div>

        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          <button type="button" onClick={() => onPreview && onPreview(clip)} className="btn btn-secondary btn-sm" style={{ flex: 1 }}>
            <Play size={13} /> Preview
          </button>
          <a href={downloadUrl} download={`${clip.title || 'clip'}.mp4`} className="btn btn-sm" style={{ flex: 1, background: '#7c3aed', color: '#fff', fontWeight: 700 }}>
            <Download size={13} /> MP4
          </a>
          {onPublish && (
            <button type="button" onClick={() => onPublish(clip)} className="btn btn-secondary btn-sm" title="Publish">
              <Share2 size={13} />
            </button>
          )}
          {onDelete && (
            <button type="button" onClick={() => onDelete(clip.id)} className="btn btn-danger btn-sm" title="Delete clip">
              <Trash2 size={13} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
