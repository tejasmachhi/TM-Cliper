'use client';

import { useState, useRef } from 'react';
import { Stamp, UploadCloud, RefreshCw } from 'lucide-react';
import { api } from '@/utils/api';

const POSITIONS = [
  { id: 'top-left', label: 'Top Left' },
  { id: 'top-right', label: 'Top Right' },
  { id: 'bottom-left', label: 'Bottom Left' },
  { id: 'bottom-right', label: 'Bottom Right' },
  { id: 'center', label: 'Center' },
  { id: 'custom', label: 'Custom X/Y' },
];

export default function WatermarkEditor({ watermark, onChange }) {
  const fileRef = useRef(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoError, setLogoError] = useState('');

  const wm = {
    enabled: false,
    type: 'text',
    text: '',
    color: '#ffffff',
    size: 24,
    opacity: 0.65,
    margin: 24,
    position: 'bottom-right',
    x_pct: 85,
    y_pct: 85,
    logo_id: '',
    logo_scale_pct: 16,
    logo_preview_url: '',
    ...watermark,
  };

  const update = (patch) => onChange({ ...wm, ...patch });

  const handleLogoUpload = async (file) => {
    if (!file) return;
    setUploadingLogo(true);
    setLogoError('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.uploadWatermarkLogo(fd);
      update({
        enabled: true,
        type: 'image',
        logo_id: res.logo_id,
        logo_preview_url: api.getMediaUrl(res.preview_url),
        logo_filename: res.filename,
      });
    } catch (err) {
      setLogoError(err.message || 'Failed to upload watermark logo.');
    } finally {
      setUploadingLogo(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '14px' }}>
          <Stamp size={16} color="#7c3aed" />
          <span>Custom Watermark</span>
        </div>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', margin: 0, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={wm.enabled}
            onChange={(e) => update({ enabled: e.target.checked })}
            style={{ width: '16px', height: '16px', padding: 0 }}
          />
          <span style={{ fontSize: '13px', fontWeight: 600 }}>{wm.enabled ? 'Enabled' : 'Disabled'}</span>
        </label>
      </div>

      {/* Type selector */}
      <div style={{ display: 'flex', gap: '8px' }}>
        <button
          type="button"
          onClick={() => update({ type: 'text' })}
          className={`btn btn-sm ${wm.type === 'text' ? 'btn-primary' : 'btn-secondary'}`}
          style={wm.type === 'text' ? { background: '#7c3aed', color: '#fff' } : {}}
        >
          Text Watermark
        </button>
        <button
          type="button"
          onClick={() => update({ type: 'image' })}
          className={`btn btn-sm ${wm.type === 'image' ? 'btn-primary' : 'btn-secondary'}`}
          style={wm.type === 'image' ? { background: '#7c3aed', color: '#fff' } : {}}
        >
          Logo / Image Watermark
        </button>
      </div>

      {wm.type === 'text' ? (
        <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '10px' }}>
          <div>
            <label>Watermark Text</label>
            <input
              type="text"
              placeholder="@yourhandle"
              value={wm.text}
              onChange={(e) => update({ text: e.target.value, enabled: Boolean(e.target.value.trim()) || wm.enabled })}
              style={{ width: '100%' }}
            />
          </div>
          <div>
            <label>Color</label>
            <input
              type="color"
              value={wm.color}
              onChange={(e) => update({ color: e.target.value })}
              style={{ width: '100%', height: '38px', padding: '2px' }}
            />
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <input
            ref={fileRef}
            type="file"
            accept=".png,.jpg,.jpeg,.webp,image/*"
            style={{ display: 'none' }}
            onChange={(e) => handleLogoUpload(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="btn btn-secondary btn-sm"
            disabled={uploadingLogo}
          >
            {uploadingLogo ? <RefreshCw size={14} className="spin" /> : <UploadCloud size={14} />}
            <span>{wm.logo_filename ? `Uploaded: ${wm.logo_filename} (Replace)` : 'Upload PNG / JPG / WEBP Logo'}</span>
          </button>
          {logoError && <div style={{ color: '#ef4444', fontSize: '12px' }}>{logoError}</div>}
        </div>
      )}

      {/* Sliders: Size, Opacity (5-100%), Margin */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
        <div>
          <label>{wm.type === 'image' ? `Logo Size (${wm.logo_scale_pct}%)` : `Font Size (${wm.size}px)`}</label>
          {wm.type === 'image' ? (
            <input
              type="range"
              min={6}
              max={40}
              value={wm.logo_scale_pct}
              onChange={(e) => update({ logo_scale_pct: Number(e.target.value) })}
              style={{ width: '100%', padding: 0 }}
            />
          ) : (
            <input
              type="range"
              min={12}
              max={72}
              value={wm.size}
              onChange={(e) => update({ size: Number(e.target.value) })}
              style={{ width: '100%', padding: 0 }}
            />
          )}
        </div>

        <div>
          <label>Opacity ({Math.round(wm.opacity * 100)}%)</label>
          <input
            type="range"
            min={5}
            max={100}
            value={Math.round(wm.opacity * 100)}
            onChange={(e) => update({ opacity: Number(e.target.value) / 100 })}
            style={{ width: '100%', padding: 0 }}
          />
        </div>

        <div>
          <label>Margin ({wm.margin}px)</label>
          <input
            type="range"
            min={4}
            max={80}
            value={wm.margin}
            onChange={(e) => update({ margin: Number(e.target.value) })}
            style={{ width: '100%', padding: 0 }}
          />
        </div>
      </div>

      {/* Position Presets */}
      <div>
        <label>Position</label>
        <div className="position-presets-grid">
          {POSITIONS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => update({ position: p.id })}
              className={`pos-btn ${wm.position === p.id ? 'active' : ''}`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {wm.position === 'custom' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <div>
            <label>Horizontal X ({wm.x_pct}%)</label>
            <input
              type="range"
              min={0}
              max={100}
              value={wm.x_pct}
              onChange={(e) => update({ x_pct: Number(e.target.value) })}
              style={{ width: '100%', padding: 0 }}
            />
          </div>
          <div>
            <label>Vertical Y ({wm.y_pct}%)</label>
            <input
              type="range"
              min={0}
              max={100}
              value={wm.y_pct}
              onChange={(e) => update({ y_pct: Number(e.target.value) })}
              style={{ width: '100%', padding: 0 }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
