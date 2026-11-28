'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Sparkles, Sun, Moon, BookOpen, User, LogOut, Menu, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export default function Header({ onMenuToggle }) {
  const { user, logout, isAuthenticated } = useAuth();
  const [theme, setTheme] = useState('light');

  useEffect(() => {
    const savedTheme = localStorage.getItem('clipgenius_theme') || 'light';
    setTheme(savedTheme);
    document.documentElement.setAttribute('data-theme', savedTheme);
  }, []);

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    document.documentElement.setAttribute('data-theme', nextTheme);
    localStorage.setItem('clipgenius_theme', nextTheme);
  };

  const displayName = user
    ? (user.name ? user.name.replace('ClipGenius', 'TM Cliper') : user.email)
    : 'Creator';

  return (
    <header className="top-header" style={{
      height: '64px',
      background: 'var(--header-bg)',
      borderBottom: '1.5px solid var(--border-color)',
      padding: '0 20px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      position: 'sticky',
      top: 0,
      zIndex: 90
    }}>
      <div className="header-left" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        {/* Mobile Hamburger Menu Toggle */}
        <button
          onClick={onMenuToggle}
          className="mobile-menu-btn"
          style={{
            display: 'none',
            padding: '8px',
            borderRadius: '6px',
            border: '1.5px solid var(--border-color)',
            background: 'var(--pill-bg)',
            color: 'var(--text-primary)',
            cursor: 'pointer'
          }}
          aria-label="Toggle Navigation Menu"
        >
          <Menu size={18} />
        </button>

        <h1 className="page-title" style={{ fontSize: '16px', fontWeight: 800, color: 'var(--text-primary)', margin: 0, letterSpacing: '-0.3px' }}>
          TM Cliper Studio
        </h1>

        <span className="badge green desktop-only" style={{ display: 'inline-flex', fontSize: '10px', padding: '2px 8px', borderRadius: '6px' }}>
          100% Free Beta
        </span>
      </div>

      <div className="header-right" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        {/* User Guide Link */}
        <Link
          href="/docs"
          className="system-pill desktop-only"
          style={{
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '6px 12px',
            borderRadius: '6px',
            border: '1.5px solid var(--border-color)',
            background: 'var(--pill-bg)',
            fontSize: '12px',
            fontWeight: 600,
            color: 'var(--text-primary)',
            textDecoration: 'none'
          }}
          title="Open User Guide & Documentation"
        >
          <BookOpen size={14} color="#2563eb" />
          <span>Docs</span>
        </Link>

        {/* Engine Status */}
        <div className="system-pill desktop-only" style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          padding: '6px 12px',
          borderRadius: '6px',
          border: '1.5px solid var(--border-color)',
          background: 'var(--pill-bg)',
          fontSize: '12px',
          color: 'var(--text-secondary)'
        }}>
          <Sparkles size={13} color="#2563eb" />
          <span>Engine: <strong style={{ color: 'var(--text-primary)' }}>Universal AI</strong></span>
        </div>

        {/* Direct Free Action Button */}
        <Link
          href="/create"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '6px 14px',
            borderRadius: '6px',
            background: 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)',
            color: '#ffffff',
            fontWeight: 700,
            fontSize: '12px',
            boxShadow: '0 2px 8px rgba(124, 58, 237, 0.25)',
            textDecoration: 'none'
          }}
        >
          <Sparkles size={13} />
          <span>Generate Clips (Free)</span>
        </Link>

        {/* Theme Toggle Button */}
        <button
          onClick={toggleTheme}
          style={{
            cursor: 'pointer',
            padding: '7px 10px',
            background: 'var(--pill-bg)',
            border: '1.5px solid var(--border-color)',
            borderRadius: '6px',
            color: 'var(--text-primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
        >
          {theme === 'dark' ? (
            <Sun size={15} color="#fbbf24" />
          ) : (
            <Moon size={15} color="#475569" />
          )}
        </button>
      </div>
    </header>
  );
}
