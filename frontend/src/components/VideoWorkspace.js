'use client';

import { useState, useEffect } from 'react';
import { Sparkles, RefreshCw, AlertCircle, FileArchive, ShieldCheck, Check, CheckCircle2 } from 'lucide-react';
import VideoUrlInput from '@/components/VideoUrlInput';
import VideoUploader from '@/components/VideoUploader';
import VideoPreview from '@/components/VideoPreview';
import CreationModeSelector from '@/components/CreationModeSelector';
import VideoSettings from '@/components/VideoSettings';
import TimelineEditor from '@/components/TimelineEditor';
import CustomizationStudio from '@/components/CustomizationStudio';
import ClipCard from '@/components/ClipCard';
import VideoPlayerModal from '@/components/VideoPlayerModal';
import PublishModal from '@/components/PublishModal';
import ConfirmModal from '@/components/ConfirmModal';
import { api } from '@/utils/api';
import { useToast } from '@/context/ToastContext';
import '@/styles/workspace.scss';
import '@/styles/editor.scss';

export default function VideoWorkspace({ initialUrl = '', initialProjectId = '' }) {
  const { toast } = useToast();

  const [step, setStep] = useState(1); // 1: Source, 2: Configure & Customize, 3: Processing, 4: Review & Export
  const [youtubeUrl, setYoutubeUrl] = useState(initialUrl);
  const [fetchingMeta, setFetchingMeta] = useState(false);
  const [metaError, setMetaError] = useState('');
  const [youtubeMeta, setYoutubeMeta] = useState(null);
  const [uploadedProject, setUploadedProject] = useState(null);
  const [confirmedRights, setConfirmedRights] = useState(true);

  const [mode, setMode] = useState('ai_auto'); // 'ai_auto' | 'manual' | 'full_convert'
  const [settings, setSettings] = useState({
    aspect_ratio: '9:16',
    resolution: '1080p',
    crop_mode: 'crop',
    num_clips: 5,
    target_duration: 30,
    min_duration: 15,
    max_duration: 30,
    custom_clips: false,
    custom_duration: false,
  });

  const [manualClips, setManualClips] = useState([{ title: 'Clip #1', start_time: 0, end_time: 30 }]);
  const [watermark, setWatermark] = useState({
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
  });
  const [textOverlay, setTextOverlay] = useState({
    enabled: false,
    text: '',
    font_size: 36,
    font_family: 'sans',
    font_weight: 'bold',
    color: '#ffffff',
    position: 'top',
    opacity: 1.0,
    background: true,
    outline: true,
    shadow: false,
  });
  const [burnSubtitles, setBurnSubtitles] = useState(false);
  const [subtitleStyle, setSubtitleStyle] = useState({
    font_size: 22,
    color: '#ffffff',
    position: 'bottom',
    background: true,
  });

  const [currentProjectId, setCurrentProjectId] = useState(initialProjectId || null);
  const [jobProgress, setJobProgress] = useState(0);
  const [jobStage, setJobStage] = useState('Queued');
  const [jobStatus, setJobStatus] = useState('QUEUED');
  const [jobError, setJobError] = useState('');
  const [extractError, setExtractError] = useState(null);
  const [showCancelModal, setShowCancelModal] = useState(false);

  const [generatedClips, setGeneratedClips] = useState([]);
  const [activePreviewClip, setActivePreviewClip] = useState(null);
  const [publishingClip, setPublishingClip] = useState(null);

  // Load saved defaults from session settings
  useEffect(() => {
    api
      .getSettings()
      .then((res) => {
        const s = res?.settings;
        if (s) {
          setSettings((prev) => ({
            ...prev,
            num_clips: s.default_clips || prev.num_clips,
            aspect_ratio: s.default_aspect_ratio || prev.aspect_ratio,
            resolution: s.default_resolution || prev.resolution,
            crop_mode: s.default_crop_mode || prev.crop_mode,
          }));
          if (s.default_watermark) setWatermark((prev) => ({ ...prev, ...s.default_watermark }));
        }
      })
      .catch(() => { });
  }, []);

  // Load URL from query param or existing projectId
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const urlParam = initialUrl || params.get('url');
    const projParam = initialProjectId || params.get('project');

    if (projParam) {
      api
        .getProject(projParam)
        .then((res) => {
          setCurrentProjectId(res.id);
          if (res.source_url) setYoutubeUrl(res.source_url);
          if (res.source_type === 'upload' || res.source_stream_url) {
            setUploadedProject({
              project_id: res.id,
              video_title: res.video_title || res.project_name,
              video_duration: res.video_duration,
              source_url: api.getMediaUrl(res.source_stream_url),
              original_source_url: res.source_url || '',
            });
          } else if (res.job?.status === 'FAILED') {
            setExtractError({
              code: res.job.error_code || 'YOUTUBE_DOWNLOAD_FAILED',
              message: res.job.error || 'This video cannot currently be processed. Try uploading your video file instead.',
              retryable: true,
            });
            setJobError(res.job.error || 'This video cannot currently be processed. Try uploading your video file instead.');
          }
          if (res.clips && res.clips.length > 0) {
            setGeneratedClips(res.clips);
            setStep(4);
          } else {
            setStep(2);
          }
        })
        .catch(() => { });
    } else if (urlParam) {
      setYoutubeUrl(urlParam);
      handleFetchYoutube(urlParam);
    }
  }, []);

  const handleFetchYoutube = async (urlToFetch) => {
    setFetchingMeta(true);
    setMetaError('');
    setExtractError(null);
    setJobError('');
    try {
      const res = await api.previewYoutube(urlToFetch);
      if (res?.metadata) {
        setYoutubeMeta(res.metadata);
        setUploadedProject(null);
        const dur = Math.max(10, Number(res.metadata.duration) || 60);
        setManualClips([{ title: 'Clip #1', start_time: 0, end_time: Math.min(30, dur) }]);
        toast.success(res.message || 'Video information loaded successfully.');
        setStep(2);
      }
    } catch (err) {
      if (err?.fallbackAvailable || err?.partialMetadata) {
        setYoutubeMeta(
          err.partialMetadata || {
            title: 'YouTube Video',
            channel_name: 'YouTube',
            duration: 0,
            can_acquire_direct: false,
            availability_reason: err.message || 'This video cannot currently be processed. Try uploading your video file instead.',
          }
        );
        setUploadedProject(null);
        setExtractError({
          code: err.errorCode || 'YOUTUBE_METADATA_FAILED',
          message: err.message || 'This video cannot currently be processed. Try uploading your video file instead.',
          retryable: Boolean(err.retryable),
        });
        setManualClips([{ title: 'Clip #1', start_time: 0, end_time: 30 }]);
        setStep(2);
      } else {
        setMetaError(err.message || 'Please enter a valid supported YouTube video URL.');
      }
    } finally {
      setFetchingMeta(false);
    }
  };

  const handleVideoUploaded = (res) => {
    setUploadedProject({
      ...res,
      source_url: api.getMediaUrl(res.source_url),
      original_source_url: res.original_source_url || youtubeUrl.trim(),
    });
    setYoutubeMeta(null);
    setExtractError(null);
    setJobError('');
    setCurrentProjectId(res.project_id);
    const dur = Math.max(10, Number(res.video_duration) || 60);
    setManualClips([{ title: 'Clip #1', start_time: 0, end_time: Math.min(30, dur) }]);
    toast.success('Video uploaded and ready.');
  };

  const buildProcessingPayload = () => ({
    mode,
    aspect_ratio: settings.aspect_ratio,
    resolution: settings.resolution,
    crop_mode: settings.crop_mode,
    num_clips: settings.num_clips,
    target_duration: settings.target_duration,
    min_duration: settings.min_duration,
    max_duration: settings.max_duration,
    manual_clips: mode === 'manual' ? manualClips : null,
    watermark,
    text_overlay: textOverlay,
    subtitle_style: subtitleStyle,
    burn_subtitles: burnSubtitles,
  });

  const handleStartProcessing = async () => {
    if (!uploadedProject && !confirmedRights) {
      toast.warning('Please confirm you have authorization to process this video.');
      return;
    }

    setJobError('');
    setExtractError(null);
    setJobProgress(5);
    setJobStage('Queueing processing job...');
    setJobStatus('QUEUED');
    setStep(3);

    const payload = buildProcessingPayload();

    try {
      if (uploadedProject?.project_id) {
        await api.processProject(uploadedProject.project_id, payload);
        setCurrentProjectId(uploadedProject.project_id);
      } else if (currentProjectId) {
        await api.retryProject(currentProjectId, payload);
      } else {
        const res = await api.createProject({
          ...payload,
          project_name: youtubeMeta?.title || 'YouTube Video',
          source_url: youtubeUrl.trim(),
          source_type: 'youtube',
          confirmed_rights: confirmedRights,
        });
        setCurrentProjectId(res.project_id);
      }
    } catch (err) {
      setStep(2);
      const errMsg = err.message || 'This video cannot currently be processed. Try uploading your video file instead.';
      setJobError(errMsg);
      setExtractError({
        code: err.errorCode || 'YOUTUBE_DOWNLOAD_FAILED',
        message: errMsg,
        retryable: Boolean(err.retryable),
      });
      toast.error(errMsg);
    }
  };

  const handleRetryWithoutDuplicate = async () => {
    if (currentProjectId) {
      await handleStartProcessing();
    } else if (youtubeUrl.trim()) {
      await handleFetchYoutube(youtubeUrl.trim());
    }
  };

  // Poll project status while processing
  useEffect(() => {
    if (step !== 3 || !currentProjectId) return;

    const timer = setInterval(async () => {
      try {
        const res = await api.getProject(currentProjectId);
        if (res?.job) {
          setJobProgress(res.job.progress || 5);
          setJobStage(res.job.stage || 'Processing...');
          setJobStatus(res.job.status || 'PROCESSING');

          if (res.job.status === 'COMPLETED') {
            setGeneratedClips(res.clips || []);
            setStep(4);
            toast.success(`Ready! ${(res.clips || []).length} video output(s) generated.`);
            clearInterval(timer);
          } else if (res.job.status === 'FAILED' || res.job.status === 'CANCELLED') {
            const errMsg = res.job.error || 'This video cannot currently be processed. Try uploading your video file instead.';
            setJobError(errMsg);
            setExtractError({
              code: res.job.error_code || 'YOUTUBE_DOWNLOAD_FAILED',
              message: errMsg,
              retryable: true,
            });
            setStep(2);
            clearInterval(timer);
          }
        }
      } catch (err) {
        if (err?.status === 404 || err?.status === 403) {
          clearInterval(timer);
          setJobError(err.message || 'Project session could not be verified. Please try again.');
          setStep(2);
        }
      }
    }, 1800);

    return () => clearInterval(timer);
  }, [step, currentProjectId, toast]);

  const handleConfirmCancel = async () => {
    setShowCancelModal(false);
    if (currentProjectId) {
      await api.cancelProject(currentProjectId).catch(() => { });
    }
    setStep(2);
    toast.info('Processing cancelled.');
  };

  const resetWorkspace = () => {
    setStep(1);
    setYoutubeMeta(null);
    setUploadedProject(null);
    setCurrentProjectId(null);
    setGeneratedClips([]);
    setJobError('');
    setExtractError(null);
  };

  const activeDuration = uploadedProject?.video_duration || youtubeMeta?.duration || 120;
  const activeThumbnail = uploadedProject
    ? api.getMediaUrl(`/api/projects/${uploadedProject.project_id}/thumbnail`)
    : youtubeMeta?.thumbnail || '';

  return (
    <div className="workspace-container">
      {/* Step Indicator (shown once past step 1) */}
      {step > 1 && (
        <div className="stepper-bar">
          {[
            { num: 1, label: 'Source' },
            { num: 2, label: 'Mode & Customize' },
            { num: 3, label: 'Processing' },
            { num: 4, label: 'Review & Export' },
          ].map((s) => (
            <div
              key={s.num}
              className={`step-item ${step === s.num ? 'active' : step > s.num ? 'done' : ''}`}
            >
              <div className="step-num">{step > s.num ? '✓' : s.num}</div>
              <span>{s.label}</span>
            </div>
          ))}
        </div>
      )}

      {/* STEP 1: YouTube Link First */}
      {step === 1 && (
        <VideoUrlInput
          url={youtubeUrl}
          onChangeUrl={setYoutubeUrl}
          onFetch={handleFetchYoutube}
          loading={fetchingMeta}
          error={metaError}
        />
      )}

      {/* STEP 2: Preview Source + Choose Mode + Settings + Customization */}
      {step === 2 && (
        <>
          <VideoPreview
            metadata={youtubeMeta}
            sourceType={uploadedProject ? 'upload' : 'youtube'}
            uploadedProject={uploadedProject}
            onChangeSource={resetWorkspace}
            extractErrorCode={extractError?.code || null}
          />

            {(jobError || extractError) && (
              <div
                style={{
                  padding: '12px 16px',
                  borderRadius: '6px',
                  border: '1.5px solid #ef4444',
                  background: 'rgba(239, 68, 68, 0.08)',
                  color: '#ef4444',
                  fontSize: '13.5px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', flex: '1 1 260px' }}>
                  <AlertCircle size={17} style={{ marginTop: '2px', flexShrink: 0 }} />
                  <div>
                    <div style={{ fontWeight: 700 }}>
                      {extractError?.code === 'YOUTUBE_BOT_VERIFICATION_REQUIRED'
                        ? 'YouTube requires additional verification.'
                        : 'This video cannot currently be processed.'}
                    </div>
                    <div style={{ fontSize: '12.5px', marginTop: '2px' }}>
                      {jobError || extractError?.message || 'Try uploading your video file instead.'}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleRetryWithoutDuplicate}
                  disabled={fetchingMeta}
                  className="btn btn-secondary btn-sm"
                >
                  <RefreshCw size={14} className={fetchingMeta ? 'spin' : ''} />
                  <span>{fetchingMeta ? 'Retrying...' : 'Retry'}</span>
                </button>
              </div>
            )}

          {!uploadedProject && ((youtubeMeta && !youtubeMeta.can_acquire_direct) || Boolean(jobError) || Boolean(extractError)) && (
            <VideoUploader
              compact
              projectId={currentProjectId}
              sourceUrl={youtubeUrl}
              projectName={youtubeMeta?.title || ''}
              onUploaded={handleVideoUploaded}
            />
          )}

          <CreationModeSelector mode={mode} onChange={setMode} />

          <VideoSettings mode={mode} settings={settings} onChange={setSettings} />

          {mode === 'manual' && (
            <TimelineEditor
              sourceUrl={uploadedProject?.source_url || ''}
              duration={activeDuration}
              clips={manualClips}
              onChange={setManualClips}
            />
          )}

          <CustomizationStudio
            projectId={uploadedProject?.project_id || currentProjectId}
            aspectRatio={settings.aspect_ratio}
            cropMode={settings.crop_mode}
            thumbnailUrl={activeThumbnail}
            watermark={watermark}
            onChangeWatermark={setWatermark}
            textOverlay={textOverlay}
            onChangeTextOverlay={setTextOverlay}
            burnSubtitles={burnSubtitles}
            onToggleBurnSubtitles={setBurnSubtitles}
            subtitleStyle={subtitleStyle}
            onChangeSubtitleStyle={setSubtitleStyle}
          />

          {!uploadedProject && (
            <div
              onClick={() => setConfirmedRights(!confirmedRights)}
              style={{
                padding: '12px 16px',
                borderRadius: '6px',
                border: `1.5px solid ${confirmedRights ? '#7c3aed' : 'var(--border-color)'}`,
                background: 'var(--bg-card)',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                cursor: 'pointer',
              }}
            >
              <div
                style={{
                  width: '18px',
                  height: '18px',
                  borderRadius: '4px',
                  background: confirmedRights ? '#7c3aed' : 'var(--bg-input)',
                  border: `1.5px solid ${confirmedRights ? '#7c3aed' : 'var(--border-dark)'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {confirmedRights && <Check size={12} color="#fff" strokeWidth={3} />}
              </div>
              <ShieldCheck size={16} color="#22c55e" />
              <span style={{ fontSize: '13px', fontWeight: 500 }}>
                I confirm I am authorized to access and process this video.
              </span>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <button type="button" onClick={resetWorkspace} className="btn btn-secondary">
              Start Over
            </button>
            <button
              type="button"
              onClick={handleStartProcessing}
              disabled={!uploadedProject && Boolean(youtubeMeta && !youtubeMeta.can_acquire_direct)}
              className="btn"
              style={{
                background: '#7c3aed',
                color: '#ffffff',
                fontWeight: 700,
                height: '42px',
                padding: '0 24px',
                opacity: !uploadedProject && youtubeMeta && !youtubeMeta.can_acquire_direct ? 0.55 : 1,
                cursor: !uploadedProject && youtubeMeta && !youtubeMeta.can_acquire_direct ? 'not-allowed' : 'pointer',
              }}
            >
              <Sparkles size={16} />
              <span>
                {!uploadedProject && youtubeMeta && !youtubeMeta.can_acquire_direct
                  ? 'Upload Video File Above First'
                  : mode === 'full_convert'
                    ? 'Convert Full Video'
                    : mode === 'manual'
                      ? `Export ${manualClips.length} Manual Clip(s)`
                      : `Generate ${settings.num_clips} Clips`}
              </span>
            </button>
          </div>
        </>
      )}

      {/* STEP 3: Real Background Progress */}
      {step === 3 && (
        <div className="card" style={{ padding: '36px 24px', textAlign: 'center' }}>
          <div style={{ maxWidth: '520px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '18px', alignItems: 'center' }}>
            <RefreshCw size={32} color="#7c3aed" className="spin" />
            <div>
              <h3 style={{ margin: '0 0 6px', fontSize: '19px', fontWeight: 800 }}>Processing Video</h3>
              <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--text-secondary)' }}>{jobStage}</p>
            </div>

            <div style={{ width: '100%' }}>
              <div style={{ height: '10px', background: 'var(--pill-bg)', borderRadius: '6px', overflow: 'hidden', border: '1.5px solid var(--border-color)' }}>
                <div style={{ width: `${jobProgress}%`, height: '100%', background: '#7c3aed', transition: 'width 0.35s ease' }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px', fontSize: '12px', fontFamily: 'Inter, sans-serif', color: 'var(--text-secondary)' }}>
                <span>Status: {jobStatus}</span>
                <strong>{jobProgress}%</strong>
              </div>
            </div>

            <button type="button" onClick={() => setShowCancelModal(true)} className="btn btn-secondary btn-sm">
              Cancel Processing
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: Generated Outputs & Export */}
      {step === 4 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div className="card">
            <div className="card-body" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <CheckCircle2 size={22} color="#22c55e" />
                <div>
                  <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 800 }}>
                    {generatedClips.length} Output(s) Ready
                  </h3>
                  <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                    Preview, edit, download individually, download as ZIP, or publish optionally.
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button type="button" onClick={() => setStep(2)} className="btn btn-secondary btn-sm">
                  Edit Settings / Re-run
                </button>
                {currentProjectId && generatedClips.length > 0 && (
                  <a
                    href={api.getProjectZipUrl(currentProjectId)}
                    download
                    className="btn btn-sm"
                    style={{ background: '#22c55e', color: '#ffffff', fontWeight: 700 }}
                  >
                    <FileArchive size={14} /> Download All (ZIP)
                  </a>
                )}
                <button type="button" onClick={resetWorkspace} className="btn btn-sm" style={{ background: '#7c3aed', color: '#fff', fontWeight: 700 }}>
                  New Video
                </button>
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '16px' }}>
            {generatedClips.map((clip) => (
              <ClipCard
                key={clip.id}
                clip={clip}
                onPreview={setActivePreviewClip}
                onPublish={setPublishingClip}
                onDelete={async (id) => {
                  await api.deleteClip(id);
                  setGeneratedClips((prev) => prev.filter((c) => c.id !== id));
                  toast.success('Clip deleted.');
                }}
                onRenamed={(updated) => {
                  setGeneratedClips((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
                }}
              />
            ))}
          </div>
        </div>
      )}

      {activePreviewClip && (
        <VideoPlayerModal
          clip={activePreviewClip}
          onClose={() => setActivePreviewClip(null)}
          onDelete={async (id) => {
            await api.deleteClip(id);
            setGeneratedClips((prev) => prev.filter((c) => c.id !== id));
          }}
        />
      )}

      {publishingClip && <PublishModal clip={publishingClip} onClose={() => setPublishingClip(null)} />}

      <ConfirmModal
        isOpen={showCancelModal}
        onClose={() => setShowCancelModal(false)}
        onConfirm={handleConfirmCancel}
        title="Cancel Video Processing?"
        description="Are you sure you want to stop processing this video?"
        confirmText="Cancel Processing"
        variant="warning"
      />
    </div>
  );
}
