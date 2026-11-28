'use client';

import { Suspense } from 'react';
import ConnectedAccounts from '@/components/ConnectedAccounts';
import YouTubeLogo from '@/components/YouTubeLogo';

export default function YouTubeIntegrationPage() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '900px', margin: '0 auto', width: '100%' }}>
      <div>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
          <YouTubeLogo size={22} />
          <h2 style={{ fontSize: '20px', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
            YouTube Channel Integration
          </h2>
        </div>
        <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>
          Connect your authorized YouTube channel to publish clips directly to YouTube Shorts or standard videos.
        </p>
      </div>

      <Suspense fallback={<div className="card" style={{ padding: '24px' }}>Loading YouTube status...</div>}>
        <ConnectedAccounts />
      </Suspense>
    </div>
  );
}
