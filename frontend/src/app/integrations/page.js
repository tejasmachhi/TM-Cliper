'use client';

import { Suspense } from 'react';
import { Share2 } from 'lucide-react';
import ConnectedAccounts from '@/components/ConnectedAccounts';

export default function IntegrationsPage() {
  return (
    <div style={{ maxWidth: '920px', margin: '0 auto', width: '100%', display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Share2 size={20} color="#7c3aed" />
          <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 800 }}>Connected Accounts (Optional)</h2>
        </div>
        <p style={{ margin: '4px 0 0', fontSize: '13px', color: 'var(--text-secondary)' }}>
          Connecting social accounts is completely optional. Connect YouTube, Instagram, or Facebook if you want to publish directly from TM Clipper.
        </p>
      </div>

      <Suspense fallback={<div className="card" style={{ padding: '24px' }}>Loading accounts...</div>}>
        <ConnectedAccounts />
      </Suspense>
    </div>
  );
}
