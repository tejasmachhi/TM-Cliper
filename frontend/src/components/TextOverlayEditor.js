'use client';

import { Type } from 'lucide-react';

export default function TextOverlayEditor({ textOverlay, onChange }) {
  const ov = {
    enabled: false,
    text: '',
    font_size: 36,
    font_family: 'sans',
    font_weight: 'bold',
    color: '#ffffff',
    position: 'top',
    opacity: 1.0,
    background: true,
    background_color: '#000000',
    outline: true,
    shadow: false,
    x_pct: 50,
    y_pct: 15,
    ...textOverlay,
  };

  const update = (patch) => onChange({ ...ov, ...patch });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '14px' }}>
          <Type size={16} color="#7c3aed" />
          <span>Text Overlay</span>
        </div>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', margin: 0, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={ov.enabled}
            onChange={(e) => update({ enabled: e.target.checked })}
            style={{ width: '16px', height: '16px', padding: 0 }}
          />
          <span style={{ fontSize: '13px', fontWeight: 600 }}>{ov.enabled ? 'Enabled' : 'Disabled'}</span>
        </label>
      </div>

      <div>
        <label>Overlay Text</label>
        <input
          type="text"
          placeholder="Add a hook or title on video..."
          value={ov.text}
          onChange={(e) => update({ text: e.target.value, enabled: Boolean(e.target.value.trim()) || ov.enabled })}
          style={{ width: '100%' }}
        />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
        <div>
          <label>Font Family</label>
          <select value={ov.font_family} onChange={(e) => update({ font_family: e.target.value })} style={{ width: '100%' }}>
            <option value="sans">Plus Jakarta / Sans</option>
            <option value="serif">Serif (Georgia)</option>
            <option value="mono">Monospace</option>
          </select>
        </div>

        <div>
          <label>Weight</label>
          <select value={ov.font_weight} onChange={(e) => update({ font_weight: e.target.value })} style={{ width: '100%' }}>
            <option value="bold">Bold</option>
            <option value="normal">Regular</option>
          </select>
        </div>

        <div>
          <label>Position</label>
          <select value={ov.position} onChange={(e) => update({ position: e.target.value })} style={{ width: '100%' }}>
            <option value="top">Top</option>
            <option value="center">Center</option>
            <option value="bottom">Bottom</option>
            <option value="custom">Custom X/Y</option>
          </select>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
        <div>
          <label>Size ({ov.font_size}px)</label>
          <input
            type="range"
            min={16}
            max={84}
            value={ov.font_size}
            onChange={(e) => update({ font_size: Number(e.target.value) })}
            style={{ width: '100%', padding: 0 }}
          />
        </div>
        <div>
          <label>Opacity ({Math.round(ov.opacity * 100)}%)</label>
          <input
            type="range"
            min={10}
            max={100}
            value={Math.round(ov.opacity * 100)}
            onChange={(e) => update({ opacity: Number(e.target.value) / 100 })}
            style={{ width: '100%', padding: 0 }}
          />
        </div>
        <div>
          <label>Text Color</label>
          <input
            type="color"
            value={ov.color}
            onChange={(e) => update({ color: e.target.value })}
            style={{ width: '100%', height: '36px', padding: '2px' }}
          />
        </div>
      </div>

      {ov.position === 'custom' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <div>
            <label>X ({ov.x_pct}%)</label>
            <input type="range" min={0} max={100} value={ov.x_pct} onChange={(e) => update({ x_pct: Number(e.target.value) })} style={{ width: '100%', padding: 0 }} />
          </div>
          <div>
            <label>Y ({ov.y_pct}%)</label>
            <input type="range" min={0} max={100} value={ov.y_pct} onChange={(e) => update({ y_pct: Number(e.target.value) })} style={{ width: '100%', padding: 0 }} />
          </div>
        </div>
      )}

      <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', margin: 0, cursor: 'pointer' }}>
          <input type="checkbox" checked={ov.background} onChange={(e) => update({ background: e.target.checked })} style={{ width: '15px', height: '15px', padding: 0 }} />
          <span>Background Box</span>
        </label>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', margin: 0, cursor: 'pointer' }}>
          <input type="checkbox" checked={ov.outline} onChange={(e) => update({ outline: e.target.checked })} style={{ width: '15px', height: '15px', padding: 0 }} />
          <span>Outline</span>
        </label>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', margin: 0, cursor: 'pointer' }}>
          <input type="checkbox" checked={ov.shadow} onChange={(e) => update({ shadow: e.target.checked })} style={{ width: '15px', height: '15px', padding: 0 }} />
          <span>Drop Shadow</span>
        </label>
      </div>
    </div>
  );
}
