'use client';

import { X, AlertTriangle, AlertCircle, Info, Trash2, Check } from 'lucide-react';

export default function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title = 'Are you sure?',
  description = 'This action cannot be undone.',
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  variant = 'primary', // 'danger' | 'warning' | 'primary'
  loading = false
}) {
  if (!isOpen) return null;

  const isDanger = variant === 'danger';
  const isWarning = variant === 'warning';

  const confirmBg = isDanger
    ? '#ef4444'
    : isWarning
    ? '#f59e0b'
    : 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)';

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 999999,
        background: 'rgba(15, 23, 42, 0.65)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px'
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '440px',
          background: 'var(--bg-card, #ffffff)',
          border: '1.5px solid var(--border-color, #e2e8f0)',
          borderRadius: '20px',
          padding: '24px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
          animation: 'scaleIn 0.2s ease-out'
        }}
      >
        {/* Header with Icon and Close */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                background: isDanger
                  ? 'rgba(239, 68, 68, 0.12)'
                  : isWarning
                  ? 'rgba(245, 158, 11, 0.12)'
                  : 'rgba(124, 58, 237, 0.12)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: isDanger ? '#ef4444' : isWarning ? '#f59e0b' : '#7c3aed'
              }}
            >
              {isDanger ? <Trash2 size={20} /> : isWarning ? <AlertTriangle size={20} /> : <AlertCircle size={20} />}
            </div>
            <h3 style={{ fontSize: '17px', fontWeight: 800, color: 'var(--text-primary, #0f172a)', margin: 0, letterSpacing: '-0.3px' }}>
              {title}
            </h3>
          </div>

          <button
            onClick={onClose}
            style={{
              padding: '6px',
              borderRadius: '8px',
              color: 'var(--text-secondary, #64748b)',
              background: 'transparent',
              border: 'none',
              cursor: 'pointer'
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Description */}
        <p style={{ fontSize: '13.5px', color: 'var(--text-secondary, #475569)', lineHeight: '1.5', margin: 0 }}>
          {description}
        </p>

        {/* Action Buttons */}
        <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '8px' }}>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            style={{
              padding: '9px 18px',
              borderRadius: '9999px',
              background: 'var(--pill-bg, #f1f5f9)',
              border: '1px solid var(--border-color, #cbd5e1)',
              color: 'var(--text-primary, #0f172a)',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            {cancelText}
          </button>

          <button
            type="button"
            onClick={() => {
              onConfirm();
            }}
            disabled={loading}
            style={{
              padding: '9px 20px',
              borderRadius: '9999px',
              background: confirmBg,
              border: 'none',
              color: '#ffffff',
              fontSize: '13px',
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: isDanger ? '0 4px 12px rgba(239, 68, 68, 0.35)' : '0 4px 12px rgba(124, 58, 237, 0.35)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            {loading ? 'Processing...' : confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
