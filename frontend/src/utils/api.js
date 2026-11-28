const LOCAL_API = '/api';
const DIRECT_BACKEND = 'http://127.0.0.1:8000/api';
const TUNNEL_API = 'https://ricky-configuration-folks-cities.trycloudflare.com/api';

export function getPreferredBaseUrl() {
  if (typeof window !== 'undefined') {
    // If running on localhost or 127.0.0.1, use relative '/api' (proxied by Next.js to backend)
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      return LOCAL_API;
    }
    // If running on remote HTTPS (e.g. Vercel)
    if (window.location.protocol === 'https:' || window.location.hostname.includes('vercel.app')) {
      return process.env.NEXT_PUBLIC_API_URL || TUNNEL_API;
    }
  }
  return LOCAL_API;
}

export function getMediaUrl(path) {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) {
    if (typeof window !== 'undefined' && window.location.protocol === 'https:' && path.includes('trycloudflare.com')) {
      return path.replace('http://', 'https://');
    }
    if (typeof window !== 'undefined' && window.location.protocol === 'https:' && path.includes('127.0.0.1:8000')) {
      return path.replace('http://127.0.0.1:8000', TUNNEL_API.replace('/api', ''));
    }
    return path;
  }
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    return cleanPath;
  }
  return `${TUNNEL_API.replace(/\/api\/?$/, '')}${cleanPath}`;
}

export async function fetchApi(endpoint, options = {}) {
  const preferredBase = getPreferredBaseUrl();
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const primaryUrl = `${preferredBase}${cleanEndpoint}`;

  // Fallbacks: if relative '/api' fails, try direct backend or tunnel
  const fallbacks = [
    preferredBase !== DIRECT_BACKEND ? `${DIRECT_BACKEND}${cleanEndpoint}` : null,
    preferredBase !== TUNNEL_API ? `${TUNNEL_API}${cleanEndpoint}` : null,
  ].filter(Boolean);

  let token = null;
  if (typeof window !== 'undefined') {
    token = localStorage.getItem('clipgenius_token');
  }

  const reqOptions = {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  };

  try {
    const res = await fetch(primaryUrl, reqOptions);
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || `Request failed with status ${res.status}`);
    }
    return await res.json();
  } catch (error) {
    // If primary network fetch failed, attempt fallback URLs sequentially
    for (const fbUrl of fallbacks) {
      try {
        const fallbackRes = await fetch(fbUrl, reqOptions);
        if (fallbackRes.ok) {
          return await fallbackRes.json();
        }
      } catch (_) {
        // try next fallback
      }
    }
    console.error(`API Error on ${endpoint}:`, error.message);
    throw error;
  }
}

export const api = {
  getMediaUrl,
  // System & Health
  getSystemStatus: () => fetchApi('/system/status'),
  getSettings: () => fetchApi('/settings'),
  updateSettings: (data) => fetchApi('/settings', { method: 'POST', body: JSON.stringify(data) }),

  // Auth
  login: (data) => fetchApi('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
  register: (data) => fetchApi('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
  forgotPassword: (data) => fetchApi('/auth/forgot-password', { method: 'POST', body: JSON.stringify(data) }),
  getMe: () => fetchApi('/auth/me'),

  // YouTube Preview & Integration
  previewYoutube: (url) => fetchApi('/youtube/preview', { method: 'POST', body: JSON.stringify({ url }) }),
  getYouTubeStatus: () => fetchApi('/youtube/status'),
  getYouTubeConnect: () => fetchApi('/youtube/connect'),
  getYouTubeChannel: () => fetchApi('/youtube/channel'),
  disconnectYouTubeAccount: () => fetchApi('/youtube/disconnect', { method: 'DELETE' }),
  updateYouTubePreferences: (data) => fetchApi('/youtube/preferences', { method: 'POST', body: JSON.stringify(data) }),
  uploadClipToYouTube: (data) => fetchApi('/youtube/upload', { method: 'POST', body: JSON.stringify(data) }),

  // Legacy aliases
  getYouTubeIntegration: () => fetchApi('/youtube/status'),
  connectYouTube: () => fetchApi('/youtube/connect'),
  disconnectYouTube: () => fetchApi('/youtube/disconnect', { method: 'DELETE' }),
  publishToYouTube: (data) => fetchApi('/youtube/upload', { method: 'POST', body: JSON.stringify(data) }),

  // Projects
  getProjects: () => fetchApi('/projects'),
  getProject: (projectId) => fetchApi(`/projects/${projectId}`),
  createProject: (data) => fetchApi('/projects/create', { method: 'POST', body: JSON.stringify(data) }),
  renameProject: (projectId, project_name) => fetchApi(`/projects/${projectId}`, { method: 'PATCH', body: JSON.stringify({ project_name }) }),
  deleteProject: (projectId) => fetchApi(`/projects/${projectId}`, { method: 'DELETE' }),
  uploadProject: (formData) => {
    let token = null;
    if (typeof window !== 'undefined') token = localStorage.getItem('clipgenius_token');
    return fetch(`${getPreferredBaseUrl()}/projects/upload`, {
      method: 'POST',
      headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      body: formData,
    }).then(res => res.json());
  },
  getProjectZipUrl: (projectId) => `${getPreferredBaseUrl()}/projects/${projectId}/zip`,

  // Clips
  getClips: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return fetchApi(`/clips${q ? `?${q}` : ''}`);
  },
  getClip: (clipId) => fetchApi(`/clips/${clipId}`),
  deleteClip: (clipId) => fetchApi(`/clips/${clipId}`, { method: 'DELETE' }),
  batchDeleteClips: (clipIds) => fetchApi('/clips/batch-delete', { method: 'POST', body: JSON.stringify({ clip_ids: clipIds }) }),
  cleanupOldClips: (days = 3) => fetchApi(`/clips/cleanup-old?days=${days}`, { method: 'POST' }),
  updateClip: (clipId, data) => fetchApi(`/clips/${clipId}`, { method: 'PATCH', body: JSON.stringify(data) }),
  getClipStreamUrl: (clipId) => `${getPreferredBaseUrl()}/clips/${clipId}/stream`,
  getClipThumbnailUrl: (clipId) => `${getPreferredBaseUrl()}/clips/${clipId}/thumbnail`,

  // Billing & SaaS
  getPlans: () => fetchApi('/billing/plans'),
  getInvoices: () => fetchApi('/billing/invoices'),

  // Admin Dashboard
  getAdminStats: () => fetchApi('/admin/stats'),
  getAdminUsers: () => fetchApi('/admin/users'),
};
