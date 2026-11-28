'use client';

import { useState, useEffect } from 'react';
import { Captions, Plus, Trash2, Save, Info } from 'lucide-react';
import { api } from '@/utils/api';
import { formatTimestamp, parseTimestampInput } from '@/utils/format';

export default function SubtitleEditor({
  projectId,
  burnSubtitles,
  onToggleBurn,
  subtitleStyle,
  onChangeStyle,
}) {
  const [cues, setCues] = useState([]);
  const [sttAvailable, setSttAvailable] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  const st = {
    font_size: 22,
    color: '#ffffff',
    position: 'bottom',
    background: true,
    ...subtitleStyle,
  };

  useEffect(() => {
    if (!projectId) return;
    setLoading(true);
    api
      .getProjectSubtitles(projectId)
      .then((res) => {
        setSttAvailable(Boolean(res?.stt_available));
        setCues(res?.cues || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [projectId]);

  const addCue = () => {
    const lastEnd = cues.length > 0 ? cues[cues.length - 1].end : 0;
    setCues([...cues, { start: lastEnd, end: lastEnd + 4, text: '' }]);
  };

  const updateCue = (idx, patch) => {
    setCues(cues.map((c, i) => (i === idx ? { ...c, ...patch } : c)));
  };

  const removeCue = (idx) => {
    setCues(cues.filter((_, i) => i !== idx));
  };

  const handleSave = async () => {
    if (!projectId) return;
    setSaving(true);
    setSavedMsg('');
    try {
      await api.saveProjectSubtitles(
        projectId,
        cues.filter((c) => c.text.trim() && c.end > c.start)
      );
      setSavedMsg('Subtitles saved for export.');
    } catch {
      setSavedMsg('Failed to save subtitles.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '14px' }}>
          <Captions size={16} color="#7c3aed" />
          <span>Subtitles</span>
        </div>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', margin: 0, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={burnSubtitles}
            onChange={(e) => onToggleBurn(e.target.checked)}
            style={{ width: '16px', height: '16px', padding: 0 }}
          />
          <span style={{ fontSize: '13px', fontWeight: 600 }}>{burnSubtitles ? 'Burn Into Video' : 'Off'}</span>
        </label>
      </div>

      {!sttAvailable && cues.length === 0 && (
        <div
          style={{
            padding: '10px 12px',
            borderRadius: '6px',
            border: '1.5px solid #f59e0b',
            background: 'rgba(245, 158, 11, 0.08)',
            fontSize: '12px',
            color: 'var(--text-secondary)',
            display: 'flex',
            gap: '8px',
            alignItems: 'flex-start',
          }}
        >
          <Info size={15} color="#f59e0b" style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>
            Automatic local speech-to-text is not configured on this server. YouTube captions are imported automatically when available, or you can add and edit subtitle lines manually below.
          </span>
        </div>
      )}

      {/* Style Controls */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
        <div>
          <label>Font Size ({st.font_size}px)</label>
          <input
            type="range"
            min={14}
            max={42}
            value={st.font_size}
            onChange={(e) => onChangeStyle({ ...st, font_size: Number(e.target.value) })}
            style={{ width: '100%', padding: 0 }}
          />
        </div>
        <div>
          <label>Position</label>
          <select value={st.position} onChange={(e) => onChangeStyle({ ...st, position: e.target.value })} style={{ width: '100%' }}>
            <option value="bottom">Bottom</option>
            <option value="middle">Middle</option>
            <option value="top">Top</option>
          </select>
        </div>
        <div>
          <label>Text Color</label>
          <input
            type="color"
            value={st.color}
            onChange={(e) => onChangeStyle({ ...st, color: e.target.value })}
            style={{ width: '100%', height: '36px', padding: '2px' }}
          />
        </div>
      </div>

      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', margin: 0, cursor: 'pointer' }}>
        <input
          type="checkbox"
          checked={st.background}
          onChange={(e) => onChangeStyle({ ...st, background: e.target.checked })}
          style={{ width: '15px', height: '15px', padding: 0 }}
        />
        <span>Subtitle Background Box</span>
      </label>

      {/* Cue Editor */}
      {projectId ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text-secondary)' }}>
              {loading ? 'Loading captions...' : `${cues.length} Subtitle Cue(s)`}
            </span>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button type="button" onClick={addCue} className="btn btn-secondary btn-sm">
                <Plus size={13} /> Add Line
              </button>
              <button type="button" onClick={handleSave} disabled={saving} className="btn btn-primary btn-sm">
                <Save size={13} /> {saving ? 'Saving...' : 'Save Subtitles'}
              </button>
            </div>
          </div>

          {savedMsg && <div style={{ fontSize: '12px', color: '#22c55e', fontWeight: 600 }}>{savedMsg}</div>}

          <div style={{ maxHeight: '190px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {cues.map((c, idx) => (
              <div key={idx} style={{ display: 'grid', gridTemplateColumns: '74px 74px 1fr auto', gap: '6px', alignItems: 'center' }}>
                <input
                  type="text"
                  value={formatTimestamp(c.start)}
                  onChange={(e) => updateCue(idx, { start: parseTimestampInput(e.target.value) })}
                  style={{ fontFamily: 'Inter, sans-serif', fontSize: '12px' }}
                />
                <input
                  type="text"
                  value={formatTimestamp(c.end)}
                  onChange={(e) => updateCue(idx, { end: parseTimestampInput(e.target.value) })}
                  style={{ fontFamily: 'Inter, sans-serif', fontSize: '12px' }}
                />
                <input
                  type="text"
                  placeholder="Subtitle line..."
                  value={c.text}
                  onChange={(e) => updateCue(idx, { text: e.target.value })}
                  style={{ fontSize: '12.5px' }}
                />
                <button type="button" onClick={() => removeCue(idx)} className="btn btn-danger btn-sm" style={{ padding: '6px' }}>
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
          Subtitle cues can be edited once a project source is loaded or after generation in the Clip Library.
        </div>
      )}
    </div>
  );
}
