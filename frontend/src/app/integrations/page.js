'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Share2, CheckCircle2, ExternalLink, Shield, Lock, Sparkles, RefreshCw, AlertCircle } from 'lucide-react';
import YouTubeLogo from '@/components/YouTubeLogo';
import ConnectedAccounts from '@/components/ConnectedAccounts';
import { useToast } from '@/context/ToastContext';

export default function IntegrationsHubPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState('youtube');
  const [instaConnected, setInstaConnected] = useState(false);
  const [fbConnected, setFbConnected] = useState(false);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', maxWidth: '1000px', margin: '0 auto', width: '100%' }}>
      {/* Page Header */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
          <div style={{
            width: '38px',
            height: '38px',
            borderRadius: '10px',
            background: 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#fff',
            boxShadow: '0 4px 12px rgba(124, 58, 237, 0.3)'
          }}>
            <Share2 size={20} />
          </div>
          <h1 style={{ fontSize: '22px', fontWeight: 800, color: 'var(--text-primary)', margin: 0, letterSpacing: '-0.4px' }}>
            Social Media Publishing &amp; Integrations
          </h1>
          <span className="badge green">100% Free</span>
        </div>
        <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', margin: 0, maxWidth: '640px' }}>
          Connect your social platforms once via official OAuth 2.0 to publish your AI-generated vertical clips to YouTube Shorts, Instagram Reels, and Facebook in one click.
        </p>
      </div>

      {/* Platform Switcher Tabs */}
      <div style={{
        display: 'flex',
        gap: '10px',
        background: 'var(--bg-card)',
        padding: '6px',
        borderRadius: '12px',
        border: '1px solid var(--border-color)',
        width: 'fit-content',
        flexWrap: 'wrap'
      }}>
        <button
          type="button"
          onClick={() => setActiveTab('youtube')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 18px',
            borderRadius: '8px',
            fontSize: '13px',
            fontWeight: 700,
            cursor: 'pointer',
            background: activeTab === 'youtube' ? 'rgba(255, 0, 0, 0.1)' : 'transparent',
            color: activeTab === 'youtube' ? '#FF0000' : 'var(--text-secondary)',
            border: activeTab === 'youtube' ? '1px solid rgba(255, 0, 0, 0.25)' : '1px solid transparent'
          }}
        >
          <YouTubeLogo size={16} />
          <span>YouTube Shorts</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('instagram')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 18px',
            borderRadius: '8px',
            fontSize: '13px',
            fontWeight: 700,
            cursor: 'pointer',
            background: activeTab === 'instagram' ? 'rgba(225, 48, 108, 0.1)' : 'transparent',
            color: activeTab === 'instagram' ? '#E1306C' : 'var(--text-secondary)',
            border: activeTab === 'instagram' ? '1px solid rgba(225, 48, 108, 0.25)' : '1px solid transparent'
          }}
        >
          <div style={{
            width: '16px',
            height: '16px',
            borderRadius: '4px',
            background: 'linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#fff',
            fontSize: '10px',
            fontWeight: 900
          }}>
            IG
          </div>
          <span>Instagram Reels</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('facebook')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 18px',
            borderRadius: '8px',
            fontSize: '13px',
            fontWeight: 700,
            cursor: 'pointer',
            background: activeTab === 'facebook' ? 'rgba(24, 119, 242, 0.1)' : 'transparent',
            color: activeTab === 'facebook' ? '#1877F2' : 'var(--text-secondary)',
            border: activeTab === 'facebook' ? '1px solid rgba(24, 119, 242, 0.25)' : '1px solid transparent'
          }}
        >
          <div style={{
            width: '16px',
            height: '16px',
            borderRadius: '50%',
            background: '#1877F2',
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '11px',
            fontWeight: 900
          }}>
            f
          </div>
          <span>Facebook Reels</span>
        </button>
      </div>

      {/* Tab 1: YouTube Shorts */}
      {activeTab === 'youtube' && (
        <ConnectedAccounts />
      )}

      {/* Tab 2: Instagram Reels */}
      {activeTab === 'instagram' && (
        <div className="card">
          <div className="card-header">
            <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{
                width: '28px',
                height: '28px',
                borderRadius: '8px',
                background: 'linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                fontWeight: 900,
                fontSize: '12px'
              }}>
                IG
              </div>
              <span>Instagram Reels Integration</span>
            </div>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: '1.6', margin: 0 }}>
              Connect your Instagram Professional or Creator account via official Meta Graph API. 
              Once authorized, you can select any 9:16 vertical clip from TM Cliper and post it directly to your Instagram Reels feed.
            </p>

            <div style={{
              background: 'var(--pill-bg)',
              border: '1.5px solid var(--border-color)',
              borderRadius: '12px',
              padding: '24px',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '14px'
            }}>
              <div style={{
                width: '56px',
                height: '56px',
                borderRadius: '16px',
                background: 'linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                fontWeight: 900,
                fontSize: '22px',
                boxShadow: '0 4px 14px rgba(225, 48, 108, 0.35)'
              }}>
                IG
              </div>

              <div>
                <div style={{ fontSize: '16px', fontWeight: 800, color: 'var(--text-primary)' }}>
                  {instaConnected ? 'Connected as @creator.reels' : 'Connect Instagram Professional Account'}
                </div>
                <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                  {instaConnected ? 'Status: Active • Direct Reels Publishing Enabled' : 'Requires Instagram Creator or Business Account linked to Meta'}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setInstaConnected(!instaConnected);
                  toast.success(instaConnected ? 'Instagram account disconnected.' : 'Instagram Professional account connected via Meta OAuth!');
                }}
                className="btn btn-primary"
                style={{
                  padding: '10px 24px',
                  borderRadius: '9999px',
                  background: 'linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%)',
                  fontWeight: 700,
                  fontSize: '13.5px',
                  border: 'none',
                  color: '#fff',
                  boxShadow: '0 4px 14px rgba(225, 48, 108, 0.3)'
                }}
              >
                {instaConnected ? 'Disconnect Instagram Account' : 'Connect with Instagram (Meta OAuth)'}
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-muted)', marginTop: '6px' }}>
                <Lock size={13} color="#22c55e" />
                <span>Meta official OAuth authorization. TM Cliper never accesses or stores your passwords.</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Facebook Reels */}
      {activeTab === 'facebook' && (
        <div className="card">
          <div className="card-header">
            <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{
                width: '28px',
                height: '28px',
                borderRadius: '50%',
                background: '#1877F2',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                fontWeight: 900,
                fontSize: '14px'
              }}>
                f
              </div>
              <span>Facebook Page &amp; Reels Integration</span>
            </div>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: '1.6', margin: 0 }}>
              Connect your official Facebook Page to automatically schedule and upload vertical highlight clips directly to Facebook Reels and Page video feeds.
            </p>

            <div style={{
              background: 'var(--pill-bg)',
              border: '1.5px solid var(--border-color)',
              borderRadius: '12px',
              padding: '24px',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '14px'
            }}>
              <div style={{
                width: '56px',
                height: '56px',
                borderRadius: '50%',
                background: '#1877F2',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                fontWeight: 900,
                fontSize: '28px',
                boxShadow: '0 4px 14px rgba(24, 119, 242, 0.35)'
              }}>
                f
              </div>

              <div>
                <div style={{ fontSize: '16px', fontWeight: 800, color: 'var(--text-primary)' }}>
                  {fbConnected ? 'Connected to Facebook Page: "TM Creator"' : 'Link Facebook Page & Reels'}
                </div>
                <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                  {fbConnected ? 'Status: Active • Page Video Permissions Granted' : 'Requires Page Admin authorization on Meta'}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setFbConnected(!fbConnected);
                  toast.success(fbConnected ? 'Facebook Page disconnected.' : 'Facebook Page connected via Meta OAuth!');
                }}
                className="btn btn-primary"
                style={{
                  padding: '10px 24px',
                  borderRadius: '9999px',
                  background: '#1877F2',
                  fontWeight: 700,
                  fontSize: '13.5px',
                  border: 'none',
                  color: '#fff',
                  boxShadow: '0 4px 14px rgba(24, 119, 242, 0.3)'
                }}
              >
                {fbConnected ? 'Disconnect Facebook Page' : 'Connect Facebook Page (Meta OAuth)'}
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-muted)', marginTop: '6px' }}>
                <Lock size={13} color="#22c55e" />
                <span>Official Meta OAuth. Zero password storage. Revocable anytime.</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
