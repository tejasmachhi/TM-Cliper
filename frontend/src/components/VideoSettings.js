'use client';

import { Sliders } from 'lucide-react';

const ASPECT_RATIOS = [
  { id: '9:16', label: '9:16 Vertical', desc: 'Shorts, Reels, TikTok' },
  { id: '16:9', label: '16:9 Widescreen', desc: 'Standard YouTube' },
  { id: '1:1', label: '1:1 Square', desc: 'Social Feeds' },
  { id: '4:5', label: '4:5 Portrait', desc: 'Instagram / Facebook' },
];

const CLIP_COUNT_PRESETS = [3, 6, 10, 15];
const DURATION_PRESETS = [
  { label: '15–30s', value: 25, min: 15, max: 30 },
  { label: '30–60s', value: 45, min: 30, max: 60 },
  { label: '45–60s', value: 52, min: 45, max: 60 },
  { label: '60–90s', value: 75, min: 60, max: 90 },
];

export default function VideoSettings({ mode, settings, onChange }) {
  const update = (patch) => onChange({ ...settings, ...patch });

  return (
    <div className="card">
      <div className="card-header">
        <div className="card-title">
          <Sliders size={18} color="#7c3aed" />
          <span>Format &amp; Export Settings</span>
        </div>
      </div>

      <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
        {/* Aspect Ratio */}
        <div>
          <label>Aspect Ratio</label>
          <div className="aspect-grid">
            {ASPECT_RATIOS.map((ar) => {
              const selected = settings.aspect_ratio === ar.id;
              return (
                <button
                  key={ar.id}
                  type="button"
                  onClick={() => update({ aspect_ratio: ar.id })}
                  className={`aspect-option ${selected ? 'selected' : ''}`}
                >
                  <div style={{ fontWeight: 800, fontSize: '13.5px' }}>{ar.label}</div>
                  <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '2px' }}>{ar.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="settings-grid">
          {/* Resolution */}
          <div>
            <label>Resolution</label>
            <select
              value={settings.resolution}
              onChange={(e) => update({ resolution: e.target.value })}
              style={{ width: '100%' }}
            >
              <option value="720p">720p HD</option>
              <option value="1080p">1080p Full HD (Recommended)</option>
              <option value="1440p">1440p QHD</option>
              <option value="2160p">2160p 4K (when source supports)</option>
            </select>
          </div>

          {/* Crop / Fit Mode */}
          <div>
            <label>Framing Mode</label>
            <select
              value={settings.crop_mode}
              onChange={(e) => update({ crop_mode: e.target.value })}
              style={{ width: '100%' }}
            >
              <option value="crop">Center Crop (Fill frame)</option>
              <option value="fit">Fit / Contain (Preserve full frame)</option>
            </select>
          </div>

          {/* AI Automatic Clipping Specific Controls */}
          {mode === 'ai_auto' && (
            <>
              <div>
                <label>Number of Clips</label>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {CLIP_COUNT_PRESETS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => update({ num_clips: n, custom_clips: false })}
                      className={`btn btn-sm ${!settings.custom_clips && settings.num_clips === n ? 'btn-primary' : 'btn-secondary'}`}
                      style={
                        !settings.custom_clips && settings.num_clips === n
                          ? { background: '#7c3aed', borderColor: '#7c3aed', color: '#fff' }
                          : {}
                      }
                    >
                      {n}
                    </button>
                  ))}
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={settings.num_clips}
                    onChange={(e) => update({ num_clips: Math.max(1, Math.min(30, Number(e.target.value) || 1)), custom_clips: true })}
                    style={{ width: '72px', padding: '5px 8px' }}
                    title="Custom clip count"
                  />
                </div>
              </div>

              <div>
                <label>Clip Duration</label>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {DURATION_PRESETS.map((dp) => {
                    const active = !settings.custom_duration && settings.target_duration === dp.value;
                    return (
                      <button
                        key={dp.label}
                        type="button"
                        onClick={() =>
                          update({
                            target_duration: dp.value,
                            min_duration: dp.min,
                            max_duration: dp.max,
                            custom_duration: false,
                          })
                        }
                        className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                        style={active ? { background: '#7c3aed', borderColor: '#7c3aed', color: '#fff' } : {}}
                      >
                        {dp.label}
                      </button>
                    );
                  })}
                  <input
                    type="number"
                    min={5}
                    max={180}
                    value={settings.target_duration}
                    onChange={(e) =>
                      update({
                        target_duration: Math.max(5, Math.min(180, Number(e.target.value) || 30)),
                        min_duration: null,
                        max_duration: null,
                        custom_duration: true,
                      })
                    }
                    style={{ width: '74px', padding: '5px 8px' }}
                    title="Custom duration in seconds"
                  />
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
