'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import Sidebar from '@/components/Sidebar';
import Header from '@/components/Header';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ToastProvider } from '@/context/ToastContext';
import { Sparkles, Menu, X, Play, Home, Crown, HelpCircle, User, Zap, LayoutDashboard, Film } from 'lucide-react';

const PUBLIC_ROUTES = ['/', '/features', '/docs'];

function AppShellInner({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useAuth();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  // Close sidebar and mobile nav on route change
  useEffect(() => {
    setIsSidebarOpen(false);
    setIsMobileNavOpen(false);
  }, [pathname]);

  // Clean redirects for legacy auth/pricing routes to seamless free experience
  useEffect(() => {
    if (pathname === '/login' || pathname === '/register' || pathname === '/forgot-password' || pathname === '/pricing' || pathname === '/billing') {
      router.replace('/create');
    }
  }, [pathname, router]);

  // If on public marketing pages (/ or /features or /docs when viewed standalone)
  if (pathname === '/' || pathname === '/features') {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg-primary)', color: 'var(--text-primary)', display: 'flex', flexDirection: 'column' }}>
        {/* Public SaaS Navigation Header */}
        <header style={{ 
          height: '74px', 
          borderBottom: '1.5px solid rgba(124, 58, 237, 0.35)', 
          background: '#ffffff',
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between',
          padding: '0 32px',
          position: 'sticky',
          top: 0,
          zIndex: 100,
          boxShadow: '0 2px 10px rgba(0, 0, 0, 0.03)'
        }}>
          {/* Brand Logo */}
          <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: '10px', textDecoration: 'none' }}>
            <div style={{ 
              width: '38px', 
              height: '38px', 
              borderRadius: '6px', 
              background: 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)', 
              color: '#ffffff', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(124, 58, 237, 0.35)'
            }}>
              <Play size={18} fill="#ffffff" color="#ffffff" style={{ marginLeft: '2px' }} />
            </div>
            <div style={{ fontSize: '20px', fontWeight: 900, color: '#0f172a', letterSpacing: '-0.5px' }}>
              TM <span style={{ color: '#7c3aed' }}>Cliper</span>
            </div>
          </Link>

          {/* Right Action Button: 100% Free Access */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Link href="/create" style={{
              padding: '9px 24px',
              fontWeight: 700,
              borderRadius: '6px',
              background: 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)',
              color: '#ffffff',
              fontSize: '13.5px',
              boxShadow: '0 4px 14px rgba(124, 58, 237, 0.3)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              transition: 'transform 0.15s ease',
              textDecoration: 'none'
            }}>
              <Sparkles size={15} />
              <span>Launch Studio Free ➔</span>
            </Link>
          </div>
        </header>

        <main style={{ flex: 1 }}>
          {children}
        </main>
      </div>
    );
  }

  // SaaS App Layout (Dashboard, Create, Projects, Clip Library, Integrations, Docs)
  return (
    <div className="app-container">
      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
      <div className="main-content">
        <Header onMenuToggle={() => setIsSidebarOpen(!isSidebarOpen)} />
        <main className="content-body">
          {children}
        </main>
      </div>
    </div>
  );
}

export default function AppShell({ children }) {
  return (
    <AuthProvider>
      <ToastProvider>
        <AppShellInner>
          {children}
        </AppShellInner>
      </ToastProvider>
    </AuthProvider>
  );
}
