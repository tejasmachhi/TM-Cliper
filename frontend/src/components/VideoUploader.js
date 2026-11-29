'use client';

import { useState, useRef } from 'react';
import { UploadCloud, FileVideo, AlertCircle, RefreshCw } from 'lucide-react';
import { api } from '@/utils/api';

  export default function VideoUploader({
    onUploaded,
    onCancel,
    compact = false,
    projectId = null,
    sourceUrl = '',
    projectName = '',
  }) {
    const inputRef = useRef(null);
    const [dragging, setDragging] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [progress, setProgress] = useState(0);
    const [fileName, setFileName] = useState('');
    const [error, setError] = useState('');

    const handleFile = async (file) => {
      if (!file) return;
      setError('');
      setFileName(file.name);
      setUploading(true);
      setProgress(0);

      try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('auto_process', 'false');
        if (projectId) formData.append('project_id', projectId);
        if (sourceUrl) formData.append('source_url', sourceUrl);
        if (projectName) formData.append('project_name', projectName);
        const res = await api.uploadVideo(formData, (pct) => setProgress(pct));
        onUploaded && onUploaded(res);
      } catch (err) {
        setError(err.message || 'Video upload failed. Check the file format and size.');
      } finally {
        setUploading(false);
      }
    };

    return (
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <FileVideo size={18} color="#7c3aed" />
            <span>{compact ? 'Upload Original Video File' : 'Direct Video Upload'}</span>
          </div>
          {onCancel && (
            <button type="button" onClick={onCancel} className="btn btn-secondary btn-sm">
              Back to URL
            </button>
          )}
        </div>

        <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div
            className={`upload-dropzone ${dragging ? 'dragging' : ''}`}
            onClick={() => !uploading && inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const dropped = e.dataTransfer?.files?.[0];
              if (dropped) handleFile(dropped);
            }}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".mp4,.mov,.mkv,.webm,.avi,.m4v,video/*"
              style={{ display: 'none' }}
              onChange={(e) => {
                const selected = e.target.files?.[0];
                if (selected) handleFile(selected);
              }}
            />

            {uploading ? (
              <>
                <RefreshCw size={28} color="#7c3aed" className="spin" />
                <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                  Uploading {fileName} ({progress}%)
                </div>
                <div style={{ width: '100%', maxWidth: '360px', height: '8px', background: 'var(--pill-bg)', borderRadius: '6px', overflow: 'hidden', border: '1.5px solid var(--border-color)' }}>
                  <div style={{ width: `${progress}%`, height: '100%', background: '#7c3aed', transition: 'width 0.15s ease' }} />
                </div>
              </>
            ) : (
              <>
                <UploadCloud size={30} color="#7c3aed" />
                <div style={{ fontWeight: 700, fontSize: '14.5px', color: 'var(--text-primary)' }}>
                  Click to select or drag &amp; drop a video file
                </div>
                <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                  Supports MP4, MOV, MKV, WEBM, AVI (up to 1 GB / 2 hours)
                </div>
              </>
            )}
          </div>

          {error && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: '6px',
                border: '1.5px solid #ef4444',
                background: 'rgba(239, 68, 68, 0.08)',
                color: '#ef4444',
                fontSize: '13px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <AlertCircle size={15} />
              <span>{error}</span>
            </div>
          )}
        </div>
      </div>
    );
  }
