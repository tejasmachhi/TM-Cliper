'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Sun, Moon, Menu, PlusCircle, Share2 } from 'lucide-react';

const PAGE_TITLES = {
  '/': 'Video Workspace',
  '/workspace': 'Video Workspace',
  '/create': 'Video Workspace',
  '/clip-library': 'Clip Library',
  '/projects': 'Projects',
  '/integrations': 'Connected Accounts',
  '/integrations/youtube': 'YouTube Connection',
  '/settings': 'Studio Settings',
};

export default function Header({ onMenuToggle }) {
  const pathname = usePathname();
  const [theme, setTheme] = useState('light');

  useEffect(() => {
    const savedTheme = localStorage.getItem('tmclipper_theme') || 'light';
    setTheme(savedTheme);
    document.documentElement.setAttribute('data-theme', savedTheme);
  }, []);

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    document.documentElement.setAttribute('data-theme', nextTheme);
    localStorage.setItem('tmclipper_theme', nextTheme);
  };

  const title = PAGE_TITLES[pathname] || 'TM Clipper';

  return (
    <header className="top-header">
      <div className="header-left">
        <button
          onClick={onMenuToggle}
          className="mobile-menu-btn"
          style={{
            display: 'none',
            padding: '7px',
            borderRadius: '6px',
            border: '1.5px solid var(--border-color)',
            background: 'var(--pill-bg)',
            color: 'var(--text-primary)',
          }}
          aria-label="Toggle Navigation Menu"
        >
          <Menu size={18} />
        </button>

        <h1 className="page-title" style={{ fontSize: '16px', fontWeight: 800, margin: 0 }}>
          {title}
        </h1>
      </div>

      <div className="header-right">
        <Link href="/integrations" className="btn btn-secondary btn-sm desktop-only">
          <Share2 size={14} />
          <span>Connected Accounts</span>
        </Link>

        <Link
          href="/"
          className="btn btn-sm"
          style={{
            background: '#7c3aed',
            color: '#ffffff',
            fontWeight: 700,
          }}
        >
          <PlusCircle size={14} />
          <span>New Video</span>
        </Link>

        <button
          onClick={toggleTheme}
          className="btn btn-secondary btn-sm"
          style={{ padding: '7px 10px' }}
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? <Sun size={15} color="#f59e0b" /> : <Moon size={15} />}
        </button>
      </div>
    </header>
  );
}
