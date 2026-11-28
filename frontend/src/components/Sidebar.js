'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Scissors, Film, FolderKanban, Share2, Settings, X, Play } from 'lucide-react';

export default function Sidebar({ isOpen, onClose }) {
  const pathname = usePathname();

  const navItems = [
    { name: 'Workspace', href: '/', icon: Scissors },
    { name: 'Clip Library', href: '/clip-library', icon: Film },
    { name: 'Projects', href: '/projects', icon: FolderKanban },
    { name: 'Connected Accounts', href: '/integrations', icon: Share2 },
    { name: 'Settings', href: '/settings', icon: Settings },
  ];

  const isNavActive = (href) => {
    if (href === '/') {
      return pathname === '/' || pathname === '/workspace' || pathname === '/create';
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <>
      {isOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onClose}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.5)',
            zIndex: 998,
          }}
        />
      )}

      <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
        <div className="sidebar-header" style={{ justifyContent: 'space-between' }}>
          <Link href="/" onClick={onClose} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '6px',
                background: '#7c3aed',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Play size={16} fill="#ffffff" color="#ffffff" />
            </div>
            <div>
              <div style={{ fontSize: '15px', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.3px' }}>
                TM CLIPPER
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>
                Video Clipping Studio
              </div>
            </div>
          </Link>

          <button
            onClick={onClose}
            className="mobile-close-btn"
            style={{ display: 'none', padding: '6px', color: 'var(--text-secondary)' }}
            aria-label="Close Sidebar"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="nav-menu">
          <div className="nav-label">Studio</div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={`nav-item ${active ? 'active' : ''}`}
                style={{
                  background: active ? 'rgba(124, 58, 237, 0.1)' : 'transparent',
                  color: active ? '#7c3aed' : 'var(--text-secondary)',
                  border: active ? '1.5px solid rgba(124, 58, 237, 0.45)' : '1.5px solid transparent',
                  fontWeight: active ? 700 : 500,
                }}
              >
                <Icon size={16} color={active ? '#7c3aed' : 'var(--text-muted)'} />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', fontWeight: 600 }}>
            Free to use • No login required
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
            Private isolated browser session
          </div>
        </div>
      </aside>
    </>
  );
}
