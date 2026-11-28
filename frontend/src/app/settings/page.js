'use client';

import { useState, useEffect } from 'react';
import { Save, Sliders, RefreshCw } from 'lucide-react';
import WatermarkEditor from '@/components/WatermarkEditor';
import { api } from '@/utils/api';
import { useToast } from '@/context/ToastContext';

export default function SettingsPage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState({
    default_clips: 5,
    default_aspect_ratio: '9:16',
    default_resolution: '1080p',
    default_crop_mode: 'crop',
    default_watermark: {
      enabled: false,
      type: 'text',
      text: '',
      color: '#ffffff',
      size: 24,
      opacity: 0.65,
      margin: 24,
      position: 'bottom-right',
    },
  });

  useEffect(() => {
    api
      .getSettings()
      .then((res) => {
        if (res?.settings) setSettings((prev) => ({ ...prev, ...res.settings }));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateSettings(settings);
      toast.success('Workspace defaults saved to your session.');
    } catch (err) {
      toast.error(err.message || 'Could not save settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="card" style={{ maxWidth: '820px', margin: '0 auto', padding: '36px', textAlign: 'center' }}>
        <RefreshCw size={20} className="spin" />
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} style={{ maxWidth: '820px', margin: '0 auto', width: '100%', display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 800 }}>Studio Settings</h2>
          <p style={{ margin: '4px 0 0', fontSize: '13px', color: 'var(--text-secondary)' }}>
            Configure default export format and optional watermark presets for this session.
          </p>
        </div>

        <button type="submit" disabled={saving} className="btn btn-sm" style={{ background: '#7c3aed', color: '#fff', fontWeight: 700 }}>
          <Save size={14} /> {saving ? 'Saving...' : 'Save Defaults'}
        </button>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <Sliders size={18} color="#7c3aed" />
            <span>Export Defaults</span>
          </div>
        </div>
        <div className="card-body" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px' }}>
          <div>
            <label>Default Clip Count</label>
            <select value={settings.default_clips} onChange={(e) => setSettings({ ...settings, default_clips: Number(e.target.value) })} style={{ width: '100%' }}>
              <option value={3}>3 Clips</option>
              <option value={5}>5 Clips</option>
              <option value={10}>10 Clips</option>
              <option value={15}>15 Clips</option>
            </select>
          </div>
          <div>
            <label>Default Aspect Ratio</label>
            <select value={settings.default_aspect_ratio} onChange={(e) => setSettings({ ...settings, default_aspect_ratio: e.target.value })} style={{ width: '100%' }}>
              <option value="9:16">9:16 Vertical</option>
              <option value="16:9">16:9 Widescreen</option>
              <option value="1:1">1:1 Square</option>
              <option value="4:5">4:5 Portrait</option>
            </select>
          </div>
          <div>
            <label>Default Resolution</label>
            <select value={settings.default_resolution} onChange={(e) => setSettings({ ...settings, default_resolution: e.target.value })} style={{ width: '100%' }}>
              <option value="720p">720p HD</option>
              <option value="1080p">1080p Full HD</option>
              <option value="1440p">1440p QHD</option>
              <option value="2160p">2160p 4K</option>
            </select>
          </div>
          <div>
            <label>Default Framing</label>
            <select value={settings.default_crop_mode} onChange={(e) => setSettings({ ...settings, default_crop_mode: e.target.value })} style={{ width: '100%' }}>
              <option value="crop">Center Crop</option>
              <option value="fit">Fit / Contain</option>
            </select>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-body">
          <WatermarkEditor
            watermark={settings.default_watermark}
            onChange={(wm) => setSettings({ ...settings, default_watermark: wm })}
          />
        </div>
      </div>
    </form>
  );
}
