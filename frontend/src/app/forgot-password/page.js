'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function ForgotPasswordPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/create');
  }, [router]);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc' }}>
      <div style={{ fontSize: '14px', color: '#64748b', fontWeight: 600 }}>
        Redirecting to TM Cliper Studio...
      </div>
    </div>
  );
}
