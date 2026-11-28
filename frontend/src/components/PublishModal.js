'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { X, Upload, CheckCircle2, AlertTriangle, RefreshCw, ExternalLink, Share2 } from 'lucide-react';
import { api } from '@/utils/api';

export default function PublishModal({ clip, onClose }) {
  const [accounts, setAccounts] = useState([]);
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [selectedPlatforms, setSelectedPlatforms] = useState([]);
  const [title, setTitle] = useState(clip?.title || 'Video Clip');
  const [description, setDescription] = useState(clip?.description || '');
  const [hashtags, setHashtags] = useState('#shorts #clips');
  const [privacy, setPrivacy] = useState('public');
  const [uploadType, setUploadType] = useState('shorts');
  const [fbPageId, setFbPageId] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [jobs, setJobs] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .getSocialAccounts()
      .then((res) => {
        const list = res?.accounts || [];
        setAccounts(list);
        setSelectedPlatforms(list.map((a) => a.provider));
        const fb = list.find((a) => a.provider === 'facebook');
        if (fb?.pages?.length > 0) setFbPageId(fb.pages[0].page_id);
      })
      .catch(() => {})
      .finally(() => setLoadingAccounts(false));
  }, []);

  useEffect(() => {
    if (!jobs.length) return;
    const active = jobs.some((j) => j.status === 'QUEUED' || j.status === 'UPLOADING');
    if (!active) return;

    const timer = setInterval(async () => {
      try {
        const res = await api.getPublishingStatus(jobs[0].id, clip.id);
        if (res?.jobs) setJobs(res.jobs);
      } catch {
        // ignore transient poll error
      }
    }, 2000);
    return () => clearInterval(timer);
  }, [jobs, clip?.id]);

  if (!clip) return null;

  const connectedByProvider = Object.fromEntries(accounts.map((a) => [a.provider, a]));

  const togglePlatform = (p) => {
    if (!connectedByProvider[p]) return;
    setSelectedPlatforms((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  };

  const handlePublish = async (e) => {
    e.preventDefault();
    if (selectedPlatforms.length === 0) {
      setError('Select at least one connected platform.');
      return;
    }
    setPublishing(true);
    setError('');
    try {
      const res = await api.publishMultiPlatform({
        clip_id: clip.id,
        platforms: selectedPlatforms,
        title,
        description,
        hashtags,
        privacy,
        upload_type: uploadType,
        facebook_page_id: fbPageId || null,
      });
      setJobs(res.jobs || []);
    } catch (err) {
      setError(err.message || 'Could not start publishing.');
    } finally {
      setPublishing(false);
    }
  };

  const handleRetry = async (jobId) => {
    try {
      await api.retryPublishingJob(jobId);
      setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, status: 'QUEUED', error_message: null } : j)));
    } catch (err) {
      setError(err.message || 'Retry failed.');
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '580px' }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Share2 size={18} color="#7c3aed" />
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800 }}>Publish Clip</h3>
          </div>
          <button onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {loadingAccounts ? (
            <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary)' }}>
              <RefreshCw size={20} className="spin" />
              <div style={{ marginTop: '6px' }}>Loading connected accounts...</div>
            </div>
          ) : accounts.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '18px' }}>
              <p style={{ marginBottom: '14px' }}>
                No social accounts are connected in this session yet. Connecting accounts is optional—you can always download MP4 or ZIP files directly.
              </p>
              <Link href="/integrations" onClick={onClose} className="btn btn-sm" style={{ background: '#7c3aed', color: '#fff' }}>
                Connect Accounts
              </Link>
            </div>
          ) : (
            <form onSubmit={handlePublish} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {/* Platform Checkboxes */}
              <div>
                <label>Select Destinations</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                  {[
                    { id: 'youtube', label: 'YouTube' },
                    { id: 'instagram', label: 'Instagram' },
                    { id: 'facebook', label: 'Facebook' },
                  ].map((plat) => {
                    const acc = connectedByProvider[plat.id];
                    const checked = selectedPlatforms.includes(plat.id);
                    return (
                      <button
                        key={plat.id}
                        type="button"
                        disabled={!acc}
                        onClick={() => togglePlatform(plat.id)}
                        style={{
                          padding: '10px',
                          borderRadius: '6px',
                          border: `1.5px solid ${checked ? '#7c3aed' : 'var(--border-color)'}`,
                          background: checked ? 'rgba(124, 58, 237, 0.08)' : 'var(--bg-primary)',
                          opacity: acc ? 1 : 0.5,
                          textAlign: 'left',
                          cursor: acc ? 'pointer' : 'not-allowed',
                        }}
                      >
                        <div style={{ fontWeight: 700, fontSize: '13px' }}>
                          [{checked ? '✓' : ' '}] {plat.label}
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {acc ? acc.channel_title : 'Not connected'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedPlatforms.includes('facebook') && connectedByProvider.facebook?.pages?.length > 0 && (
                <div>
                  <label>Facebook Destination Page</label>
                  <select value={fbPageId} onChange={(e) => setFbPageId(e.target.value)} style={{ width: '100%' }}>
                    {connectedByProvider.facebook.pages.map((p) => (
                      <option key={p.page_id} value={p.page_id}>{p.page_name}</option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label>Title</label>
                <input type="text" maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} style={{ width: '100%' }} required />
              </div>

              <div>
                <label>Description / Caption</label>
                <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} style={{ width: '100%' }} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label>Hashtags</label>
                  <input type="text" value={hashtags} onChange={(e) => setHashtags(e.target.value)} style={{ width: '100%' }} />
                </div>
                <div>
                  <label>YouTube Privacy</label>
                  <select value={privacy} onChange={(e) => setPrivacy(e.target.value)} style={{ width: '100%' }}>
                    <option value="public">Public</option>
                    <option value="unlisted">Unlisted</option>
                    <option value="private">Private</option>
                  </select>
                </div>
              </div>

              {selectedPlatforms.includes('youtube') && (
                <div>
                  <label>YouTube Format</label>
                  <select value={uploadType} onChange={(e) => setUploadType(e.target.value)} style={{ width: '100%' }}>
                    <option value="shorts">YouTube Shorts (#Shorts)</option>
                    <option value="video">Standard YouTube Video</option>
                  </select>
                </div>
              )}

              {error && (
                <div style={{ color: '#ef4444', fontSize: '12.5px', fontWeight: 600 }}>{error}</div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button type="button" onClick={onClose} className="btn btn-secondary btn-sm">Close</button>
                <button type="submit" disabled={publishing || selectedPlatforms.length === 0} className="btn btn-sm" style={{ background: '#7c3aed', color: '#fff', fontWeight: 700 }}>
                  {publishing ? <RefreshCw size={14} className="spin" /> : <Upload size={14} />}
                  <span>{publishing ? 'Publishing...' : 'Publish Selected'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Per-platform independent status results */}
          {jobs.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1.5px solid var(--border-color)', paddingTop: '12px' }}>
              <div style={{ fontSize: '12.5px', fontWeight: 700 }}>Publishing Status</div>
              {jobs.map((j) => (
                <div
                  key={j.id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '6px',
                    border: '1.5px solid var(--border-color)',
                    background: 'var(--pill-bg)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    fontSize: '12.5px',
                  }}
                >
                  <div>
                    <strong style={{ textTransform: 'capitalize' }}>{j.platform}</strong>
                    <div style={{ color: j.status === 'FAILED' ? '#ef4444' : 'var(--text-secondary)', fontSize: '12px' }}>
                      {j.status === 'PUBLISHED'
                        ? 'Published successfully'
                        : j.status === 'FAILED'
                        ? j.error_message || 'Publishing failed'
                        : j.status}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {j.status === 'PUBLISHED' && j.platform_url && (
                      <a href={j.platform_url} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
                        <CheckCircle2 size={13} color="#22c55e" /> View <ExternalLink size={12} />
                      </a>
                    )}
                    {j.status === 'FAILED' && (
                      <button type="button" onClick={() => handleRetry(j.id)} className="btn btn-secondary btn-sm">
                        <AlertTriangle size={13} color="#ef4444" /> Retry
                      </button>
                    )}
                    {(j.status === 'QUEUED' || j.status === 'UPLOADING') && <RefreshCw size={15} className="spin" color="#7c3aed" />}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
