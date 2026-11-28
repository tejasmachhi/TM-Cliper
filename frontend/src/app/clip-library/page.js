'use client';

import { useState, useEffect } from 'react';
import { Film, Play, Download, Trash2, Filter, Sparkles, CheckSquare, Square, Clock, Copy, Share2, Check } from 'lucide-react';
import VideoPlayerModal from '@/components/VideoPlayerModal';
import UploadToYouTubeModal from '@/components/UploadToYouTubeModal';
import ConfirmModal from '@/components/ConfirmModal';
import YouTubeLogo from '@/components/YouTubeLogo';
import { useToast } from '@/context/ToastContext';
import Link from 'next/link';
import { api } from '@/utils/api';
import '@/styles/clips.scss';

export default function ClipLibraryPage() {
  const { toast } = useToast();
  const [clips, setClips] = useState([]);
  const [activeClip, setActiveClip] = useState(null);
  const [filterCategory, setFilterCategory] = useState('ALL');
  const [filterMinScore, setFilterMinScore] = useState(0);
  const [selectedIds, setSelectedIds] = useState([]);
  const [isDeleting, setIsDeleting] = useState(false);
  const [uploadingClip, setUploadingClip] = useState(null);
  const [confirmModalConfig, setConfirmModalConfig] = useState({
    isOpen: false,
    title: '',
    description: '',
    confirmText: 'Confirm',
    variant: 'primary',
    action: () => {}
  });

  const fetchClips = () => {
    api.getClips().then(res => {
      if (res && res.clips) setClips(res.clips);
    }).catch(() => {});
  };

  useEffect(() => {
    fetchClips();
  }, []);

  const filteredClips = clips.filter(c => {
    if (filterCategory !== 'ALL' && c.category !== filterCategory) return false;
    if (c.score < filterMinScore && (c.engagement_score || 0) < filterMinScore) return false;
    return true;
  });

  const allFilteredSelected = filteredClips.length > 0 && filteredClips.every(c => selectedIds.includes(c.id));

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredClips.map(c => c.id));
    }
  };

  const toggleSelectOne = (id, e) => {
    e.stopPropagation();
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleBatchDelete = () => {
    if (selectedIds.length === 0) return;
    setConfirmModalConfig({
      isOpen: true,
      title: `Delete ${selectedIds.length} Clip(s)?`,
      description: `Are you sure you want to delete ${selectedIds.length} selected clip(s)? This will permanently free up disk storage.`,
      confirmText: 'Yes, Delete',
      variant: 'danger',
      action: async () => {
        setIsDeleting(true);
        try {
          await api.batchDeleteClips(selectedIds);
          toast.success(`Deleted ${selectedIds.length} clip(s).`);
          setClips(prev => prev.filter(c => !selectedIds.includes(c.id)));
          setSelectedIds([]);
        } catch (err) {
          toast.error('Batch delete failed: ' + err.message);
        } finally {
          setIsDeleting(false);
          setConfirmModalConfig(prev => ({ ...prev, isOpen: false }));
        }
      }
    });
  };

  const handleCleanupOld = () => {
    setConfirmModalConfig({
      isOpen: true,
      title: 'Auto-Clean Old Storage?',
      description: 'Delete rendered clips and temp video files older than 3 days to free up hard drive space?',
      confirmText: 'Clean Storage',
      variant: 'warning',
      action: async () => {
        setIsDeleting(true);
        try {
          const res = await api.cleanupOldClips(3);
          toast.success(`Cleaned up ${res.deleted_count || 0} clip(s) older than 3 days.`);
          fetchClips();
          setSelectedIds([]);
        } catch (err) {
          toast.error('Auto-clean failed: ' + err.message);
        } finally {
          setIsDeleting(false);
          setConfirmModalConfig(prev => ({ ...prev, isOpen: false }));
        }
      }
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: '18px', fontWeight: 700 }}>AI Clip Library</h2>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
            Extracted highlights rendered in 9:16 vertical Shorts and 16:9 formats with visual image previews.
          </p>
        </div>

        <Link href="/create" className="btn btn-primary btn-sm">
          <Sparkles size={14} /> + Create New Clips
        </Link>
      </div>

      {/* Filter Bar */}
      <div className="clips-filter-bar">
        <div className="filter-group">
          <Filter size={15} color="var(--text-muted)" />
          <select 
            value={filterCategory} 
            onChange={(e) => setFilterCategory(e.target.value)}
          >
            <option value="ALL">All Categories</option>
            <option value="Gaming">Gaming</option>
            <option value="Podcast">Podcast</option>
            <option value="Interview">Interview</option>
            <option value="Educational">Educational</option>
            <option value="Business">Business</option>
            <option value="Technology">Technology</option>
            <option value="Entertainment">Entertainment</option>
            <option value="General">General</option>
          </select>

          <select 
            value={filterMinScore} 
            onChange={(e) => setFilterMinScore(Number(e.target.value))}
          >
            <option value="0">All AI Scores</option>
            <option value="85">Score ≥ 85% (High Engagement)</option>
            <option value="92">Score ≥ 92% (Top Viral Picks)</option>
          </select>
        </div>

        <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
          Showing <strong>{filteredClips.length}</strong> of {clips.length} clips
        </div>
      </div>

      {/* Batch Actions & Auto-Clean Bar */}
      {filteredClips.length > 0 && (
        <div className="batch-actions-bar">
          <div className="batch-info">
            <button 
              type="button" 
              className="select-all-btn" 
              onClick={toggleSelectAll}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '10px',
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                padding: '4px 6px',
                borderRadius: '6px',
                color: 'var(--text-primary)',
                fontWeight: 600,
                fontSize: '13.5px'
              }}
            >
              <div 
                style={{
                  width: '20px',
                  height: '20px',
                  borderRadius: '6px',
                  border: allFilteredSelected ? '1.5px solid #a78bfa' : '1.5px solid var(--border-color)',
                  background: allFilteredSelected ? 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)' : 'var(--bg-input)',
                  boxShadow: allFilteredSelected ? '0 0 10px rgba(124, 58, 237, 0.45)' : 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'all 0.18s ease',
                  flexShrink: 0
                }}
              >
                {allFilteredSelected && <Check size={13} strokeWidth={3.5} color="#ffffff" />}
              </div>
              <span>Select All ({filteredClips.length})</span>
            </button>

            {selectedIds.length > 0 && (
              <span className="selected-count-tag">
                {selectedIds.length} Selected
              </span>
            )}
          </div>

          <div className="batch-buttons">
            {selectedIds.length > 0 && (
              <button 
                className="btn btn-danger btn-sm" 
                onClick={handleBatchDelete}
                disabled={isDeleting}
                style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <Trash2 size={14} />
                <span>Delete Selected ({selectedIds.length})</span>
              </button>
            )}

            <button 
              className="btn btn-secondary btn-sm"
              onClick={handleCleanupOld}
              disabled={isDeleting}
              title="Automatically remove clips older than 3 days to save disk space"
              style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <Clock size={14} />
              <span>Auto-Clean (&gt;3 Days)</span>
            </button>
          </div>
        </div>
      )}

      {/* Clips Grid */}
      {filteredClips.length === 0 ? (
        <div className="card" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
          <p style={{ fontSize: '15px', color: 'var(--text-primary)', marginBottom: '6px' }}>No clips found</p>
          <p style={{ fontSize: '13px', marginBottom: '16px' }}>Generate clips from any authorized YouTube video link or upload a file.</p>
          <Link href="/create" className="btn btn-primary btn-sm">
            <Sparkles size={14} /> Create Clips Now
          </Link>
        </div>
      ) : (
        <div className="clips-grid">
          {filteredClips.map(clip => {
            const streamUrl = api.getMediaUrl(clip.video_url || `/api/clips/${clip.id}/stream`);
            const thumbUrl = api.getMediaUrl(clip.thumbnail_url || `/api/clips/${clip.id}/thumbnail`);

            const isSelected = selectedIds.includes(clip.id);

            return (
              <div 
                key={clip.id} 
                className={`clip-card ${isSelected ? 'selected' : ''}`}
                style={isSelected ? { 
                  borderColor: '#7c3aed', 
                  boxShadow: '0 0 0 1.5px #7c3aed, 0 8px 24px rgba(124, 58, 237, 0.25)',
                  background: 'rgba(124, 58, 237, 0.03)',
                  transform: 'translateY(-2px)'
                } : {}}
              >
                <div 
                  className="clip-thumbnail-wrapper"
                  onClick={() => setActiveClip(clip)}
                  style={{ cursor: 'pointer' }}
                >
                  {/* Custom Checkbox Overlay */}
                  <div 
                    className="clip-select-overlay" 
                    onClick={(e) => toggleSelectOne(clip.id, e)}
                    style={{
                      position: 'absolute',
                      top: '10px',
                      left: '10px',
                      zIndex: 8,
                      cursor: 'pointer'
                    }}
                  >
                    <div 
                      className={`custom-ui-checkbox ${isSelected ? 'checked' : ''}`}
                      title={isSelected ? "Deselect clip" : "Select clip"}
                      style={{
                        width: '22px',
                        height: '22px',
                        borderRadius: '6px',
                        border: isSelected ? '1.5px solid #a78bfa' : '1.5px solid rgba(255, 255, 255, 0.45)',
                        background: isSelected 
                          ? 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)' 
                          : 'rgba(15, 23, 42, 0.65)',
                        backdropFilter: 'blur(4px)',
                        boxShadow: isSelected 
                          ? '0 0 12px rgba(124, 58, 237, 0.6)' 
                          : '0 2px 6px rgba(0, 0, 0, 0.4)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'all 0.18s cubic-bezier(0.16, 1, 0.3, 1)',
                        transform: isSelected ? 'scale(1.05)' : 'scale(1)'
                      }}
                    >
                      {isSelected && <Check size={14} strokeWidth={3.5} color="#ffffff" />}
                    </div>
                  </div>

                  {/* Real Image Preview */}
                  <img 
                    src={thumbUrl} 
                    alt={clip.title}
                    className="clip-thumb"
                    loading="lazy"
                    onError={(e) => {
                      if (!e.currentTarget.dataset.retried) {
                        e.currentTarget.dataset.retried = 'true';
                        e.currentTarget.src = `/api/clips/${clip.id}/thumbnail`;
                        return;
                      }
                      e.currentTarget.style.display = 'none';
                      const fallback = e.currentTarget.nextElementSibling;
                      if (fallback) fallback.style.display = 'flex';
                    }}
                  />
                  <div className="thumb-placeholder" style={{ display: 'none' }}>
                    <Film size={32} />
                    <span style={{ fontSize: '11px', marginTop: '4px' }}>Click to preview</span>
                  </div>

                  <div className="clip-score-badge">
                    AI {clip.score || clip.engagement_score}%
                  </div>
                  <div className="clip-duration-badge">
                    {clip.duration}s
                  </div>
                  <div className="play-overlay">
                    <div className="play-btn">
                      <Play size={20} fill="#000" color="#000" />
                    </div>
                  </div>
                </div>

                <div className="clip-details">
                  <div className="clip-title" title={clip.title}>{clip.title}</div>
                  <div className="clip-meta">
                    <span className="badge cyan">{clip.category || 'Highlights'}</span>
                    <span>{clip.aspect_ratio || '9:16 Shorts'}</span>
                  </div>

                  <div className="clip-actions">
                    <button 
                      className="btn btn-secondary btn-sm"
                      onClick={() => setActiveClip(clip)}
                      style={{ flex: 1 }}
                    >
                      <Play size={13} /> Preview
                    </button>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => setUploadingClip(clip)}
                      title="Upload directly to YouTube Shorts"
                      style={{ padding: '6px 10px', background: 'rgba(255,0,0,0.08)', color: '#FF0000', borderColor: 'rgba(255,0,0,0.2)' }}
                    >
                      <YouTubeLogo size={14} />
                    </button>
                    <a 
                      href={streamUrl}
                      download={`${clip.title}.mp4`}
                      className="btn btn-primary btn-sm"
                      style={{ flex: 1 }}
                    >
                      <Download size={13} /> MP4
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activeClip && (
        <VideoPlayerModal 
          clip={activeClip} 
          onClose={() => setActiveClip(null)} 
          onDelete={async (id) => {
            try {
              await api.deleteClip(id);
              setClips(prev => prev.filter(c => c.id !== id));
              setSelectedIds(prev => prev.filter(i => i !== id));
            } catch (err) {
              toast.error('Failed to delete clip: ' + err.message);
            }
          }}
        />
      )}

      {uploadingClip && (
        <UploadToYouTubeModal
          clip={uploadingClip}
          onClose={() => setUploadingClip(null)}
          onSuccess={(res) => {
            toast.success(`Published "${uploadingClip.title}" to YouTube Shorts!`, 'Published', res.youtube_url);
          }}
        />
      )}

      {/* Confirmation Modal */}
      <ConfirmModal
        isOpen={confirmModalConfig.isOpen}
        onClose={() => setConfirmModalConfig(prev => ({ ...prev, isOpen: false }))}
        onConfirm={confirmModalConfig.action}
        title={confirmModalConfig.title}
        description={confirmModalConfig.description}
        confirmText={confirmModalConfig.confirmText}
        variant={confirmModalConfig.variant}
        loading={isDeleting}
      />
    </div>
  );
}
