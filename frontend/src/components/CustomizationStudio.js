'use client';

import { useState } from 'react';
import { Stamp, Type, Captions, Eye, RefreshCw } from 'lucide-react';
import WatermarkEditor from '@/components/WatermarkEditor';
import TextOverlayEditor from '@/components/TextOverlayEditor';
import SubtitleEditor from '@/components/SubtitleEditor';
import { api } from '@/utils/api';

function positionToCss(position, xPct, yPct, margin = 12) {
  const m = `${Math.min(28, Math.max(4, Math.round(margin / 2)))}px`;
  switch (position) {
    case 'top-left':
      return { top: m, left: m };
    case 'top-right':
      return { top: m, right: m };
    case 'bottom-left':
      return { bottom: m, left: m };
    case 'center':
      return { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' };
    case 'top':
      return { top: m, left: '50%', transform: 'translateX(-50%)' };
    case 'bottom':
      return { bottom: m, left: '50%', transform: 'translateX(-50%)' };
    case 'custom':
      return { left: `${xPct ?? 50}%`, top: `${yPct ?? 50}%`, transform: 'translate(-50%, -50%)' };
    default:
      return { bottom: m, right: m };
  }
}

export default function CustomizationStudio({
  projectId,
  clipId,
  aspectRatio = '9:16',
  cropMode = 'crop',
  thumbnailUrl = '',
  watermark,
  onChangeWatermark,
  textOverlay,
  onChangeTextOverlay,
  burnSubtitles,
  onToggleBurnSubtitles,
  subtitleStyle,
  onChangeSubtitleStyle,
}) {
  const [tab, setTab] = useState('watermark');
  const [renderingFrame, setRenderingFrame] = useState(false);
  const [renderedFrameUrl, setRenderedFrameUrl] = useState('');
  const [frameError, setFrameError] = useState('');

  const ratioCss =
    aspectRatio === '16:9' ? '16 / 9' : aspectRatio === '1:1' ? '1 / 1' : aspectRatio === '4:5' ? '4 / 5' : '9 / 16';

  const handleRenderPreviewFrame = async () => {
    if (!projectId && !clipId) return;
    setRenderingFrame(true);
    setFrameError('');
    try {
      const res = await api.previewWatermarkFrame({
        project_id: projectId || null,
        clip_id: clipId || null,
        aspect_ratio: aspectRatio,
        crop_mode: cropMode,
        watermark,
        text_overlay: textOverlay,
      });
      if (res?.image_data_url) {
        setRenderedFrameUrl(res.image_data_url);
      }
    } catch (err) {
      setFrameError(err.message || 'Frame preview unavailable until source media is acquired.');
    } finally {
      setRenderingFrame(false);
    }
  };

  return (
    <div className="card">
      <div className="card-header">
        <div className="card-title">
          <Stamp size={18} color="#7c3aed" />
          <span>Customization Studio (Optional)</span>
        </div>
        {(projectId || clipId) && (
          <button
            type="button"
            onClick={handleRenderPreviewFrame}
            disabled={renderingFrame}
            className="btn btn-secondary btn-sm"
          >
            {renderingFrame ? <RefreshCw size={13} className="spin" /> : <Eye size={13} />}
            <span>Render FFmpeg Preview</span>
          </button>
        )}
      </div>

      <div className="card-body">
        <div className="studio-editor-grid">
          {/* Left: Editor Tabs */}
          <div>
            <div className="studio-tabs">
              <button type="button" onClick={() => setTab('watermark')} className={`tab-btn ${tab === 'watermark' ? 'active' : ''}`}>
                <Stamp size={14} /> Watermark
              </button>
              <button type="button" onClick={() => setTab('text')} className={`tab-btn ${tab === 'text' ? 'active' : ''}`}>
                <Type size={14} /> Text Overlay
              </button>
              <button type="button" onClick={() => setTab('subtitles')} className={`tab-btn ${tab === 'subtitles' ? 'active' : ''}`}>
                <Captions size={14} /> Subtitles
              </button>
            </div>

            {tab === 'watermark' && <WatermarkEditor watermark={watermark} onChange={onChangeWatermark} />}
            {tab === 'text' && <TextOverlayEditor textOverlay={textOverlay} onChange={onChangeTextOverlay} />}
            {tab === 'subtitles' && (
              <SubtitleEditor
                projectId={projectId}
                burnSubtitles={burnSubtitles}
                onToggleBurn={onToggleBurnSubtitles}
                subtitleStyle={subtitleStyle}
                onChangeStyle={onChangeSubtitleStyle}
              />
            )}
          </div>

          {/* Right: Live Aspect-Ratio & Overlay Preview */}
          <div className="live-preview-stage">
            <div style={{ fontSize: '12px', color: '#cbd5e1', fontWeight: 600 }}>
              Live Preview ({aspectRatio} • {cropMode === 'fit' ? 'Fit' : 'Center Crop'})
            </div>

            <div
              className="preview-frame-box"
              style={{
                aspectRatio: ratioCss,
                width: aspectRatio === '16:9' ? '100%' : '220px',
              }}
            >
              {renderedFrameUrl ? (
                <img src={renderedFrameUrl} alt="Rendered preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                <>
                  {thumbnailUrl ? (
                    <img
                      src={thumbnailUrl}
                      alt="Preview background"
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: cropMode === 'fit' ? 'contain' : 'cover',
                        opacity: 0.85,
                      }}
                    />
                  ) : (
                    <div style={{ color: '#64748b', fontSize: '12px', padding: '16px', textAlign: 'center' }}>
                      Video Canvas ({aspectRatio})
                    </div>
                  )}

                  {/* DOM Live Text Overlay Preview */}
                  {textOverlay?.enabled && textOverlay?.text && (
                    <div
                      style={{
                        position: 'absolute',
                        ...positionToCss(textOverlay.position || 'top', textOverlay.x_pct, textOverlay.y_pct, 16),
                        color: textOverlay.color || '#ffffff',
                        opacity: textOverlay.opacity ?? 1,
                        fontSize: `${Math.max(11, Math.round((textOverlay.font_size || 32) * 0.45))}px`,
                        fontWeight: textOverlay.font_weight === 'normal' ? 400 : 700,
                        background: textOverlay.background ? 'rgba(0,0,0,0.6)' : 'transparent',
                        padding: textOverlay.background ? '3px 8px' : '0',
                        borderRadius: '4px',
                        textShadow: textOverlay.shadow ? '1px 1px 3px rgba(0,0,0,0.8)' : 'none',
                        whiteSpace: 'nowrap',
                        pointerEvents: 'none',
                      }}
                    >
                      {textOverlay.text}
                    </div>
                  )}

                  {/* DOM Live Watermark Preview */}
                  {watermark?.enabled && (
                    <div
                      style={{
                        position: 'absolute',
                        ...positionToCss(watermark.position || 'bottom-right', watermark.x_pct, watermark.y_pct, watermark.margin || 24),
                        opacity: watermark.opacity ?? 0.65,
                        pointerEvents: 'none',
                      }}
                    >
                      {watermark.type === 'image' && watermark.logo_preview_url ? (
                        <img
                          src={watermark.logo_preview_url}
                          alt="Watermark logo"
                          style={{ width: `${Math.max(24, (watermark.logo_scale_pct || 16) * 2.2)}px`, height: 'auto', display: 'block' }}
                        />
                      ) : watermark.text ? (
                        <span
                          style={{
                            color: watermark.color || '#ffffff',
                            fontSize: `${Math.max(10, Math.round((watermark.size || 24) * 0.48))}px`,
                            fontWeight: 700,
                            textShadow: '0 1px 2px rgba(0,0,0,0.7)',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {watermark.text}
                        </span>
                      ) : null}
                    </div>
                  )}

                  {/* DOM Live Subtitle Preview */}
                  {burnSubtitles && (
                    <div
                      style={{
                        position: 'absolute',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        ...(subtitleStyle?.position === 'top'
                          ? { top: '12%' }
                          : subtitleStyle?.position === 'middle'
                          ? { top: '50%', transform: 'translate(-50%, -50%)' }
                          : { bottom: '10%' }),
                        color: subtitleStyle?.color || '#ffffff',
                        background: subtitleStyle?.background !== false ? 'rgba(0,0,0,0.7)' : 'transparent',
                        padding: '3px 8px',
                        borderRadius: '4px',
                        fontSize: `${Math.max(10, Math.round((subtitleStyle?.font_size || 22) * 0.55))}px`,
                        fontWeight: 700,
                        whiteSpace: 'nowrap',
                        pointerEvents: 'none',
                      }}
                    >
                      Sample subtitle line
                    </div>
                  )}
                </>
              )}
            </div>

            {renderedFrameUrl && (
              <button type="button" onClick={() => setRenderedFrameUrl('')} className="btn btn-secondary btn-sm">
                Reset to Live Canvas
              </button>
            )}
            {frameError && <div style={{ fontSize: '11.5px', color: '#f59e0b' }}>{frameError}</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
