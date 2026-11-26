'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function BillingPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/dashboard');
  }, [router]);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc' }}>
      <div style={{ fontSize: '14px', color: '#64748b', fontWeight: 600 }}>
        TM Cliper has no billing or subscriptions. Redirecting to Dashboard...
      </div>
    </div>
  );
}
