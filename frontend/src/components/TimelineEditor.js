'use client';

import { useState, useRef } from 'react';
import { Scissors, Plus, Trash2, Copy, Play } from 'lucide-react';
import { formatTimestamp, parseTimestampInput } from '@/utils/format';

export default function TimelineEditor({ sourceUrl, duration = 120, clips, onChange }) {
  const videoRef = useRef(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [activeIdx, setActiveIdx] = useState(0);

  const safeDuration = Math.max(10, Number(duration) || 120);
  const currentClip = clips[activeIdx] || clips[0];

  const handleSeekTo = (sec) => {
    const clamped = Math.max(0, Math.min(safeDuration, sec));
    setCurrentTime(clamped);
    if (videoRef.current) {
      videoRef.current.currentTime = clamped;
    }
  };

  const updateClipAt = (idx, patch) => {
    const next = clips.map((c, i) => (i === idx ? { ...c, ...patch } : c));
    onChange(next);
  };

  const addClip = () => {
    const start = Math.min(Math.max(0, Math.round(currentTime)), Math.max(0, safeDuration - 10));
    const end = Math.min(safeDuration, start + 30);
    const next = [
      ...clips,
      {
        title: `Manual Clip #${clips.length + 1}`,
        start_time: start,
        end_time: end,
      },
    ];
    onChange(next);
    setActiveIdx(next.length - 1);
  };

  const duplicateClip = (idx) => {
    const src = clips[idx];
    if (!src) return;
    const next = [...clips, { ...src, title: `${src.title} (Copy)` }];
    onChange(next);
    setActiveIdx(next.length - 1);
  };

  const removeClip = (idx) => {
    if (clips.length <= 1) return;
    const next = clips.filter((_, i) => i !== idx);
    onChange(next);
    setActiveIdx(Math.max(0, Math.min(activeIdx, next.length - 1)));
  };

  return (
    <div className="card">
      <div className="card-header">
        <div className="card-title">
          <Scissors size={18} color="#7c3aed" />
          <span>Manual Timeline Clipping</span>
        </div>
        <button type="button" onClick={addClip} className="btn btn-secondary btn-sm">
          <Plus size={14} /> Add Clip
        </button>
      </div>

      <div className="card-body timeline-editor-box">
        {sourceUrl ? (
          <div style={{ background: '#000', borderRadius: '6px', overflow: 'hidden', border: '1.5px solid var(--border-color)' }}>
            <video
              ref={videoRef}
              src={sourceUrl}
              controls
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              style={{ width: '100%', maxHeight: '320px', display: 'block' }}
            />
          </div>
        ) : (
          <div style={{ padding: '16px', borderRadius: '6px', border: '1.5px solid var(--border-color)', background: 'var(--pill-bg)', fontSize: '13px', color: 'var(--text-secondary)' }}>
            Source video preview will appear once acquired or uploaded. You can still enter exact start and end timestamps below.
          </div>
        )}

        {/* Visual Timeline Scrubber */}
        {currentClip && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '6px', fontFamily: 'Inter, sans-serif' }}>
              <span>Playhead: {formatTimestamp(currentTime)}</span>
              <span>
                Selected: {formatTimestamp(currentClip.start_time)} – {formatTimestamp(currentClip.end_time)} (
                {Math.max(0, Math.round(currentClip.end_time - currentClip.start_time))}s)
              </span>
              <span>Total: {formatTimestamp(safeDuration)}</span>
            </div>

            <div
              className="timeline-track"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = (e.clientX - rect.left) / rect.width;
                handleSeekTo(ratio * safeDuration);
              }}
            >
              <div
                className="timeline-selection"
                style={{
                  left: `${(currentClip.start_time / safeDuration) * 100}%`,
                  width: `${Math.max(1, ((currentClip.end_time - currentClip.start_time) / safeDuration) * 100)}%`,
                }}
              />
              <div
                className="timeline-playhead"
                style={{ left: `${(currentTime / safeDuration) * 100}%` }}
              />
            </div>
          </div>
        )}

        {/* Clip Segment List */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {clips.map((c, idx) => {
            const clipDur = Math.max(0, Math.round(c.end_time - c.start_time));
            const isSelected = idx === activeIdx;
            return (
              <div
                key={idx}
                onClick={() => setActiveIdx(idx)}
                style={{
                  padding: '12px',
                  borderRadius: '6px',
                  border: `1.5px solid ${isSelected ? '#7c3aed' : 'var(--border-color)'}`,
                  background: isSelected ? 'rgba(124, 58, 237, 0.05)' : 'var(--bg-primary)',
                  display: 'grid',
                  gridTemplateColumns: '1.5fr 1fr 1fr auto auto',
                  gap: '10px',
                  alignItems: 'end',
                }}
              >
                <div>
                  <label style={{ fontSize: '11.5px' }}>Clip Title</label>
                  <input
                    type="text"
                    value={c.title}
                    onChange={(e) => updateClipAt(idx, { title: e.target.value })}
                    style={{ width: '100%' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '11.5px' }}>Start (sec or mm:ss)</label>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    <input
                      type="text"
                      value={formatTimestamp(c.start_time)}
                      onChange={(e) => updateClipAt(idx, { start_time: Math.min(parseTimestampInput(e.target.value), safeDuration - 1) })}
                      style={{ width: '100%', fontFamily: 'Inter, sans-serif' }}
                    />
                    {sourceUrl && (
                      <button
                        type="button"
                        onClick={() => updateClipAt(idx, { start_time: Math.round(currentTime) })}
                        className="btn btn-secondary btn-sm"
                        title="Set start to current playhead"
                      >
                        In
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: '11.5px' }}>End ({clipDur}s)</label>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    <input
                      type="text"
                      value={formatTimestamp(c.end_time)}
                      onChange={(e) => updateClipAt(idx, { end_time: Math.min(safeDuration, Math.max(c.start_time + 1, parseTimestampInput(e.target.value))) })}
                      style={{ width: '100%', fontFamily: 'Inter, sans-serif' }}
                    />
                    {sourceUrl && (
                      <button
                        type="button"
                        onClick={() => updateClipAt(idx, { end_time: Math.max(c.start_time + 1, Math.round(currentTime)) })}
                        className="btn btn-secondary btn-sm"
                        title="Set end to current playhead"
                      >
                        Out
                      </button>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '6px' }}>
                  {sourceUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        handleSeekTo(c.start_time);
                        videoRef.current?.play();
                      }}
                      className="btn btn-secondary btn-sm"
                      title="Preview segment"
                    >
                      <Play size={13} />
                    </button>
                  )}
                  <button type="button" onClick={() => duplicateClip(idx)} className="btn btn-secondary btn-sm" title="Duplicate clip">
                    <Copy size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeClip(idx)}
                    disabled={clips.length <= 1}
                    className="btn btn-danger btn-sm"
                    title="Remove clip"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
