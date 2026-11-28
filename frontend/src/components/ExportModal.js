'use client';

import { useState } from 'react';
import { X, Stamp, RefreshCw } from 'lucide-react';
import WatermarkEditor from '@/components/WatermarkEditor';
import { api } from '@/utils/api';
import { useToast } from '@/context/ToastContext';

export default function ExportModal({ selectedClips, onClose, onUpdated }) {
  const { toast } = useToast();
  const [aspectRatio, setAspectRatio] = useState(selectedClips?.[0]?.aspect_ratio || '9:16');
  const [resolution, setResolution] = useState(selectedClips?.[0]?.resolution || '1080p');
  const [cropMode, setCropMode] = useState('crop');
  const [watermark, setWatermark] = useState({ enabled: true, type: 'text', text: '', position: 'bottom-right', opacity: 0.65, size: 24, margin: 24, color: '#ffffff' });
  const [applying, setApplying] = useState(false);

  if (!selectedClips || selectedClips.length === 0) return null;

  const handleApplyBatch = async () => {
    setApplying(true);
    try {
      const res = await api.customizeClips({
        clip_ids: selectedClips.map((c) => c.id),
        aspect_ratio: aspectRatio,
        resolution,
        crop_mode: cropMode,
        watermark,
      });
      toast.success(`Updated ${res.updated_count || selectedClips.length} clip(s).`);
      onUpdated && onUpdated(res.clips || []);
      onClose();
    } catch (err) {
      toast.error(err.message || 'Batch customization failed.');
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '600px' }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Stamp size={18} color="#7c3aed" />
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800 }}>
              Customize {selectedClips.length} Selected Clip(s)
            </h3>
          </div>
          <button onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
            <div>
              <label>Aspect Ratio</label>
              <select value={aspectRatio} onChange={(e) => setAspectRatio(e.target.value)} style={{ width: '100%' }}>
                <option value="9:16">9:16 Vertical</option>
                <option value="16:9">16:9 Landscape</option>
                <option value="1:1">1:1 Square</option>
                <option value="4:5">4:5 Portrait</option>
              </select>
            </div>
            <div>
              <label>Resolution</label>
              <select value={resolution} onChange={(e) => setResolution(e.target.value)} style={{ width: '100%' }}>
                <option value="720p">720p HD</option>
                <option value="1080p">1080p Full HD</option>
                <option value="1440p">1440p QHD</option>
                <option value="2160p">2160p 4K</option>
              </select>
            </div>
            <div>
              <label>Framing</label>
              <select value={cropMode} onChange={(e) => setCropMode(e.target.value)} style={{ width: '100%' }}>
                <option value="crop">Center Crop</option>
                <option value="fit">Fit / Contain</option>
              </select>
            </div>
          </div>

          <WatermarkEditor watermark={watermark} onChange={setWatermark} />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button type="button" onClick={onClose} className="btn btn-secondary btn-sm">Cancel</button>
            <button type="button" onClick={handleApplyBatch} disabled={applying} className="btn btn-sm" style={{ background: '#7c3aed', color: '#fff', fontWeight: 700 }}>
              {applying ? <RefreshCw size={14} className="spin" /> : <Stamp size={14} />}
              <span>{applying ? 'Rendering...' : `Apply to ${selectedClips.length} Clip(s)`}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
