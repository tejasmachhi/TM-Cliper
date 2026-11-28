'use client';

import { Sparkles, Scissors, Maximize2 } from 'lucide-react';

const MODES = [
  {
    id: 'ai_auto',
    title: 'AI Automatic Clipping',
    description: 'Analyze audio energy, scene changes, and captions to find the strongest moments automatically.',
    icon: Sparkles,
    badge: 'Recommended',
  },
  {
    id: 'manual',
    title: 'Manual Clipping',
    description: 'Use the interactive timeline editor to pick exact start and end timestamps for custom clips.',
    icon: Scissors,
    badge: 'Precision',
  },
  {
    id: 'full_convert',
    title: 'Full Video Conversion',
    description: 'Convert the entire video into 9:16, 1:1, 4:5, or 16:9 while preserving full duration and audio sync.',
    icon: Maximize2,
    badge: 'Full Length',
  },
];

export default function CreationModeSelector({ mode, onChange }) {
  return (
    <div className="card">
      <div className="card-header">
        <div className="card-title">
          <span>Choose Creation Mode</span>
        </div>
      </div>
      <div className="card-body">
        <div className="mode-grid">
          {MODES.map((m) => {
            const Icon = m.icon;
            const selected = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onChange(m.id)}
                className={`mode-card ${selected ? 'selected' : ''}`}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Icon size={17} color={selected ? '#7c3aed' : 'var(--text-secondary)'} />
                    <strong style={{ fontSize: '14px', color: 'var(--text-primary)' }}>{m.title}</strong>
                  </div>
                  <span className={`badge ${selected ? 'purple' : 'amber'}`} style={{ fontSize: '10px', padding: '2px 6px' }}>
                    {m.badge}
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                  {m.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
