'use client';

import { useState } from 'react';
import { Play, Search, UploadCloud, Sparkles, Sliders, Film, CheckCircle2, RefreshCw } from 'lucide-react';

export default function VideoUrlInput({
  url,
  onChangeUrl,
  onFetch,
  onSelectUploadMode,
  loading = false,
  error = '',
}) {
  const [focused, setFocused] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (url.trim()) {
      onFetch(url.trim());
    }
  };

  return (
    <div className="hero-workspace-card">
      <div className="brand-tag">
        <Play size={12} fill="#7c3aed" color="#7c3aed" />
        <span>TM CLIPPER</span>
      </div>

      <h2 className="hero-heading">Turn Long Videos Into Amazing Clips.</h2>

      <p className="hero-subtitle">
        Paste your YouTube video link, discover the best moments and create ready-to-publish short videos.
      </p>

      <form
        onSubmit={handleSubmit}
        className="url-input-box"
        style={{
          borderColor: focused ? '#7c3aed' : 'var(--border-dark)',
        }}
      >
        <div
          style={{
            width: '30px',
            height: '22px',
            borderRadius: '4px',
            background: '#ff0000',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Play size={11} fill="#ffffff" color="#ffffff" />
        </div>

        <input
          type="url"
          value={url}
          onChange={(e) => onChangeUrl(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder="Paste YouTube video URL here..."
          aria-label="YouTube video URL"
          required
        />

        <button type="submit" className="fetch-btn" disabled={loading || !url.trim()}>
          {loading ? (
            <>
              <RefreshCw size={15} className="spin" />
              <span>Fetching...</span>
            </>
          ) : (
            <>
              <Search size={15} />
              <span>Fetch Video</span>
            </>
          )}
        </button>
      </form>

      {error && (
        <div
          style={{
            width: '100%',
            maxWidth: '680px',
            padding: '10px 14px',
            borderRadius: '6px',
            border: '1.5px solid #ef4444',
            background: 'rgba(239, 68, 68, 0.08)',
            color: '#ef4444',
            fontSize: '13px',
            fontWeight: 600,
            textAlign: 'left',
          }}
        >
          {error}
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
        <button
          type="button"
          onClick={onSelectUploadMode}
          className="btn btn-secondary"
          style={{ height: '38px', fontWeight: 600 }}
        >
          <UploadCloud size={15} />
          <span>Upload Video Instead</span>
        </button>
      </div>

      <div className="capability-strip">
        <div className="cap-item">
          <Sparkles size={14} color="#7c3aed" />
          <span>AI-assisted clipping</span>
        </div>
        <div className="cap-item">
          <Sliders size={14} color="#7c3aed" />
          <span>Custom video editing</span>
        </div>
        <div className="cap-item">
          <Film size={14} color="#7c3aed" />
          <span>Multiple export formats</span>
        </div>
        <div className="cap-item">
          <CheckCircle2 size={14} color="#22c55e" />
          <span>Free to use</span>
        </div>
      </div>
    </div>
  );
}
