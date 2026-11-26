'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import Sidebar from '@/components/Sidebar';
import Header from '@/components/Header';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ToastProvider } from '@/context/ToastContext';
import { Sparkles, Menu, X, Play, Home, Crown, HelpCircle, User } from 'lucide-react';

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
          borderBottom: '1px solid rgba(124, 58, 237, 0.1)', 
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
              borderRadius: '11px', 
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

          {/* Desktop Navigation Links (Center Pills) */}
          <nav className="desktop-nav" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Link href="/" style={{ 
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '13.5px', 
              fontWeight: 700, 
              color: pathname === '/' ? '#ffffff' : '#475569',
              background: pathname === '/' ? 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)' : 'transparent',
              padding: '7px 18px',
              borderRadius: '9999px',
              boxShadow: pathname === '/' ? '0 4px 12px rgba(124, 58, 237, 0.25)' : 'none',
              transition: 'all 0.2s ease'
            }}>
              <span>🏠 Home</span>
            </Link>
            <Link href="/create" style={{ 
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '13.5px', 
              fontWeight: 600, 
              color: pathname === '/create' ? '#7c3aed' : '#475569',
              background: pathname === '/create' ? 'rgba(124, 58, 237, 0.08)' : 'transparent',
              padding: '7px 16px',
              borderRadius: '9999px',
              transition: 'all 0.2s ease'
            }}>
              <span>⚡ Generate Clips</span>
            </Link>
            <Link href="/dashboard" style={{ 
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '13.5px', 
              fontWeight: 600, 
              color: pathname === '/dashboard' ? '#7c3aed' : '#475569',
              background: pathname === '/dashboard' ? 'rgba(124, 58, 237, 0.08)' : 'transparent',
              padding: '7px 16px',
              borderRadius: '9999px',
              transition: 'all 0.2s ease'
            }}>
              <span>📊 Dashboard</span>
            </Link>
            <Link href="/clip-library" style={{ 
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '13.5px', 
              fontWeight: 600, 
              color: pathname === '/clip-library' ? '#7c3aed' : '#475569',
              background: pathname === '/clip-library' ? 'rgba(124, 58, 237, 0.08)' : 'transparent',
              padding: '7px 16px',
              borderRadius: '9999px',
              transition: 'all 0.2s ease'
            }}>
              <span>📁 My Clips</span>
            </Link>
            <Link href="/docs" style={{ 
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '13.5px', 
              fontWeight: 600, 
              color: pathname === '/docs' ? '#7c3aed' : '#475569',
              background: pathname === '/docs' ? 'rgba(124, 58, 237, 0.08)' : 'transparent',
              padding: '7px 16px',
              borderRadius: '9999px',
              transition: 'all 0.2s ease'
            }}>
              <span>❓ Help</span>
            </Link>
          </nav>

          {/* Right Action Button: 100% Free Access */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Link href="/create" style={{
              padding: '9px 22px',
              fontWeight: 700,
              borderRadius: '9999px',
              background: 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)',
              color: '#ffffff',
              fontSize: '13.5px',
              boxShadow: '0 4px 14px rgba(124, 58, 237, 0.3)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              transition: 'transform 0.15s ease'
            }}>
              <Sparkles size={15} />
              <span>Launch Studio Free ➔</span>
            </Link>

            {/* Mobile Nav Hamburger */}
            <button 
              onClick={() => setIsMobileNavOpen(!isMobileNavOpen)} 
              className="mobile-menu-btn"
              style={{ display: 'none', padding: '8px', color: '#0f172a', border: '1px solid rgba(124, 58, 237, 0.2)', borderRadius: '8px', background: 'rgba(124, 58, 237, 0.05)', cursor: 'pointer' }}
              aria-label="Toggle Navigation"
            >
              {isMobileNavOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </header>

        {/* Mobile Nav Drawer */}
        {isMobileNavOpen && (
          <div style={{
            background: 'var(--bg-card)',
            borderBottom: '1.5px solid var(--border-color)',
            padding: '16px 24px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            position: 'sticky',
            top: '74px',
            zIndex: 99,
            boxShadow: 'var(--card-shadow)'
          }}>
            <Link href="/" onClick={() => setIsMobileNavOpen(false)} style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', padding: '6px 0' }}>Home</Link>
            <Link href="/create" onClick={() => setIsMobileNavOpen(false)} style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', padding: '6px 0' }}>Generate Clips (Free)</Link>
            <Link href="/dashboard" onClick={() => setIsMobileNavOpen(false)} style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', padding: '6px 0' }}>Dashboard</Link>
            <Link href="/clip-library" onClick={() => setIsMobileNavOpen(false)} style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', padding: '6px 0' }}>My Clips</Link>
            <Link href="/docs" onClick={() => setIsMobileNavOpen(false)} style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', padding: '6px 0' }}>User Guide & Docs</Link>
          </div>
        )}

        <main style={{ flex: 1 }}>
          {children}
        </main>
      </div>
    );
  }

        {/* Mobile Nav Drawer */}
        {isMobileNavOpen && (
          <div style={{
            background: 'var(--bg-card)',
            borderBottom: '1.5px solid var(--border-color)',
            padding: '16px 24px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            position: 'sticky',
            top: '70px',
            zIndex: 99,
            boxShadow: 'var(--card-shadow)'
          }}>
            <Link href="/" onClick={() => setIsMobileNavOpen(false)} style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', padding: '6px 0' }}>Home</Link>
            <Link href="/features" onClick={() => setIsMobileNavOpen(false)} style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', padding: '6px 0' }}>Features</Link>
            <Link href="/pricing" onClick={() => setIsMobileNavOpen(false)} style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', padding: '6px 0' }}>Free Access ($0)</Link>
            <Link href="/docs" onClick={() => setIsMobileNavOpen(false)} style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', padding: '6px 0' }}>User Guide & Docs</Link>
            <hr style={{ border: 'none', borderTop: '1.5px solid var(--border-color)', margin: '4px 0' }} />
            {!isAuthenticated ? (
              <div style={{ display: 'flex', gap: '10px', paddingTop: '4px' }}>
                <Link href="/login" onClick={() => setIsMobileNavOpen(false)} className="btn btn-secondary btn-sm" style={{ flex: 1, justifyContent: 'center' }}>Sign in</Link>
                <Link href="/register" onClick={() => setIsMobileNavOpen(false)} className="btn btn-primary btn-sm" style={{ flex: 1, justifyContent: 'center' }}>Sign up Free</Link>
              </div>
            ) : (
              <Link href="/dashboard" onClick={() => setIsMobileNavOpen(false)} className="btn btn-primary btn-sm" style={{ justifyContent: 'center' }}>Dashboard ➔</Link>
            )}
          </div>
        )}

        <main style={{ flex: 1 }}>
          {children}
        </main>
      </div>
    );
  }

  // Protected SaaS App Dashboard Layout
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
