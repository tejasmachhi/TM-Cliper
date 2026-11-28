'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import Sidebar from '@/components/Sidebar';
import Header from '@/components/Header';
import { SessionProvider } from '@/context/SessionContext';
import { ToastProvider } from '@/context/ToastContext';

const REDIRECT_LEGACY_ROUTES = ['/login', '/register', '/forgot-password', '/pricing', '/billing', '/admin', '/usage'];

function AppShellInner({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => {
    setIsSidebarOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (REDIRECT_LEGACY_ROUTES.includes(pathname)) {
      router.replace('/');
    }
  }, [pathname, router]);

  return (
    <div className="app-container">
      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
      <div className="main-content">
        <Header onMenuToggle={() => setIsSidebarOpen((prev) => !prev)} />
        <main className="content-body">{children}</main>
      </div>
    </div>
  );
}

export default function AppShell({ children }) {
  return (
    <SessionProvider>
      <ToastProvider>
        <AppShellInner>{children}</AppShellInner>
      </ToastProvider>
    </SessionProvider>
  );
}
