'use client';

import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, AlertTriangle, Trash2, RefreshCw, Lock, Info } from 'lucide-react';
import ConfirmModal from '@/components/ConfirmModal';
import YouTubeLogo from '@/components/YouTubeLogo';
import { api } from '@/utils/api';
import { useToast } from '@/context/ToastContext';

export default function ConnectedAccounts() {
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState('');
  const [accounts, setAccounts] = useState([]);
  const [platformMeta, setPlatformMeta] = useState({});
  const [feedback, setFeedback] = useState(null);
  const [disconnectTarget, setDisconnectTarget] = useState(null);

  const loadAccounts = async () => {
    setLoading(true);
    try {
      const res = await api.getSocialAccounts();
      setAccounts(res?.accounts || []);
      setPlatformMeta(res?.platforms || {});
    } catch (err) {
      toast.error(err.message || 'Failed to load connected accounts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAccounts();
    const status = searchParams.get('status');
    const channel = searchParams.get('channel');
    const message = searchParams.get('message');
    if (status === 'connected') {
      setFeedback({ type: 'success', text: `Connected ${channel || 'account'} to this session.` });
    } else if (status === 'error') {
      setFeedback({ type: 'error', text: message || 'Authorization failed.' });
    }
  }, [searchParams]);

  const handleConnect = async (platform) => {
    setConnecting(platform);
    try {
      const res = await api.connectSocialPlatform(platform);
      if (res?.status === 'success' && res.auth_url) {
        window.location.href = res.auth_url;
        return;
      }
      setFeedback({
        type: 'warning',
        text: res?.message || `${platform} OAuth is not configured on this server yet.`,
      });
    } catch (err) {
      toast.error(err.message || `Failed to start ${platform} connection.`);
    } finally {
      setConnecting('');
    }
  };

  const handleConfirmDisconnect = async () => {
    if (!disconnectTarget) return;
    try {
      await api.disconnectSocialAccount(disconnectTarget.id);
      setAccounts((prev) => prev.filter((a) => a.id !== disconnectTarget.id));
      toast.success(`Disconnected ${disconnectTarget.provider}.`);
    } catch (err) {
      toast.error(err.message || 'Failed to disconnect account.');
    } finally {
      setDisconnectTarget(null);
    }
  };

  const byProvider = Object.fromEntries(accounts.map((a) => [a.provider, a]));

  const PLATFORMS = [
    {
      id: 'youtube',
      name: 'YouTube',
      desc: 'Publish clips as YouTube Shorts or standard videos via official Google OAuth 2.0.',
      accent: '#ff0000',
      icon: <YouTubeLogo size={22} />,
    },
    {
      id: 'instagram',
      name: 'Instagram Reels',
      desc: 'Publish supported Reels via Meta Graph API (requires Professional account linked to a Facebook Page).',
      accent: '#e1306c',
      icon: (
        <div style={{ width: '24px', height: '24px', borderRadius: '6px', background: '#e1306c', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '11px' }}>
          IG
        </div>
      ),
    },
    {
      id: 'facebook',
      name: 'Facebook Pages',
      desc: 'Publish videos directly to authorized Facebook Pages via Meta Graph API.',
      accent: '#1877f2',
      icon: (
        <div style={{ width: '24px', height: '24px', borderRadius: '6px', background: '#1877f2', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '14px' }}>
          f
        </div>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {feedback && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: '6px',
            border: `1.5px solid ${feedback.type === 'success' ? '#22c55e' : feedback.type === 'warning' ? '#f59e0b' : '#ef4444'}`,
            background:
              feedback.type === 'success'
                ? 'rgba(34, 197, 94, 0.08)'
                : feedback.type === 'warning'
                ? 'rgba(245, 158, 11, 0.08)'
                : 'rgba(239, 68, 68, 0.08)',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            fontSize: '13px',
            fontWeight: 600,
          }}
        >
          {feedback.type === 'success' ? <CheckCircle2 size={16} color="#22c55e" /> : <AlertTriangle size={16} color={feedback.type === 'warning' ? '#f59e0b' : '#ef4444'} />}
          <span style={{ flex: 1 }}>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)}>×</button>
        </div>
      )}

      {loading ? (
        <div className="card" style={{ padding: '36px', textAlign: 'center', color: 'var(--text-secondary)' }}>
          <RefreshCw size={22} className="spin" />
          <div style={{ marginTop: '8px' }}>Loading connected accounts...</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {PLATFORMS.map((p) => {
            const acc = byProvider[p.id];
            const meta = platformMeta[p.id] || {};
            const configured = meta.configured !== false;

            return (
              <div key={p.id} className="card">
                <div className="card-header">
                  <div className="card-title">
                    {p.icon}
                    <span>{p.name}</span>
                  </div>
                  <span className={`badge ${acc ? 'green' : configured ? 'amber' : 'red'}`}>
                    {acc ? 'Connected' : configured ? 'Not Connected' : 'Setup Required'}
                  </span>
                </div>

                <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>{p.desc}</p>

                  {acc ? (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '12px',
                        padding: '12px 14px',
                        borderRadius: '6px',
                        border: '1.5px solid var(--border-color)',
                        background: 'var(--pill-bg)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        {acc.channel_thumbnail && (
                          <img
                            src={acc.channel_thumbnail}
                            alt={acc.channel_title}
                            style={{ width: '42px', height: '42px', borderRadius: '6px', objectFit: 'cover' }}
                          />
                        )}
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '14px' }}>{acc.channel_title || p.name}</div>
                          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                            {acc.channel_handle || acc.channel_id}
                            {acc.pages?.length > 0 ? ` • ${acc.pages.length} Page(s)` : ''}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setDisconnectTarget(acc)}
                        className="btn btn-danger btn-sm"
                      >
                        <Trash2 size={13} /> Disconnect
                      </button>
                    </div>
                  ) : (
                    <>
                      {!configured && (
                        <div
                          style={{
                            padding: '10px 12px',
                            borderRadius: '6px',
                            border: '1.5px solid #f59e0b',
                            background: 'rgba(245, 158, 11, 0.08)',
                            fontSize: '12px',
                            color: 'var(--text-secondary)',
                            display: 'flex',
                            gap: '8px',
                          }}
                        >
                          <Info size={15} color="#f59e0b" style={{ flexShrink: 0, marginTop: '2px' }} />
                          <div>
                            <strong>Missing Server Configuration:</strong>{' '}
                            {meta.required_env?.length
                              ? `Configure ${meta.required_env.join(', ')} in backend/.env.`
                              : 'OAuth credentials not configured.'}{' '}
                            {meta.eligibility || ''}
                          </div>
                        </div>
                      )}

                      {configured && meta.eligibility && (
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{meta.eligibility}</div>
                      )}

                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-muted)' }}>
                          <Lock size={13} color="#22c55e" />
                          <span>OAuth tokens are encrypted at rest and scoped to this session only.</span>
                        </div>

                        <button
                          type="button"
                          disabled={!configured || connecting === p.id}
                          onClick={() => handleConnect(p.id)}
                          className="btn btn-sm"
                          style={{
                            background: configured ? p.accent : 'var(--pill-bg)',
                            color: configured ? '#ffffff' : 'var(--text-muted)',
                            fontWeight: 700,
                            cursor: configured ? 'pointer' : 'not-allowed',
                          }}
                        >
                          {connecting === p.id ? 'Redirecting...' : `Connect ${p.name}`}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(disconnectTarget)}
        onClose={() => setDisconnectTarget(null)}
        onConfirm={handleConfirmDisconnect}
        title="Disconnect Account?"
        description="This removes the encrypted OAuth token from your current session."
        confirmText="Disconnect"
        variant="danger"
      />
    </div>
  );
}
