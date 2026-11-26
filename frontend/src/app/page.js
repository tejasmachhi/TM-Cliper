'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  Sparkles,
  ArrowRight,
  Play,
  CheckCircle2,
  Film,
  Zap,
  Scissors,
  Share2,
  ShieldCheck,
  Clock,
  Layers,
  Video,
  Sliders,
  Tv,
  Check,
  TrendingUp,
  Award,
  MessageSquare,
  Calendar,
  ChevronRight,
  Star,
  Volume2,
  Maximize2,
  Cpu,
  RefreshCw,
  Eye,
  FileText,
  UploadCloud,
  Download,
  Infinity as InfinityIcon
} from 'lucide-react';
import YouTubeLogo from '@/components/YouTubeLogo';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';

export default function LandingPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { isAuthenticated } = useAuth();
  const [urlInput, setUrlInput] = useState('');
  const [activeModelTab, setActiveModelTab] = useState('clip');
  const [activePrompt, setActivePrompt] = useState('Moment most likely to go viral on social media');

  const handleHeroSubmit = (e) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    router.push(`/create?url=${encodeURIComponent(urlInput.trim())}`);
  };

  const handleAutoEditClick = () => {
    router.push('/create');
  };
  };

  const quickPrompts = [
    'Moment most likely to go viral on social media',
    'Funniest punchline or unexpected reaction',
    'Best tactical gaming play & clutch victory',
    'Key actionable lesson or interview insight'
  ];

  const pillFeatures = [
    { name: 'AI clipping', active: true },
    { name: 'AI captioning', active: false },
    { name: 'AI reframe (9:16)', active: false },
    { name: 'AI B-Roll', active: false },
    { name: 'AI audio enhance', active: false },
    { name: 'AI voice-over', active: false }
  ];

  const creators = [
    { name: 'Armchair Historian', subs: '2.2M', tag: 'Documentary', bg: '#e0e7ff', color: '#4338ca', initials: 'AH' },
    { name: 'SaaStr', subs: '54.4K', tag: 'Business', bg: '#fef3c7', color: '#b45309', initials: 'SS' },
    { name: 'Sebastien Jefferies', subs: '422K', tag: 'Tech & Lifestyle', bg: '#dcfce7', color: '#15803d', initials: 'SJ' },
    { name: 'FLAGRANT', subs: '2M', tag: 'Comedy & Podcast', bg: '#fee2e2', color: '#b91c1c', initials: 'FL' },
    { name: 'Mai Pham', subs: '3.3M', tag: 'Vlogs & Lifestyle', bg: '#f3e8ff', color: '#7e22ce', initials: 'MP' },
    { name: 'Valuetainment', subs: '5.3M', tag: 'Interviews & Growth', bg: '#ffedd5', color: '#c2410c', initials: 'VT' },
    { name: 'Jubilee Media', subs: '9.79M', tag: 'Social Experiments', bg: '#e0f2fe', color: '#0369a1', initials: 'JM' },
    { name: 'Tom Bilyeu', subs: '4.5M', tag: 'Mindset & Health', bg: '#f1f5f9', color: '#334155', initials: 'TB' }
  ];

  const brandLogos = [
    'iHeart MEDIA', 'VISA', 'Audacy', 'Univision', 'CHILI PIPER', 'Memphis Grizzlies', 'ZoomInfo', 'Telefónica', 'NVIDIA', 'GitHub'
  ];

  return (
    <div style={{ background: '#faf9ff', color: '#0f172a', display: 'flex', flexDirection: 'column', gap: '80px', paddingBottom: '90px' }}>

      {/* 1. HERO SECTION (Anime/Gamer Creator + Viral Purple Theme) */}
      <section style={{
        position: 'relative',
        padding: '50px 24px 20px',
        maxWidth: '1240px',
        margin: '0 auto',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        gap: '44px'
      }}>
        {/* Ambient Purple Background Glows */}
        <div style={{
          position: 'absolute',
          top: '-40px',
          right: '5%',
          width: '500px',
          height: '500px',
          background: 'radial-gradient(circle, rgba(168, 85, 247, 0.22) 0%, rgba(124, 58, 237, 0.08) 50%, transparent 70%)',
          filter: 'blur(60px)',
          pointerEvents: 'none',
          zIndex: 0
        }} />
        <div style={{
          position: 'absolute',
          top: '60px',
          left: '0%',
          width: '380px',
          height: '380px',
          background: 'radial-gradient(circle, rgba(139, 92, 246, 0.15) 0%, transparent 65%)',
          filter: 'blur(50px)',
          pointerEvents: 'none',
          zIndex: 0
        }} />

        {/* Hero Top Grid: Left Copy & Form + Right Gamer Creator Art */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
          gap: '40px',
          alignItems: 'center',
          position: 'relative',
          zIndex: 1
        }}>
          {/* Left Column: Headline, Badge, Input & Pills */}
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            textAlign: 'left',
            gap: '22px'
          }}>
            {/* Top Badge: AI Powered • Fast & Easy */}
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              background: 'rgba(124, 58, 237, 0.09)',
              border: '1px solid rgba(124, 58, 237, 0.25)',
              padding: '6px 16px',
              borderRadius: '9999px',
              fontSize: '13px',
              fontWeight: 700,
              color: '#7c3aed',
              boxShadow: '0 2px 10px rgba(124, 58, 237, 0.08)'
            }}>
              <Zap size={14} fill="#7c3aed" color="#7c3aed" />
              <span>AI Powered • Fast &amp; Easy</span>
            </div>

            {/* Main Title */}
            <h1 style={{
              fontSize: 'clamp(36px, 4.4vw, 56px)',
              fontWeight: 900,
              color: '#0f172a',
              letterSpacing: '-1.8px',
              lineHeight: '1.14',
              margin: 0
            }}>
              Turn Any YouTube Video Into{' '}
              <span style={{
                color: '#7c3aed',
                background: 'linear-gradient(135deg, #7c3aed 0%, #a855f7 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                display: 'inline-block'
              }}>
                Viral Shorts.
              </span>
            </h1>

            {/* Subtitle */}
            <p style={{
              fontSize: '16.5px',
              color: '#475569',
              lineHeight: '1.6',
              margin: 0,
              fontWeight: 500,
              maxWidth: '560px'
            }}>
              Paste a video link. Let AI find the best moments. Create, download, and publish high-quality clips effortlessly.
            </p>

            {/* Rounded Input Capsule Box */}
            <form
              onSubmit={handleHeroSubmit}
              style={{
                width: '100%',
                maxWidth: '580px',
                background: '#ffffff',
                border: '1.5px solid #e2e8f0',
                borderRadius: '9999px',
                padding: '6px 8px 6px 18px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                boxShadow: '0 12px 30px -5px rgba(124, 58, 237, 0.12), 0 4px 6px -2px rgba(0, 0, 0, 0.03)',
                marginTop: '4px'
              }}
            >
              {/* Red YouTube Button Icon */}
              <div style={{
                width: '32px',
                height: '22px',
                background: '#ff0000',
                borderRadius: '6px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                boxShadow: '0 2px 6px rgba(255, 0, 0, 0.35)'
              }}>
                <Play size={12} fill="#ffffff" color="#ffffff" style={{ marginLeft: '1px' }} />
              </div>
              <input
                type="url"
                placeholder="Paste YouTube link here..."
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                style={{
                  flex: 1,
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: '#0f172a',
                  fontSize: '14.5px',
                  fontWeight: 500,
                  padding: '8px 0'
                }}
              />
              <button
                type="submit"
                style={{
                  padding: '11px 24px',
                  fontSize: '13.5px',
                  fontWeight: 700,
                  background: 'linear-gradient(135deg, #7c3aed 0%, #6366f1 100%)',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '9999px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  flexShrink: 0,
                  cursor: 'pointer',
                  boxShadow: '0 4px 15px rgba(124, 58, 237, 0.35)',
                  transition: 'transform 0.15s ease'
                }}
                onMouseOver={(e) => e.currentTarget.style.transform = 'translateY(-1px)'}
                onMouseOut={(e) => e.currentTarget.style.transform = 'translateY(0)'}
              >
                <Sparkles size={15} />
                <span>Generate Clips →</span>
              </button>
            </form>

            {/* 4 Feature Pills in a row */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginTop: '4px' }}>
              {[
                { icon: <Zap size={13} color="#7c3aed" />, label: 'AI Auto-Clipping' },
                { icon: <Scissors size={13} color="#7c3aed" />, label: 'Smart Highlights' },
                { icon: <Film size={13} color="#7c3aed" />, label: 'HD Download' },
                { icon: <Share2 size={13} color="#7c3aed" />, label: 'One-Click Share' },
              ].map((pill, idx) => (
                <div key={idx} style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 14px',
                  borderRadius: '9999px',
                  background: 'rgba(124, 58, 237, 0.08)',
                  border: '1px solid rgba(124, 58, 237, 0.18)',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  color: '#6d28d9',
                  boxShadow: '0 2px 5px rgba(124, 58, 237, 0.04)'
                }}>
                  {pill.icon}
                  <span>{pill.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Hero Gamer / Anime Creator Artwork */}
          <div style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            position: 'relative'
          }}>
            <div style={{
              position: 'relative',
              width: '100%',
              maxWidth: '480px',
              borderRadius: '20px',
              overflow: 'hidden',
              boxShadow: '0 20px 40px -10px rgba(124, 58, 237, 0.25)',
              border: '1px solid rgba(124, 58, 237, 0.15)'
            }}>
              <img
                src="/images/hero-creator.png"
                alt="TM Cliper Anime Gamer Creator"
                style={{
                  width: '100%',
                  height: 'auto',
                  display: 'block',
                  objectFit: 'cover'
                }}
              />
            </div>
          </div>
        </div>

        {/* 2. MAC-STYLE STUDIO MOCKUP WINDOW (Image 1 & 2 Centerpiece) */}
        <div style={{
          width: '100%',
          background: 'linear-gradient(180deg, #130e26 0%, #0a0717 100%)',
          borderRadius: '24px',
          border: '1.5px solid rgba(168, 85, 247, 0.35)',
          boxShadow: '0 30px 70px -15px rgba(124, 58, 237, 0.35), 0 0 50px rgba(124, 58, 237, 0.15)',
          overflow: 'hidden',
          marginTop: '10px',
          position: 'relative',
          zIndex: 1
        }}>
          {/* Mac Window Header Bar */}
          <div style={{
            height: '46px',
            background: 'rgba(255, 255, 255, 0.03)',
            borderBottom: '1px solid rgba(255, 255, 255, 0.07)',
            display: 'flex',
            alignItems: 'center',
            padding: '0 20px',
            gap: '8px'
          }}>
            <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#ef4444' }} />
            <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#eab308' }} />
            <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#22c55e' }} />
            
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: '12px' }}>
              <div style={{
                width: '18px',
                height: '18px',
                borderRadius: '5px',
                background: '#a855f7',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <Play size={10} fill="#ffffff" color="#ffffff" style={{ marginLeft: '1px' }} />
              </div>
              <span style={{ fontSize: '13px', color: '#e2e8f0', fontWeight: 600, letterSpacing: '0.2px' }}>
                TM Cliper Studio <span style={{ color: '#94a3b8', margin: '0 4px' }}>|</span> Clip • Edit • Share
              </span>
            </div>
          </div>

          {/* Mac Studio Inside Layout: 3 Columns */}
          <div style={{
            padding: '24px',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
            gap: '20px',
            alignItems: 'stretch'
          }}>
            {/* Left Box: Dashed Upload / Dropzone */}
            <div style={{
              border: '2px dashed rgba(168, 85, 247, 0.45)',
              borderRadius: '16px',
              background: 'rgba(168, 85, 247, 0.03)',
              padding: '28px 20px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              gap: '12px'
            }}>
              {/* Cloud Upload Icon */}
              <div style={{
                width: '56px',
                height: '56px',
                borderRadius: '16px',
                background: 'rgba(168, 85, 247, 0.12)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid rgba(168, 85, 247, 0.25)',
                boxShadow: '0 0 20px rgba(168, 85, 247, 0.25)'
              }}>
                <UploadCloud size={28} color="#c084fc" />
              </div>

              <div>
                <div style={{ fontSize: '15px', fontWeight: 700, color: '#ffffff', letterSpacing: '-0.2px' }}>
                  Drop a YouTube link or upload a video
                </div>
                <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
                  Supports YouTube videos &amp; links
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '80%', margin: '4px 0' }}>
                <div style={{ flex: 1, height: '1px', background: 'rgba(255, 255, 255, 0.1)' }} />
                <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 600 }}>or</span>
                <div style={{ flex: 1, height: '1px', background: 'rgba(255, 255, 255, 0.1)' }} />
              </div>

              {/* Paste YouTube Link Button */}
              <button
                type="button"
                onClick={() => router.push('/create')}
                style={{
                  background: '#0d0a1a',
                  border: '1.5px solid rgba(168, 85, 247, 0.4)',
                  borderRadius: '9999px',
                  padding: '8px 20px',
                  color: '#ffffff',
                  fontSize: '13px',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                  boxShadow: '0 4px 14px rgba(0, 0, 0, 0.4)',
                  transition: 'all 0.2s ease'
                }}
                onMouseOver={(e) => {
                  e.currentTarget.style.borderColor = '#c084fc';
                  e.currentTarget.style.boxShadow = '0 0 15px rgba(168, 85, 247, 0.4)';
                }}
                onMouseOut={(e) => {
                  e.currentTarget.style.borderColor = 'rgba(168, 85, 247, 0.4)';
                  e.currentTarget.style.boxShadow = '0 4px 14px rgba(0, 0, 0, 0.4)';
                }}
              >
                <div style={{
                  width: '20px',
                  height: '14px',
                  background: '#ff0000',
                  borderRadius: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  <Play size={8} fill="#ffffff" color="#ffffff" style={{ marginLeft: '1px' }} />
                </div>
                <span>Paste YouTube Link</span>
              </button>
            </div>

            {/* Center Box: GTA 5 Video Player Preview */}
            <div style={{
              background: 'rgba(255, 255, 255, 0.02)',
              border: '1px solid rgba(255, 255, 255, 0.07)',
              borderRadius: '16px',
              padding: '12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px'
            }}>
              {/* Video Thumbnail Viewport */}
              <div style={{
                position: 'relative',
                borderRadius: '12px',
                overflow: 'hidden',
                background: '#000000',
                aspectRatio: '16 / 9',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 8px 24px rgba(0, 0, 0, 0.5)'
              }}>
                <img
                  src="/images/gta5-thumb.png"
                  alt="GTA 5 Video Preview"
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover'
                  }}
                />

                {/* Duration Badge */}
                <div style={{
                  position: 'absolute',
                  top: '10px',
                  right: '10px',
                  background: 'rgba(0, 0, 0, 0.75)',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                  borderRadius: '9999px',
                  padding: '2px 8px',
                  fontSize: '11px',
                  fontWeight: 700,
                  color: '#ffffff'
                }}>
                  0:45
                </div>

                {/* Glowing Center Play Button */}
                <div
                  onClick={() => router.push('/create')}
                  style={{
                    position: 'absolute',
                    width: '54px',
                    height: '54px',
                    borderRadius: '50%',
                    background: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    boxShadow: '0 0 25px rgba(255, 255, 255, 0.6), 0 0 40px rgba(168, 85, 247, 0.4)',
                    transition: 'transform 0.15s ease'
                  }}
                  onMouseOver={(e) => e.currentTarget.style.transform = 'scale(1.08)'}
                  onMouseOut={(e) => e.currentTarget.style.transform = 'scale(1)'}
                >
                  <Play size={22} fill="#0f172a" color="#0f172a" style={{ marginLeft: '3px' }} />
                </div>

                {/* Bottom Video Controls Overlay */}
                <div style={{
                  position: 'absolute',
                  bottom: 0,
                  left: 0,
                  right: 0,
                  background: 'linear-gradient(transparent, rgba(0, 0, 0, 0.85))',
                  padding: '8px 12px 6px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px'
                }}>
                  <Play size={13} fill="#ffffff" color="#ffffff" style={{ cursor: 'pointer' }} />
                  {/* Purple Progress Timeline */}
                  <div style={{ flex: 1, height: '4px', background: 'rgba(255, 255, 255, 0.2)', borderRadius: '9999px', position: 'relative' }}>
                    <div style={{ width: '38%', height: '100%', background: '#a855f7', borderRadius: '9999px', boxShadow: '0 0 8px #c084fc' }} />
                  </div>
                  <Volume2 size={13} color="#ffffff" style={{ cursor: 'pointer' }} />
                  <Maximize2 size={13} color="#ffffff" style={{ cursor: 'pointer' }} />
                </div>
              </div>

              {/* Player Metadata & Action Buttons Row */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '2px 4px',
                flexWrap: 'wrap',
                gap: '8px'
              }}>
                <div>
                  <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#ffffff', letterSpacing: '-0.2px' }}>
                    🔥 GTA 5 - Epic Moments!
                  </div>
                  <div style={{ fontSize: '12px', color: '#a855f7', fontWeight: 600, marginTop: '2px' }}>
                    + Short Clip • 45s
                  </div>
                </div>

                {/* Actions: Download & Share */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => router.push('/create')}
                    style={{
                      background: 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)',
                      border: 'none',
                      borderRadius: '8px',
                      padding: '7px 15px',
                      color: '#ffffff',
                      fontSize: '12.5px',
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                      cursor: 'pointer',
                      boxShadow: '0 4px 12px rgba(124, 58, 237, 0.35)'
                    }}
                  >
                    <Download size={13} />
                    <span>Download</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (typeof window !== 'undefined' && navigator.clipboard) {
                        navigator.clipboard.writeText(window.location.href);
                        toast.success('Link copied to clipboard!');
                      }
                    }}
                    style={{
                      background: 'rgba(255, 255, 255, 0.05)',
                      border: '1px solid rgba(255, 255, 255, 0.15)',
                      borderRadius: '8px',
                      padding: '7px 13px',
                      color: '#ffffff',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                      cursor: 'pointer'
                    }}
                  >
                    <Share2 size={13} />
                    <span>Share</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Right Box: 4 Feature Stack Cards + Cursive Slogan */}
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '8px'
            }}>
              {/* Card 1: AI-Powered Smart Clipping */}
              <div style={{
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid rgba(168, 85, 247, 0.22)',
                borderRadius: '12px',
                padding: '10px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px'
              }}>
                <div style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  background: 'rgba(168, 85, 247, 0.15)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  <Zap size={16} color="#c084fc" />
                </div>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#ffffff' }}>
                    AI-Powered
                  </div>
                  <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                    Smart Clipping
                  </div>
                </div>
              </div>

              {/* Card 2: High Quality Downloads (with HD badge) */}
              <div style={{
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid rgba(168, 85, 247, 0.22)',
                borderRadius: '12px',
                padding: '10px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px'
              }}>
                <div style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  background: 'rgba(168, 85, 247, 0.15)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  fontSize: '11px',
                  fontWeight: 900,
                  color: '#c084fc'
                }}>
                  HD
                </div>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#ffffff' }}>
                    High Quality
                  </div>
                  <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                    Downloads
                  </div>
                </div>
              </div>

              {/* Card 3: One-Click Sharing */}
              <div style={{
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid rgba(168, 85, 247, 0.22)',
                borderRadius: '12px',
                padding: '10px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px'
              }}>
                <div style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  background: 'rgba(168, 85, 247, 0.15)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  <ArrowRight size={16} color="#c084fc" />
                </div>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#ffffff' }}>
                    One-Click
                  </div>
                  <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                    Sharing
                  </div>
                </div>
              </div>

              {/* Card 4: Unlimited Clips */}
              <div style={{
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid rgba(168, 85, 247, 0.22)',
                borderRadius: '12px',
                padding: '10px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px'
              }}>
                <div style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  background: 'rgba(168, 85, 247, 0.15)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  <InfinityIcon size={16} color="#c084fc" />
                </div>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#ffffff' }}>
                    Unlimited
                  </div>
                  <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                    Clips
                  </div>
                </div>
              </div>

              {/* Bottom Cursive Slogan */}
              <div style={{
                textAlign: 'center',
                fontFamily: "'Segoe Script', 'Brush Script MT', 'Caveat', cursive, sans-serif",
                fontSize: '25px',
                fontWeight: 700,
                color: '#c084fc',
                letterSpacing: '0.8px',
                padding: '6px 0',
                textShadow: '0 0 15px rgba(168, 85, 247, 0.5)'
              }}>
                Create. Clip. Grow.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. PILL CAPABILITIES & SOCIAL PROOF (Reference Screenshot 2) */}
      <section style={{ maxWidth: '1100px', margin: '0 auto', padding: '0 24px', width: '100%', textAlign: 'center' }}>
        {/* Capability Pill Bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '50px' }}>
          {pillFeatures.map((pill, idx) => (
            <div
              key={idx}
              style={{
                padding: '8px 18px',
                borderRadius: '9999px',
                fontSize: '13px',
                fontWeight: 600,
                background: pill.active ? '#0f172a' : '#ffffff',
                color: pill.active ? '#ffffff' : '#475569',
                border: pill.active ? '1px solid #0f172a' : '1px solid #e2e8f0',
                boxShadow: pill.active ? '0 4px 12px rgba(15, 23, 42, 0.15)' : '0 2px 5px rgba(0,0,0,0.03)',
                cursor: 'pointer'
              }}
            >
              {pill.name}
            </div>
          ))}
        </div>

        {/* Social Proof Header */}
        <div style={{ marginBottom: '32px' }}>
          <div style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '1px', color: '#64748b', textTransform: 'uppercase', marginBottom: '8px' }}>
            CREATOR ADOPTION
          </div>
          <h2 style={{ fontSize: '24px', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.5px' }}>
            Used by 20,000+ creators and leading media businesses
          </h2>
        </div>

        {/* Creator Avatars & Subscriber Counts */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
          gap: '16px',
          marginBottom: '40px'
        }}>
          {creators.map((c, idx) => (
            <div
              key={idx}
              style={{
                background: '#ffffff',
                borderRadius: '16px',
                border: '2px solid var(--border-color)',
                padding: '16px 10px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '0 2px 6px rgba(0, 0, 0, 0.04)'
              }}
            >
              <div style={{
                width: '44px',
                height: '44px',
                borderRadius: '50%',
                background: c.bg,
                color: c.color,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 800,
                fontSize: '14px'
              }}>
                {c.initials}
              </div>
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a', textAlign: 'center', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>
                {c.name}
              </div>
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#ff0000', background: 'rgba(255,0,0,0.06)', padding: '2px 8px', borderRadius: '9999px' }}>
                {c.subs}
              </div>
            </div>
          ))}
        </div>

        {/* Brand Logos Row */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '32px',
          flexWrap: 'wrap',
          opacity: 0.75,
          padding: '16px 0',
          borderTop: '1px solid #e2e8f0',
          borderBottom: '1px solid #e2e8f0'
        }}>
          {brandLogos.map((brand, bIdx) => (
            <span key={bIdx} style={{ fontSize: '13px', fontWeight: 800, color: '#64748b', letterSpacing: '0.5px' }}>
              {brand}
            </span>
          ))}
        </div>
      </section>

      {/* 3. AI EDITING MODELS (Reference Screenshot 3: ClipAnything & ReframeAnything) */}
      <section id="models" style={{ maxWidth: '1100px', margin: '0 auto', padding: '0 24px', width: '100%' }}>
        <div style={{ textAlign: 'center', marginBottom: '40px' }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            padding: '4px 14px',
            borderRadius: '9999px',
            fontSize: '11px',
            fontWeight: 700,
            letterSpacing: '0.8px',
            color: '#64748b',
            textTransform: 'uppercase',
            marginBottom: '12px'
          }}>
            <Cpu size={14} color="#0f172a" />
            <span>AI EDITING MODELS</span>
          </div>
          <h2 style={{ fontSize: '32px', fontWeight: 900, color: '#0f172a', letterSpacing: '-1px', maxWidth: '700px', margin: '0 auto 10px' }}>
            AI that understands every pixel of creative flexibility
          </h2>
          <p style={{ fontSize: '15px', color: '#64748b', maxWidth: '580px', margin: '0 auto' }}>
            Proprietary computer vision and multi-modal speech intelligence calibrated for all video types — not just static podcasts.
          </p>
        </div>

        {/* 2 Big Feature Cards: ClipAnything vs ReframeAnything */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '28px' }}>

          {/* Card 1: ClipAnything */}
          <div style={{
            background: '#ffffff',
            borderRadius: '24px',
            border: '2px solid #e2e8f0',
            padding: '32px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.04)'
          }}>
            {/* Visual Demo Frame */}
            <div style={{
              background: '#f1f5f9',
              borderRadius: '16px',
              padding: '20px',
              marginBottom: '24px',
              border: '1px solid #e2e8f0'
            }}>
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: '8px' }}>
                Prompt-Guided Discovery
              </div>

              {/* Simulated Interactive Prompt Box */}
              <div style={{
                background: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: '12px',
                padding: '12px 14px',
                fontSize: '13px',
                fontWeight: 600,
                color: '#0f172a',
                boxShadow: '0 2px 6px rgba(0,0,0,0.03)',
                marginBottom: '14px'
              }}>
                "{activePrompt}"
              </div>

              {/* Tag Pills */}
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}>
                {quickPrompts.map((p, pIdx) => (
                  <button
                    key={pIdx}
                    onClick={() => setActivePrompt(p)}
                    style={{
                      fontSize: '11px',
                      fontWeight: 600,
                      padding: '4px 10px',
                      borderRadius: '9999px',
                      background: activePrompt === p ? '#0f172a' : '#ffffff',
                      color: activePrompt === p ? '#ffffff' : '#475569',
                      border: '1px solid #cbd5e1',
                      cursor: 'pointer'
                    }}
                  >
                    {p.split(' ')[0]} {p.split(' ')[1]}
                  </button>
                ))}
              </div>

              {/* Video Timeline Preview */}
              <div style={{
                height: '110px',
                background: '#0f172a',
                borderRadius: '10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
                overflow: 'hidden'
              }}>
                <div style={{ position: 'absolute', top: '8px', left: '10px', background: '#22c55e', color: '#fff', fontSize: '9px', fontWeight: 800, padding: '2px 6px', borderRadius: '4px' }}>
                  MATCH 98%
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#fff' }}>
                  <Play size={20} fill="#fff" />
                  <span style={{ fontSize: '12px', fontWeight: 600 }}>Identified High-Energy Climax</span>
                </div>
              </div>
            </div>

            {/* Description */}
            <div>
              <h3 style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', marginBottom: '8px' }}>
                ClipAnything™
              </h3>
              <p style={{ fontSize: '14px', color: '#475569', lineHeight: '1.6', margin: 0 }}>
                Every other AI clipping tool only works with video podcasts. <strong>ClipAnything</strong> is the only AI clipping model that turns <em>any genre</em> — vlogs, gaming, sports, interviews, explainer videos — into viral clips in 1 click.
              </p>
            </div>
          </div>

          {/* Card 2: ReframeAnything */}
          <div style={{
            background: '#ffffff',
            borderRadius: '24px',
            border: '2px solid #e2e8f0',
            padding: '32px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.04)'
          }}>
            {/* Visual Demo Frame */}
            <div style={{
              background: '#f1f5f9',
              borderRadius: '16px',
              padding: '20px',
              marginBottom: '24px',
              border: '1px solid #e2e8f0',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: '235px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', width: '100%', justifyContent: 'center' }}>
                {/* 16:9 Wide with multiple tracked subjects */}
                <div style={{
                  flex: '1 1 180px',
                  height: '130px',
                  background: '#0f172a',
                  borderRadius: '10px',
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: '1px solid #334155'
                }}>
                  <div style={{
                    position: 'absolute',
                    width: '45px',
                    height: '65px',
                    border: '2px solid #22c55e',
                    borderRadius: '4px',
                    left: '25%'
                  }}>
                    <span style={{ position: 'absolute', top: '-14px', left: 0, fontSize: '8px', color: '#22c55e', fontWeight: 800 }}>SPEAKER 1</span>
                  </div>
                  <div style={{
                    position: 'absolute',
                    width: '45px',
                    height: '65px',
                    border: '2px solid #38bdf8',
                    borderRadius: '4px',
                    right: '25%'
                  }}>
                    <span style={{ position: 'absolute', top: '-14px', left: 0, fontSize: '8px', color: '#38bdf8', fontWeight: 800 }}>SPEAKER 2</span>
                  </div>
                  <span style={{ fontSize: '10px', color: '#94a3b8' }}>16:9 Wide Tracking</span>
                </div>

                <div style={{ fontSize: '18px', color: '#94a3b8' }}>➔</div>

                {/* 9:16 Cropped Subject */}
                <div style={{
                  flex: '0 0 95px',
                  height: '160px',
                  background: '#0f172a',
                  borderRadius: '12px',
                  border: '2px solid #0f172a',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  position: 'relative',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.15)'
                }}>
                  <div style={{ width: '30px', height: '30px', borderRadius: '50%', background: '#38bdf8', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0f172a', fontWeight: 800, fontSize: '12px' }}>
                    S1
                  </div>
                  <span style={{ fontSize: '9px', color: '#22c55e', fontWeight: 800, marginTop: '8px' }}>9:16 CENTERED</span>
                  <span style={{ fontSize: '8px', color: '#94a3b8' }}>Object Tracking</span>
                </div>
              </div>
            </div>

            {/* Description */}
            <div>
              <h3 style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', marginBottom: '8px' }}>
                ReframeAnything™
              </h3>
              <p style={{ fontSize: '14px', color: '#475569', lineHeight: '1.6', margin: 0 }}>
                The only AI reframe model that resizes any video for any platform and keeps moving subjects centered with AI object tracking. If you want more control, use manual tracking to instruct AI exactly what to follow.
              </p>
            </div>
          </div>

        </div>
      </section>

      {/* 4. WORKFLOW AUTOMATION (Reference Screenshot 4: Video Creation on Autopilot) */}
      <section id="workflow" style={{ maxWidth: '1100px', margin: '0 auto', padding: '0 24px', width: '100%' }}>
        <div style={{ textAlign: 'center', marginBottom: '40px' }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            padding: '4px 14px',
            borderRadius: '9999px',
            fontSize: '11px',
            fontWeight: 700,
            letterSpacing: '0.8px',
            color: '#64748b',
            textTransform: 'uppercase',
            marginBottom: '12px'
          }}>
            <Zap size={14} color="#f59e0b" />
            <span>WORKFLOW AUTOMATION</span>
          </div>
          <h2 style={{ fontSize: '32px', fontWeight: 900, color: '#0f172a', letterSpacing: '-1px', maxWidth: '700px', margin: '0 auto 10px' }}>
            Video creation on autopilot
          </h2>
          <p style={{ fontSize: '15px', color: '#64748b', maxWidth: '580px', margin: '0 auto' }}>
            From raw input to multi-platform published clips in 3 friction-free steps.
          </p>
        </div>

        {/* 3 Step Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '24px' }}>

          {/* Step 1 */}
          <div style={{
            background: '#ffffff',
            borderRadius: '20px',
            border: '1px solid #e2e8f0',
            padding: '28px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
            boxShadow: '0 4px 14px rgba(0, 0, 0, 0.03)'
          }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: '#eff6ff', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '16px' }}>
              1
            </div>
            <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
              Auto Import
            </h3>
            <p style={{ fontSize: '14px', color: '#475569', lineHeight: '2', margin: 0 }}>
              Connect your YouTube channel, drop an authorized YouTube URL, or import high-bitrate MP4 and MOV files directly.
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: '#22c55e', fontWeight: 600, marginTop: 'auto' }}>
              <CheckCircle2 size={16} /> Instant metadata & transcript sync
            </div>
          </div>

          {/* Step 2 */}
          <div style={{
            background: '#ffffff',
            borderRadius: '20px',
            border: '1px solid #e2e8f0',
            padding: '28px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
            boxShadow: '0 4px 14px rgba(0, 0, 0, 0.03)'
          }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: '#fdf2f8', color: '#db2777', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '16px' }}>
              2
            </div>
            <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
              AI Auto-Editing
            </h3>
            <p style={{ fontSize: '14px', color: '#475569', lineHeight: '2', margin: 0 }}>
              TM Cliper trims silent pauses, generates at least 6 non-overlapping viral moments, tracks moving speakers, and renders animated karaoke subtitles.
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: '#22c55e', fontWeight: 600, marginTop: 'auto' }}>
              <CheckCircle2 size={16} /> Multi-factor virality score 0-100
            </div>
          </div>

          {/* Step 3 */}
          <div style={{
            background: '#ffffff',
            borderRadius: '20px',
            border: '1px solid #e2e8f0',
            padding: '28px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
            boxShadow: '0 4px 14px rgba(0, 0, 0, 0.03)'
          }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: '#ecfdf5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '16px' }}>
              3
            </div>
            <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
              Auto Scheduling
            </h3>
            <p style={{ fontSize: '14px', color: '#475569', lineHeight: '2', margin: 0 }}>
              Download individual MP4s, export all in a single ZIP, or publish straight to YouTube Shorts with optimized SEO titles and tags.
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: '#22c55e', fontWeight: 600, marginTop: 'auto' }}>
              <CheckCircle2 size={16} /> Official Google OAuth integration
            </div>
          </div>

        </div>
      </section>

      {/* 5. CREATOR GROWTH METRICS & TESTIMONIALS (Reference Screenshot 5) */}
      <section style={{ maxWidth: '1100px', margin: '0 auto', padding: '0 24px', width: '100%' }}>
        {/* Metric Cards Banner */}
        <div style={{
          background: '#ffffff',
          borderRadius: '24px',
          border: '2px solid #e2e8f0',
          padding: '40px 32px',
          boxShadow: '0 10px 30px rgba(0, 0, 0, 0.04)',
          marginBottom: '40px'
        }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '28px', textAlign: 'center' }}>
            <div>
              <div style={{ fontSize: '42px', fontWeight: 900, color: '#0f172a', letterSpacing: '-1px' }}>10x</div>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginTop: '4px' }}>Faster Production</div>
              <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '2px' }}>Save 50+ hours monthly</div>
            </div>
            <div>
              <div style={{ fontSize: '42px', fontWeight: 900, color: '#ff0000', letterSpacing: '-1px' }}>6+</div>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginTop: '4px' }}>Guaranteed Clips</div>
              <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '2px' }}>Per processed long video</div>
            </div>
            <div>
              <div style={{ fontSize: '42px', fontWeight: 900, color: '#0f172a', letterSpacing: '-1px' }}>+320%</div>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginTop: '4px' }}>Reach Expansion</div>
              <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '2px' }}>Across Shorts, Reels & TikTok</div>
            </div>
            <div>
              <div style={{ fontSize: '42px', fontWeight: 900, color: '#22c55e', letterSpacing: '-1px' }}>100%</div>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginTop: '4px' }}>Automated AI Flow</div>
              <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '2px' }}>Reframe, captions & scores</div>
            </div>
          </div>
        </div>

        {/* Creator Testimonial Quotes */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' }}>
          <div style={{ background: '#ffffff', borderRadius: '20px', border: '1px solid #e2e8f0', padding: '24px', boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}>
            <div style={{ display: 'flex', gap: '3px', color: '#f59e0b', marginBottom: '12px' }}>
              <Star size={16} fill="#f59e0b" /><Star size={16} fill="#f59e0b" /><Star size={16} fill="#f59e0b" /><Star size={16} fill="#f59e0b" /><Star size={16} fill="#f59e0b" />
            </div>
            <p style={{ fontSize: '14px', color: '#334155', lineHeight: '1.6', margin: '0 0 16px', fontStyle: 'italic' }}>
              "TM Cliper replaced our entire freelance clipping queue. What used to take our editor 6 hours now happens in under 4 minutes. The 9:16 speaker tracking is uncanny."
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ width: '38px', height: '38px', borderRadius: '50%', background: '#fee2e2', color: '#b91c1c', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '13px' }}>
                FL
              </div>
              <div>
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>Flagrant Media Team</div>
                <div style={{ fontSize: '11px', color: '#64748b' }}>2M Subscribers • Comedy & Podcasts</div>
              </div>
            </div>
          </div>

          <div style={{ background: '#ffffff', borderRadius: '20px', border: '1px solid #e2e8f0', padding: '24px', boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}>
            <div style={{ display: 'flex', gap: '3px', color: '#f59e0b', marginBottom: '12px' }}>
              <Star size={16} fill="#f59e0b" /><Star size={16} fill="#f59e0b" /><Star size={16} fill="#f59e0b" /><Star size={16} fill="#f59e0b" /><Star size={16} fill="#f59e0b" />
            </div>
            <p style={{ fontSize: '14px', color: '#334155', lineHeight: '1.6', margin: '0 0 16px', fontStyle: 'italic' }}>
              "Most clipping tools hallucinate or miss the punchline entirely when processing gaming footage. ClipAnything actually detected our clutches and victory screams accurately."
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ width: '38px', height: '38px', borderRadius: '50%', background: '#dcfce7', color: '#15803d', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '13px' }}>
                GT
              </div>
              <div>
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>Apex & GTA Creators Hub</div>
                <div style={{ fontSize: '11px', color: '#64748b' }}>Gaming Network • 850K Followers</div>
              </div>
            </div>
          </div>

          <div style={{ background: '#ffffff', borderRadius: '20px', border: '1px solid #e2e8f0', padding: '24px', boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}>
            <div style={{ display: 'flex', gap: '3px', color: '#f59e0b', marginBottom: '12px' }}>
              <Star size={16} fill="#f59e0b" /><Star size={16} fill="#f59e0b" /><Star size={16} fill="#f59e0b" /><Star size={16} fill="#f59e0b" /><Star size={16} fill="#f59e0b" />
            </div>
            <p style={{ fontSize: '14px', color: '#334155', lineHeight: '1.6', margin: '0 0 16px', fontStyle: 'italic' }}>
              "We republish our 2-hour founder interviews into 12 distinct TikToks every single week. Our impressions jumped 3x in the first month using TM Cliper."
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ width: '38px', height: '38px', borderRadius: '50%', background: '#fef3c7', color: '#b45309', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '13px' }}>
                SS
              </div>
              <div>
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>SaaStr Media Network</div>
                <div style={{ fontSize: '11px', color: '#64748b' }}>B2B SaaS Community & Podcast</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. CALL TO ACTION CONTAINER */}
      <section style={{ maxWidth: '1100px', margin: '0 auto', padding: '0 24px', width: '100%', textAlign: 'center' }}>
        <div style={{
          background: '#0f172a',
          borderRadius: '28px',
          padding: '60px 36px',
          color: '#ffffff',
          boxShadow: '0 20px 40px -10px rgba(15, 23, 42, 0.25)',
          position: 'relative',
          overflow: 'hidden'
        }}>
          <h2 style={{ fontSize: 'clamp(28px, 4vw, 42px)', fontWeight: 900, letterSpacing: '-1px', margin: '0 0 12px' }}>
            Ready to turn one video into a month of viral content?
          </h2>
          <p style={{ fontSize: '16px', color: '#94a3b8', maxWidth: '580px', margin: '0 auto 28px', lineHeight: '1.6' }}>
            Try TM Cliper free. No sign-up, no credit card. Ingest your video and preview 6+ AI-crafted viral clips in seconds.
          </p>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '14px', flexWrap: 'wrap' }}>
            <Link
              href="/create"
              style={{
                background: '#ffffff',
                color: '#0f172a',
                padding: '14px 34px',
                borderRadius: '9999px',
                fontWeight: 800,
                fontSize: '15px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '0 4px 14px rgba(255, 255, 255, 0.2)'
              }}
            >
              <Sparkles size={16} />
              <span>Launch AI Clipper (100% Free)</span>
            </Link>
            <Link
              href="/docs"
              style={{
                background: 'rgba(255, 255, 255, 0.1)',
                color: '#ffffff',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                padding: '14px 28px',
                borderRadius: '9999px',
                fontWeight: 700,
                fontSize: '15px'
              }}
            >
              Explore User Guide
            </Link>
          </div>
        </div>
      </section>

      {/* 7. CLEAN LIGHT SAAS FOOTER (Reference Screenshot 6) */}
      <footer style={{
        maxWidth: '1100px',
        margin: '0 auto',
        padding: '40px 24px 0',
        width: '100%',
        borderTop: '1px solid #e2e8f0',
        display: 'flex',
        flexDirection: 'column',
        gap: '40px'
      }}>
        {/* Footer Top Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '32px' }}>

          {/* Brand Col */}
          <div style={{ gridColumn: 'span 2' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
              <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#0f172a', color: '#fff', fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '13px' }}>
                TM
              </div>
              <div style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.3px' }}>
                TM Cliper
              </div>
            </div>
            <p style={{ fontSize: '13px', color: '#64748b', lineHeight: '1.6', maxWidth: '300px', margin: 0 }}>
              The #1 AI video editor and clipping platform. Turn long YouTube footage into viral presence across Shorts, TikTok, and Reels 10x faster.
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '16px' }}>
              <YouTubeLogo size={20} />
              <span style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Official YouTube API Partner Architecture</span>
            </div>
          </div>

          {/* Product Col */}
          <div>
            <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '14px' }}>
              Product
            </div>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13px', color: '#64748b' }}>
              <li><Link href="#models" style={{ hover: { color: '#0f172a' } }}>ClipAnything™</Link></li>
              <li><Link href="#models">ReframeAnything™</Link></li>
              <li><Link href="/create">AI Highlights Generator</Link></li>
              <li><Link href="/create">Dynamic Subtitles</Link></li>
              <li><Link href="/scheduled-uploads">YouTube Scheduler</Link></li>
            </ul>
          </div>

          {/* Solutions Col */}
          <div>
            <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '14px' }}>
              Solutions
            </div>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13px', color: '#64748b' }}>
              <li><Link href="/features">For Podcasters</Link></li>
              <li><Link href="/features">For Gaming Creators</Link></li>
              <li><Link href="/features">For Media Agencies</Link></li>
              <li><Link href="/features">For Educators & Tech</Link></li>
              <li><Link href="/create">100% Free Forever</Link></li>
            </ul>
          </div>

          {/* Resources & Legal Col */}
          <div>
            <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '14px' }}>
              Resources & Trust
            </div>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13px', color: '#64748b' }}>
              <li><Link href="/docs">User Documentation</Link></li>
              <li><Link href="/features">Features Overview</Link></li>
              <li><Link href="/terms">Terms of Service</Link></li>
              <li><Link href="/privacy">Privacy Policy</Link></li>
              <li><Link href="/integrations/youtube">YouTube API Disclosure</Link></li>
            </ul>
          </div>

        </div>

        {/* Footer Bottom Bar */}
        <div style={{
          borderTop: '1px solid #e2e8f0',
          padding: '24px 0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: '12px',
          color: '#94a3b8',
          flexWrap: 'wrap',
          gap: '12px'
        }}>
          <div>
            © 2026 TM Cliper. All rights reserved. Built for professional content creators.
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <span>Compliant with YouTube Developer Policies</span>
            <span>•</span>
            <span>GDPR & SOC2 Ready</span>
          </div>
        </div>
      </footer>

    </div>
  );
}
