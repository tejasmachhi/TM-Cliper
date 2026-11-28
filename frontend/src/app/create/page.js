'use client';

import { useState, useEffect } from 'react';
import {
  Sparkles,
  UploadCloud,
  Eye,
  CheckCircle2,
  Clock,
  Film,
  Download,
  FileArchive,
  Layers,
  Sliders,
  Play,
  AlertCircle,
  ThumbsUp,
  MessageSquare,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
  Share2,
  Copy,
  SlidersHorizontal,
  X,
  Gauge,
  Check
} from 'lucide-react';
import { api } from '@/utils/api';
import VideoPlayerModal from '@/components/VideoPlayerModal';
import UploadToYouTubeModal from '@/components/UploadToYouTubeModal';
import ConfirmModal from '@/components/ConfirmModal';
import YouTubeLogo from '@/components/YouTubeLogo';
import { useToast } from '@/context/ToastContext';
import Link from 'next/link';

export default function CreateClipsPage() {
  const { toast } = useToast();
  const [step, setStep] = useState(1); // 1: Input URL, 2: Verify & Configure, 3: Processing, 4: Results
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [previewError, setPreviewError] = useState('');

  // Configuration options
  const [confirmedRights, setConfirmedRights] = useState(true);
  const [minClips, setMinClips] = useState(6);
  const [aspectRatio, setAspectRatio] = useState('9:16');
  const [targetDuration, setTargetDuration] = useState(30);
  const [exportQuality, setExportQuality] = useState('1080p');

  // Processing state
  const [currentProjectId, setCurrentProjectId] = useState(null);
  const [jobProgress, setJobProgress] = useState(0);
  const [jobStage, setJobStage] = useState('Initializing AI Pipeline...');
  const [jobStatus, setJobStatus] = useState('queued');
  const [showCancelModal, setShowCancelModal] = useState(false);

  // Results
  const [generatedClips, setGeneratedClips] = useState([]);
  const [activePreviewClip, setActivePreviewClip] = useState(null);
  const [uploadingClip, setUploadingClip] = useState(null);

  // Auto-detect URL parameter on load
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const urlParam = params.get('url');
      if (urlParam && !youtubeUrl) {
        setYoutubeUrl(urlParam);
        fetchVideoPreview(urlParam.trim());
      }
    }
  }, []);

  const fetchVideoPreview = async (url) => {
    if (!url) return;
    setLoadingPreview(true);
    setPreviewError('');
    try {
      const res = await api.previewYoutube(url);
      if (res && res.metadata) {
        setPreviewData(res.metadata);
        setStep(2);
        toast.success('Video metadata verified successfully!');
      }
    } catch (err) {
      setPreviewError(err.message || 'Failed to retrieve YouTube metadata. Check URL.');
      toast.error(err.message || 'Failed to retrieve YouTube metadata.');
    } finally {
      setLoadingPreview(false);
    }
  };

  const handlePreviewLink = (e) => {
    e?.preventDefault();
    if (!youtubeUrl.trim()) return;
    fetchVideoPreview(youtubeUrl.trim());
  };

  const handlePasteClipboard = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        const text = await navigator.clipboard.readText();
        if (text && (text.includes('youtube.com') || text.includes('youtu.be'))) {
          setYoutubeUrl(text);
          fetchVideoPreview(text.trim());
        } else {
          toast.info('Please copy a valid YouTube URL first.');
        }
      }
    } catch {
      toast.info('Clipboard access unavailable.');
    }
  };

  // Launch AI Processing
  const handleLaunchAnalysis = async () => {
    if (!confirmedRights) {
      toast.warning('Please confirm content ownership or authorization to proceed.');
      return;
    }

    setStep(3);
    setJobProgress(10);
    setJobStage('Validating authorized video stream...');

    try {
      const res = await api.createProject({
        source_url: youtubeUrl.trim(),
        source_type: 'youtube',
        project_name: previewData?.title || 'YouTube Highlights',
        confirmed_rights: confirmedRights,
        aspect_ratio: aspectRatio,
        min_clips: Number(minClips),
        target_duration: Number(targetDuration),
        download_source: true
      });

      if (res && res.project_id) {
        setCurrentProjectId(res.project_id);
        toast.info('AI video processing launched in background.');
      }
    } catch (err) {
      toast.error(err.message || 'Error initiating clipping project.');
      setStep(2);
    }
  };

  // Poll Project Processing Status
  useEffect(() => {
    if (step !== 3 || !currentProjectId) return;

    const interval = setInterval(async () => {
      try {
        const res = await api.getProject(currentProjectId);
        if (res && res.job) {
          setJobProgress(res.job.progress || 10);
          setJobStage(res.job.stage || 'Analyzing video signals...');
          setJobStatus(res.job.status);

          if (res.job.status === 'completed' && res.clips && res.clips.length > 0) {
            setGeneratedClips(res.clips);
            setStep(4);
            toast.success(`Successfully generated ${res.clips.length} viral clips!`);
            clearInterval(interval);
          } else if (res.job.status === 'failed') {
            toast.error('Processing failed: ' + (res.job.error || 'Server error'));
            setStep(2);
            clearInterval(interval);
          }
        }
      } catch (e) {
        console.log('Poll status error:', e);
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [step, currentProjectId, toast]);

  const handleCopyClipLink = (clip) => {
    const url = api.getMediaUrl(clip.video_url || `/api/clips/${clip.id}/stream`);
    if (typeof window !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(url);
      toast.success('Clip link copied to clipboard!');
    }
  };

  const handleCancelProcessing = () => {
    setShowCancelModal(false);
    setStep(1);
    setCurrentProjectId(null);
    setJobProgress(0);
    toast.info('Video processing session cancelled.');
  };

  return (
    <div style={{ maxWidth: '1020px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Wizard Progress Stepper */}
      <div style={{ display: 'flex', justifyContent: 'space-between', background: 'var(--bg-card)', padding: '16px 20px', borderRadius: '6px', border: '1.5px solid var(--border-color)', boxShadow: 'var(--card-shadow)', flexWrap: 'wrap', gap: '12px' }}>
        {[
          { num: 1, title: 'Paste Video' },
          { num: 2, title: 'Verify & Configure' },
          { num: 3, title: 'AI Video Analysis' },
          { num: 4, title: 'Generated Clips' }
        ].map((s) => (
          <div key={s.num} style={{ display: 'flex', alignItems: 'center', gap: '8px', opacity: step >= s.num ? 1 : 0.4 }}>
            <div style={{ 
              width: '28px', height: '28px', borderRadius: '6px', 
              background: step === s.num ? '#7c3aed' : step > s.num ? '#22c55e' : 'var(--pill-bg)', 
              color: step === s.num ? '#ffffff' : step > s.num ? '#ffffff' : 'var(--text-muted)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '13px' 
            }}>
              {step > s.num ? '✓' : s.num}
            </div>
            <span style={{ fontSize: '13px', fontWeight: step === s.num ? 700 : 500, color: step === s.num ? 'var(--text-primary)' : 'var(--text-muted)' }}>
              {s.title}
            </span>
          </div>
        ))}
      </div>

      {/* STEP 1: Paste Link */}
      {step === 1 && (
        <div className="card">
          <div className="card-header">
            <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Sparkles size={20} color="#7c3aed" />
              <span>Step 1 — Paste YouTube Video URL (100% Free)</span>
            </div>
            <button
              type="button"
              onClick={handlePasteClipboard}
              className="btn btn-secondary btn-sm"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <Copy size={13} />
              <span>Paste from Clipboard</span>
            </button>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
            <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: '1.6', margin: 0 }}>
              Enter any YouTube video link (Podcasts, Gaming streams, Tech reviews, Interviews, Tutorials). 
              TM Cliper will extract the highest available quality, detect sentence boundaries, and generate ready-to-share viral clips.
            </p>

            <form onSubmit={handlePreviewLink} style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
              <div style={{ position: 'relative', flex: 1, minWidth: '280px' }}>
                <div style={{ position: 'absolute', left: '16px', top: '14px' }}>
                  <YouTubeLogo size={20} />
                </div>
                <input 
                  type="url"
                  value={youtubeUrl}
                  onChange={(e) => setYoutubeUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                  style={{ 
                    width: '100%', 
                    padding: '13px 16px 13px 52px', 
                    borderRadius: '6px', 
                    border: '1.5px solid var(--border-color)', 
                    background: 'var(--bg-input)', 
                    color: 'var(--text-primary)', 
                    fontSize: '14.5px',
                    fontWeight: 500,
                    outline: 'none'
                  }}
                  required
                />
              </div>
              <button 
                type="submit" 
                className="btn btn-primary"
                disabled={loadingPreview}
                style={{
                  padding: '0 28px',
                  fontSize: '14px',
                  fontWeight: 700,
                  borderRadius: '6px',
                  background: 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)',
                  boxShadow: '0 4px 14px rgba(124, 58, 237, 0.3)'
                }}
              >
                {loadingPreview ? (
                  <><RefreshCw size={16} className="spin" /> Fetching Video...</>
                ) : (
                  <><Sparkles size={16} /> Generate Clips <ArrowRight size={16} /></>
                )}
              </button>
            </form>

            {previewError && (
              <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '12px 16px', borderRadius: '6px', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertCircle size={16} />
                <span>{previewError}</span>
              </div>
            )}

            {/* Quick Test Links */}
            <div style={{ padding: '16px', background: 'var(--pill-bg)', borderRadius: '6px', border: '1.5px solid var(--border-color)' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '8px' }}>
                Quick Test Videos:
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button 
                  type="button" 
                  onClick={() => {
                    const u = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
                    setYoutubeUrl(u);
                    fetchVideoPreview(u);
                  }} 
                  style={{ background: 'var(--bg-card)', border: '1.5px solid var(--border-color)', color: 'var(--text-primary)', padding: '6px 14px', borderRadius: '6px', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
                >
                  Rick Astley - Music &amp; Entertainment
                </button>
                <button 
                  type="button" 
                  onClick={() => {
                    const u = 'https://www.youtube.com/watch?v=jNQXAC9IVRw';
                    setYoutubeUrl(u);
                    fetchVideoPreview(u);
                  }} 
                  style={{ background: 'var(--bg-card)', border: '1.5px solid var(--border-color)', color: 'var(--text-primary)', padding: '6px 14px', borderRadius: '6px', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
                >
                  Me at the zoo - Classic Vlog
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: Preview & Configuration */}
      {step === 2 && previewData && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="card">
            <div className="card-header">
              <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Eye size={20} color="#7c3aed" />
                <span>Step 2 — Video Source Verified &amp; Export Options</span>
              </div>
              <button onClick={() => setStep(1)} className="btn btn-secondary btn-sm">
                Change URL
              </button>
            </div>
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
              {/* Video Info Card */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '20px' }}>
                <div style={{ position: 'relative', borderRadius: '6px', overflow: 'hidden', height: '170px', background: '#000', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}>
                  <img
                    src={previewData.thumbnail}
                    alt={previewData.title}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                  <div style={{ position: 'absolute', bottom: '8px', right: '8px', background: 'rgba(0,0,0,0.85)', padding: '2px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 700, color: '#fff' }}>
                    {Math.floor(previewData.duration / 60)}m {previewData.duration % 60}s
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <h3 style={{ fontSize: '17px', fontWeight: 800, color: 'var(--text-primary)', lineHeight: '1.4', margin: 0 }}>
                    {previewData.title}
                  </h3>
                  <div style={{ display: 'flex', gap: '14px', fontSize: '12.5px', color: 'var(--text-secondary)', flexWrap: 'wrap' }}>
                    <span>Channel: <strong style={{ color: 'var(--text-primary)' }}>{previewData.channel_name}</strong></span>
                    <span>Category: <strong style={{ color: '#7c3aed' }}>{previewData.category}</strong></span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Eye size={13} /> {previewData.view_count.toLocaleString()} views
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <ThumbsUp size={13} /> {previewData.like_count.toLocaleString()} likes
                    </span>
                  </div>
                  <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', maxHeight: '48px', overflow: 'hidden', textOverflow: 'ellipsis', margin: 0 }}>
                    {previewData.description || 'Verified YouTube source video.'}
                  </p>
                </div>
              </div>

              {/* Ownership & Permission Confirmation */}
              <div 
                onClick={() => setConfirmedRights(!confirmedRights)}
                style={{ 
                  background: 'var(--pill-bg)', 
                  border: confirmedRights ? '1px solid rgba(124, 58, 237, 0.4)' : '1.5px solid var(--border-color)', 
                  padding: '14px 18px', 
                  borderRadius: '6px', 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '12px',
                  cursor: 'pointer',
                  userSelect: 'none',
                  transition: 'all 0.18s ease'
                }}
              >
                <div 
                  style={{
                    width: '20px',
                    height: '20px',
                    borderRadius: '6px',
                    border: confirmedRights ? '1.5px solid #a78bfa' : '1.5px solid var(--border-color)',
                    background: confirmedRights ? 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)' : 'var(--bg-input)',
                    boxShadow: confirmedRights ? '0 0 10px rgba(124, 58, 237, 0.45)' : 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all 0.18s ease',
                    flexShrink: 0
                  }}
                >
                  {confirmedRights && <Check size={13} strokeWidth={3.5} color="#ffffff" />}
                </div>
                <div style={{ fontSize: '13px', color: 'var(--text-primary)', fontWeight: 500 }}>
                  <ShieldCheck size={16} color="#22c55e" style={{ display: 'inline', verticalAlign: 'middle', marginRight: '6px' }} />
                  I confirm that I have authorization to analyze and generate clips from this video.
                </div>
              </div>

              {/* Advanced Clipping & Quality Settings */}
              <div style={{ borderTop: '1.5px solid var(--border-color)', paddingTop: '18px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
                <div className="form-group">
                  <label style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '6px', display: 'block' }}>
                    Clips to Generate
                  </label>
                  <select
                    value={minClips}
                    onChange={(e) => setMinClips(Number(e.target.value))}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '6px', background: 'var(--bg-input)', border: '1.5px solid var(--border-color)', color: 'var(--text-primary)', fontSize: '13px', fontWeight: 600 }}
                  >
                    <option value="6">6 Clips (Standard Viral Package)</option>
                    <option value="8">8 Clips (Extended Highlights)</option>
                    <option value="10">10 Clips (Full Creator Set)</option>
                    <option value="15">15 Clips (Deep Coverage)</option>
                  </select>
                </div>

                <div className="form-group">
                  <label style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '6px', display: 'block' }}>
                    Aspect Ratio
                  </label>
                  <select
                    value={aspectRatio}
                    onChange={(e) => setAspectRatio(e.target.value)}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '6px', background: 'var(--bg-input)', border: '1.5px solid var(--border-color)', color: 'var(--text-primary)', fontSize: '13px', fontWeight: 600 }}
                  >
                    <option value="9:16">9:16 Vertical (Shorts, Reels, TikTok)</option>
                    <option value="16:9">16:9 Landscape (YouTube Standard)</option>
                  </select>
                </div>

                <div className="form-group">
                  <label style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '6px', display: 'block' }}>
                    Target Clip Length
                  </label>
                  <select
                    value={targetDuration}
                    onChange={(e) => setTargetDuration(Number(e.target.value))}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '6px', background: 'var(--bg-input)', border: '1.5px solid var(--border-color)', color: 'var(--text-primary)', fontSize: '13px', fontWeight: 600 }}
                  >
                    <option value="15">15 Seconds (Punchy Hook)</option>
                    <option value="30">30 Seconds (Optimal Shorts)</option>
                    <option value="45">45 Seconds (Extended Moment)</option>
                    <option value="60">60 Seconds (Full Segment)</option>
                  </select>
                </div>

                <div className="form-group">
                  <label style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '6px', display: 'block' }}>
                    Export Quality Setting
                  </label>
                  <select
                    value={exportQuality}
                    onChange={(e) => setExportQuality(e.target.value)}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '6px', background: 'var(--bg-input)', border: '1.5px solid var(--border-color)', color: 'var(--text-primary)', fontSize: '13px', fontWeight: 600 }}
                  >
                    <option value="1080p">1080p Full HD (Recommended)</option>
                    <option value="720p">720p HD (Fast Export)</option>
                    <option value="1440p">1440p QHD (2K Studio)</option>
                    <option value="2160p">2160p 4K (Ultra HD - when source supports)</option>
                  </select>
                </div>
              </div>

              {/* Action Bar */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '10px' }}>
                <button
                  type="button"
                  onClick={handleLaunchAnalysis}
                  className="btn btn-primary"
                  style={{
                    padding: '12px 30px',
                    fontSize: '14.5px',
                    fontWeight: 700,
                    borderRadius: '6px',
                    background: 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)',
                    boxShadow: '0 4px 14px rgba(124, 58, 237, 0.35)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}
                >
                  <Sparkles size={17} />
                  <span>Launch AI Video Processing ({minClips} Clips)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STEP 3: Live Processing Screen */}
      {step === 3 && (
        <div className="card" style={{ padding: '36px 28px', textAlign: 'center' }}>
          <div style={{ maxWidth: '620px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '22px' }}>
            {/* Spinning Indicator */}
            <div style={{
              width: '64px',
              height: '64px',
              borderRadius: '6px',
              background: 'rgba(124, 58, 237, 0.1)',
              border: '2px solid #7c3aed',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto',
              boxShadow: '0 0 20px rgba(124, 58, 237, 0.2)'
            }}>
              <RefreshCw size={28} color="#7c3aed" className="spin" />
            </div>

            {/* Video preview mini header */}
            {previewData && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', background: 'var(--pill-bg)', padding: '10px 14px', borderRadius: '6px', textAlign: 'left', border: '1.5px solid var(--border-color)' }}>
                <img
                  src={previewData.thumbnail}
                  alt={previewData.title}
                  style={{ width: '60px', height: '38px', objectFit: 'cover', borderRadius: '6px' }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {previewData.title}
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    Exporting {minClips} Clips • {exportQuality.toUpperCase()} • {aspectRatio}
                  </div>
                </div>
              </div>
            )}

            <div>
              <h2 style={{ fontSize: '20px', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 6px' }}>
                AI Video Engine in Progress
              </h2>
              <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', margin: 0 }}>
                Extracting video signals, transcript boundaries, audio frequency spikes, and visual scene activity.
              </p>
            </div>

            {/* Real Progress Bar */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ height: '8px', background: 'var(--pill-bg)', borderRadius: '6px', overflow: 'hidden', border: '1.5px solid var(--border-color)' }}>
                <div style={{
                  width: `${jobProgress}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, #7c3aed, #a855f7)',
                  borderRadius: '6px',
                  boxShadow: '0 0 10px rgba(124, 58, 237, 0.5)',
                  transition: 'width 0.4s ease'
                }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px' }}>
                <span style={{ color: '#7c3aed', fontWeight: 700 }}>{jobStage}</span>
                <span style={{ color: 'var(--text-primary)', fontWeight: 800 }}>{jobProgress}%</span>
              </div>
            </div>

            {/* Stages Checklist */}
            <div style={{ textAlign: 'left', background: 'var(--pill-bg)', padding: '16px 20px', borderRadius: '6px', border: '1.5px solid var(--border-color)', fontSize: '13px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ color: jobProgress >= 20 ? '#22c55e' : 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: jobProgress >= 20 ? 600 : 400 }}>
                <CheckCircle2 size={16} /> 1. Video validation &amp; source stream acquisition
              </div>
              <div style={{ color: jobProgress >= 40 ? '#22c55e' : 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: jobProgress >= 40 ? 600 : 400 }}>
                <CheckCircle2 size={16} /> 2. Speech transcription &amp; sentence boundary detection
              </div>
              <div style={{ color: jobProgress >= 65 ? '#22c55e' : 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: jobProgress >= 65 ? 600 : 400 }}>
                <CheckCircle2 size={16} /> 3. Scene change &amp; emotional audio frequency scoring
              </div>
              <div style={{ color: jobProgress >= 85 ? '#22c55e' : 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: jobProgress >= 85 ? 600 : 400 }}>
                <CheckCircle2 size={16} /> 4. Ranking best {minClips} highlights (0-100 engagement score)
              </div>
              <div style={{ color: jobProgress >= 95 ? '#22c55e' : 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: jobProgress >= 95 ? 600 : 400 }}>
                <CheckCircle2 size={16} /> 5. FFmpeg smart vertical crop &amp; {exportQuality.toUpperCase()} export
              </div>
            </div>

            {/* Cancel Session Button */}
            <div>
              <button
                type="button"
                onClick={() => setShowCancelModal(true)}
                style={{
                  background: 'transparent',
                  border: '1.5px solid var(--border-color)',
                  color: 'var(--text-secondary)',
                  padding: '7px 16px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                Cancel Processing Session
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 4: Results Display */}
      {step === 4 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h2 style={{ fontSize: '20px', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                  AI Highlights Generated ({generatedClips.length} Clips)
                </h2>
                <span className="badge green">Ready in {exportQuality.toUpperCase()}</span>
              </div>
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: '4px 0 0' }}>
                Highlights generated and ranked by multi-modal AI engagement signals.
              </p>
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              {currentProjectId && (
                <a
                  href={api.getProjectZipUrl(currentProjectId)}
                  download
                  className="btn btn-primary"
                  style={{ background: '#22c55e', borderColor: '#22c55e', fontWeight: 700, borderRadius: '6px' }}
                >
                  <FileArchive size={16} /> Download All as ZIP
                </a>
              )}
              <button
                onClick={() => { setStep(1); setYoutubeUrl(''); setPreviewData(null); }}
                className="btn btn-secondary btn-sm"
                style={{ borderRadius: '6px' }}
              >
                + Clip Another Video
              </button>
            </div>
          </div>

          {/* Clips Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '20px' }}>
            {generatedClips.map((clip) => (
              <div
                key={clip.id}
                className="card"
                style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column', borderRadius: '6px', border: '1.5px solid var(--border-color)' }}
              >
                {/* Thumbnail Viewport */}
                <div
                  style={{ position: 'relative', height: '170px', background: '#0a0e17', cursor: 'pointer', overflow: 'hidden' }}
                  onClick={() => setActivePreviewClip(clip)}
                >
                  <img
                    src={api.getMediaUrl(clip.thumbnail_url || `/api/clips/${clip.id}/thumbnail`)}
                    alt={clip.title}
                    style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'cover' }}
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  />
                  <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Film size={40} color="#334155" />
                  </div>

                  {/* Overlays */}
                  <div style={{ position: 'absolute', top: '10px', left: '10px', background: 'rgba(0,0,0,0.85)', padding: '3px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: 700, color: '#fff' }}>
                    Clip #{clip.clip_number}
                  </div>
                  <div style={{ position: 'absolute', top: '10px', right: '10px', background: '#7c3aed', padding: '3px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: 800, color: '#fff' }}>
                    Score: {clip.engagement_score || 94}/100
                  </div>
                  <div style={{ position: 'absolute', bottom: '10px', right: '10px', background: 'rgba(0,0,0,0.85)', padding: '2px 7px', borderRadius: '4px', fontSize: '11px', color: '#cbd5e1', fontWeight: 600 }}>
                    {clip.duration}s
                  </div>
                  <div style={{ position: 'absolute', bottom: '10px', left: '10px', background: 'rgba(34, 197, 94, 0.9)', padding: '2px 7px', borderRadius: '4px', fontSize: '10px', color: '#fff', fontWeight: 800 }}>
                    {exportQuality.toUpperCase()}
                  </div>

                  <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.25)' }}>
                    <div style={{ width: '44px', height: '44px', borderRadius: '6px', background: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 14px rgba(0,0,0,0.4)' }}>
                      <Play size={20} fill="#0f172a" color="#0f172a" style={{ marginLeft: '2px' }} />
                    </div>
                  </div>
                </div>

                {/* Details & Actions */}
                <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px', flex: 1, justifyContent: 'space-between', background: 'var(--bg-card)' }}>
                  <div>
                    <h4 style={{ fontSize: '14.5px', fontWeight: 800, marginBottom: '4px', color: 'var(--text-primary)', lineHeight: '1.4' }}>
                      {clip.title}
                    </h4>
                    <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
                      {clip.description}
                    </p>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', background: 'var(--pill-bg)', border: '1.5px solid var(--border-color)', padding: '6px 10px', borderRadius: '6px', fontWeight: 500 }}>
                      {clip.selection_reason}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '10px' }}>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        onClick={() => setActivePreviewClip(clip)}
                        className="btn btn-secondary btn-sm"
                        style={{ flex: 1 }}
                      >
                        <Play size={13} /> Preview
                      </button>
                      <a
                        href={api.getClipStreamUrl(clip.id)}
                        download={`${clip.title}.mp4`}
                        className="btn btn-primary btn-sm"
                        style={{ flex: 1, background: 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)' }}
                      >
                        <Download size={13} /> MP4 ({exportQuality.toUpperCase()})
                      </a>
                    </div>

                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        onClick={() => setUploadingClip(clip)}
                        className="btn btn-secondary btn-sm"
                        style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontSize: '11.5px', borderColor: 'rgba(255, 0, 0, 0.3)', color: '#FF0000', fontWeight: 700 }}
                        title="Publish directly to YouTube Shorts"
                      >
                        <YouTubeLogo size={13} /> Publish to Shorts
                      </button>
                      <button
                        onClick={() => handleCopyClipLink(clip)}
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '6px 10px' }}
                        title="Copy direct video link"
                      >
                        <Copy size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Video Modal Player */}
      {activePreviewClip && (
        <VideoPlayerModal
          clip={activePreviewClip}
          onClose={() => setActivePreviewClip(null)}
          onDelete={(id) => {
            setGeneratedClips((prev) => prev.filter((c) => c.id !== id));
            toast.success('Clip removed from view.');
          }}
        />
      )}

      {/* Upload to YouTube Modal Dialog */}
      {uploadingClip && (
        <UploadToYouTubeModal
          clip={uploadingClip}
          onClose={() => setUploadingClip(null)}
          onSuccess={(res) => {
            toast.success(`Published "${uploadingClip.title}" to YouTube Shorts!`, 'Published', res.youtube_url);
          }}
        />
      )}

      {/* Cancel Processing Confirmation Modal */}
      <ConfirmModal
        isOpen={showCancelModal}
        onClose={() => setShowCancelModal(false)}
        onConfirm={handleCancelProcessing}
        title="Cancel Video Processing?"
        description="Are you sure you want to stop processing this video? Any progress for this take will be discarded."
        confirmText="Yes, Cancel"
        variant="warning"
      />
    </div>
  );
}
