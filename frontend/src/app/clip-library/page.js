'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Trash2, FileArchive, Stamp, Check, PlusCircle, Filter, RefreshCw } from 'lucide-react';
import ClipCard from '@/components/ClipCard';
import VideoPlayerModal from '@/components/VideoPlayerModal';
import PublishModal from '@/components/PublishModal';
import ExportModal from '@/components/ExportModal';
import ConfirmModal from '@/components/ConfirmModal';
import { useToast } from '@/context/ToastContext';
import { api } from '@/utils/api';
import '@/styles/clips.scss';

export default function ClipLibraryPage() {
  const { toast } = useToast();
  const [clips, setClips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterCategory, setFilterCategory] = useState('ALL');
  const [selectedIds, setSelectedIds] = useState([]);
  const [activeClip, setActiveClip] = useState(null);
  const [publishingClip, setPublishingClip] = useState(null);
  const [showBatchCustomize, setShowBatchCustomize] = useState(false);
  const [confirmDeleteBatch, setConfirmDeleteBatch] = useState(false);
  const [exportingZip, setExportingZip] = useState(false);

  const loadClips = () => {
    setLoading(true);
    api
      .getClips()
      .then((res) => setClips(res?.clips || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadClips();
  }, []);

  const filteredClips = clips.filter((c) => {
    if (filterCategory !== 'ALL' && c.category !== filterCategory) return false;
    return true;
  });

  const allSelected = filteredClips.length > 0 && filteredClips.every((c) => selectedIds.includes(c.id));

  const toggleSelectAll = () => {
    if (allSelected) setSelectedIds([]);
    else setSelectedIds(filteredClips.map((c) => c.id));
  };

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBatchZip = async () => {
    const ids = selectedIds.length > 0 ? selectedIds : filteredClips.map((c) => c.id);
    if (ids.length === 0) return;
    setExportingZip(true);
    try {
      const res = await api.createExportZip({ clip_ids: ids });
      if (res?.export_id) {
        window.location.href = api.getExportDownloadUrl(res.export_id);
      }
    } catch (err) {
      toast.error(err.message || 'ZIP export failed.');
    } finally {
      setExportingZip(false);
    }
  };

  const handleBatchDelete = async () => {
    setConfirmDeleteBatch(false);
    try {
      await api.batchDeleteClips(selectedIds);
      setClips((prev) => prev.filter((c) => !selectedIds.includes(c.id)));
      setSelectedIds([]);
      toast.success('Selected clips deleted.');
    } catch (err) {
      toast.error(err.message || 'Batch delete failed.');
    }
  };

  const selectedClipObjects = clips.filter((c) => selectedIds.includes(c.id));

  return (
    <div style={{ maxWidth: '1120px', margin: '0 auto', width: '100%', display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 800 }}>Clip Library</h2>
          <p style={{ margin: '4px 0 0', fontSize: '13px', color: 'var(--text-secondary)' }}>
            Preview, rename, customize watermarks, export ZIP packages, or publish your generated clips.
          </p>
        </div>

        <Link href="/" className="btn btn-sm" style={{ background: '#7c3aed', color: '#fff', fontWeight: 700 }}>
          <PlusCircle size={14} /> New Video
        </Link>
      </div>

      {/* Filter & Batch Toolbar */}
      <div className="card">
        <div className="card-body" style={{ padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <Filter size={15} color="var(--text-muted)" />
            <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
              <option value="ALL">All Types</option>
              <option value="Full Conversion">Full Conversions</option>
              <option value="Manual">Manual Clips</option>
              <option value="General">AI Clips</option>
            </select>

            {filteredClips.length > 0 && (
              <button type="button" onClick={toggleSelectAll} className="btn btn-secondary btn-sm">
                <Check size={13} />
                <span>{allSelected ? 'Deselect All' : `Select All (${filteredClips.length})`}</span>
              </button>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {selectedIds.length > 0 && (
              <>
                <button type="button" onClick={() => setShowBatchCustomize(true)} className="btn btn-secondary btn-sm">
                  <Stamp size={13} /> Watermark ({selectedIds.length})
                </button>
                <button type="button" onClick={() => setConfirmDeleteBatch(true)} className="btn btn-danger btn-sm">
                  <Trash2 size={13} /> Delete ({selectedIds.length})
                </button>
              </>
            )}

            {filteredClips.length > 0 && (
              <button
                type="button"
                onClick={handleBatchZip}
                disabled={exportingZip}
                className="btn btn-sm"
                style={{ background: '#22c55e', color: '#fff', fontWeight: 700 }}
              >
                {exportingZip ? <RefreshCw size={13} className="spin" /> : <FileArchive size={13} />}
                <span>{selectedIds.length > 0 ? `Download ZIP (${selectedIds.length})` : 'Download All ZIP'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="card" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
          Loading clips...
        </div>
      ) : filteredClips.length === 0 ? (
        <div className="card" style={{ padding: '40px', textAlign: 'center' }}>
          <p style={{ fontWeight: 700, marginBottom: '8px' }}>No clips in your session yet</p>
          <p style={{ fontSize: '13px', marginBottom: '16px' }}>
            Paste a YouTube link or upload a video in the workspace to generate clips.
          </p>
          <Link href="/" className="btn btn-sm" style={{ background: '#7c3aed', color: '#fff', fontWeight: 700 }}>
            Go to Workspace
          </Link>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '16px' }}>
          {filteredClips.map((clip) => (
            <ClipCard
              key={clip.id}
              clip={clip}
              selectable
              selected={selectedIds.includes(clip.id)}
              onToggleSelect={toggleSelectOne}
              onPreview={setActiveClip}
              onPublish={setPublishingClip}
              onDelete={async (id) => {
                await api.deleteClip(id);
                setClips((prev) => prev.filter((c) => c.id !== id));
                setSelectedIds((prev) => prev.filter((x) => x !== id));
                toast.success('Clip deleted.');
              }}
              onRenamed={(updated) => setClips((prev) => prev.map((c) => (c.id === updated.id ? updated : c)))}
            />
          ))}
        </div>
      )}

      {activeClip && (
        <VideoPlayerModal
          clip={activeClip}
          onClose={() => setActiveClip(null)}
          onDelete={async (id) => {
            await api.deleteClip(id);
            setClips((prev) => prev.filter((c) => c.id !== id));
            setSelectedIds((prev) => prev.filter((x) => x !== id));
          }}
        />
      )}

      {publishingClip && <PublishModal clip={publishingClip} onClose={() => setPublishingClip(null)} />}

      {showBatchCustomize && (
        <ExportModal
          selectedClips={selectedClipObjects}
          onClose={() => setShowBatchCustomize(false)}
          onUpdated={() => loadClips()}
        />
      )}

      <ConfirmModal
        isOpen={confirmDeleteBatch}
        onClose={() => setConfirmDeleteBatch(false)}
        onConfirm={handleBatchDelete}
        title={`Delete ${selectedIds.length} Clip(s)?`}
        description="Selected clips will be permanently removed from your session."
        confirmText="Delete Selected"
        variant="danger"
      />
    </div>
  );
}
