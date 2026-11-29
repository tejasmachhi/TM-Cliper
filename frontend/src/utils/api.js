function normalizeApiBase(raw) {
  const trimmed = (raw || '/api').trim().replace(/\/+$/, '');
  if (trimmed === '/api' || trimmed.endsWith('/api')) return trimmed;
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return `${trimmed}/api`;
  }
  return trimmed;
}

const API_BASE = normalizeApiBase(process.env.NEXT_PUBLIC_API_URL);
const BACKEND_ORIGIN = (
  process.env.NEXT_PUBLIC_BACKEND_ORIGIN ||
  (API_BASE.startsWith('http') ? API_BASE.replace(/\/api$/, '') : '')
).replace(/\/+$/, '');

const SESSION_STORAGE_KEY = 'tm_session_token';

function getStoredSessionToken() {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(SESSION_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function saveSessionToken(token) {
  if (!token || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SESSION_STORAGE_KEY, token);
  } catch {
    // ignore storage restriction
  }
}

function appendSessionQuery(url) {
  const token = getStoredSessionToken();
  if (!token || !url || url.startsWith('data:') || url.includes('st=')) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}st=${encodeURIComponent(token)}`;
}

export function getApiBaseUrl() {
  return API_BASE;
}

export function getMediaUrl(path) {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return path;
  }
  const clean = path.startsWith('/') ? path : `/${path}`;
  let resolved = clean;
  if (clean.startsWith('/api/') && API_BASE !== '/api') {
    resolved = `${API_BASE}${clean.slice(4)}`;
  } else if (BACKEND_ORIGIN && typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
    resolved = `${BACKEND_ORIGIN}${clean}`;
  }
  return resolved.includes('/api/') ? appendSessionQuery(resolved) : resolved;
}

export class ApiError extends Error {
    constructor(message, status = 0, kind = 'server', extra = {}) {
      super(message);
      this.status = status;
      this.kind = kind; // network | validation | permission | not_found | server
      this.errorCode = extra.error_code || extra.errorCode || null;
      this.retryable = Boolean(extra.retryable);
      this.fallbackAvailable = Boolean(extra.fallback_available ?? extra.fallbackAvailable);
      this.partialMetadata = extra.partial_metadata || extra.partialMetadata || null;
    }
  }

function classifyHttpError(status) {
  if (status === 400 || status === 422 || status === 413) return 'validation';
  if (status === 401 || status === 403) return 'permission';
  if (status === 404) return 'not_found';
  return 'server';
}

export async function fetchApi(endpoint, options = {}) {
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${API_BASE}${cleanEndpoint}`;
  const timeoutMs = options.timeoutMs || 45000;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  const sessionToken = getStoredSessionToken();
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(sessionToken ? { 'X-Session-Token': sessionToken } : {}),
    ...(options.headers || {}),
  };

  try {
    const res = await fetch(url, {
      ...options,
      headers,
      credentials: 'include',
      signal: controller.signal,
    });

    const returnedToken = res.headers.get('X-Session-Token');
    if (returnedToken) saveSessionToken(returnedToken);

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({ detail: res.statusText || 'Request failed' }));
      throw new ApiError(
        errBody.message || errBody.detail || `Request failed (${res.status})`,
        res.status,
        classifyHttpError(res.status),
        errBody
      );
    }

    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      return await res.json();
    }
    return res;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err.name === 'AbortError') {
      throw new ApiError('The request timed out. Please try again.', 408, 'network');
    }
    throw new ApiError('Unable to reach the server. Make sure the backend is running.', 0, 'network');
  } finally {
    clearTimeout(timer);
  }
}

export function uploadWithProgress(endpoint, formData, onProgress) {
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${API_BASE}${cleanEndpoint}`;

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);
    xhr.withCredentials = true;
    const sessionToken = getStoredSessionToken();
    if (sessionToken) xhr.setRequestHeader('X-Session-Token', sessionToken);

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && typeof onProgress === 'function') {
        onProgress(Math.round((evt.loaded / evt.total) * 100));
      }
    };

    xhr.onload = () => {
      const returnedToken = xhr.getResponseHeader && xhr.getResponseHeader('X-Session-Token');
      if (returnedToken) saveSessionToken(returnedToken);

      let data = {};
      try {
        data = JSON.parse(xhr.responseText || '{}');
      } catch {
        data = {};
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(data);
      } else {
        reject(new ApiError(data.message || data.detail || `Upload failed (${xhr.status})`, xhr.status, classifyHttpError(xhr.status), data));
      }
    };

    xhr.onerror = () => {
      reject(new ApiError('Network error during video upload.', 0, 'network'));
    };

    xhr.send(formData);
  });
}

export const api = {
  getMediaUrl,

  // Session & Settings
  getSession: () => fetchApi('/session'),
  getSettings: () => fetchApi('/settings'),
  updateSettings: (data) => fetchApi('/settings', { method: 'POST', body: JSON.stringify(data) }),
  getSystemStatus: () => fetchApi('/system/status'),

  // Video Ingestion & Preview
  previewYoutube: (url) => fetchApi('/youtube/preview', { method: 'POST', body: JSON.stringify({ url }) }),
  uploadVideo: (formData, onProgress) => uploadWithProgress('/videos/upload', formData, onProgress),
  previewVideoInfo: (formData) => fetchApi('/videos/preview', { method: 'POST', body: formData }),

  // Projects & Processing
  getProjects: () => fetchApi('/projects'),
  getProject: (projectId) => fetchApi(`/projects/${projectId}`),
  createProject: (data) => fetchApi('/projects/create', { method: 'POST', body: JSON.stringify(data) }),
  processProject: (projectId, data) => fetchApi(`/projects/${projectId}/process`, { method: 'POST', body: JSON.stringify(data), timeoutMs: 60000 }),
  retryProject: (projectId, data = null) =>
    fetchApi(`/projects/${projectId}/retry`, {
      method: 'POST',
      ...(data ? { body: JSON.stringify(data) } : {}),
      timeoutMs: 60000,
    }),
  cancelProject: (projectId) => fetchApi(`/projects/${projectId}/cancel`, { method: 'POST' }),
  renameProject: (projectId, project_name) => fetchApi(`/projects/${projectId}`, { method: 'PATCH', body: JSON.stringify({ project_name }) }),
  deleteProject: (projectId) => fetchApi(`/projects/${projectId}`, { method: 'DELETE' }),
  getProjectZipUrl: (projectId, clipIds = null) => {
    const base = getMediaUrl(`/api/projects/${projectId}/zip`);
    if (clipIds && clipIds.length > 0) {
      return `${base}?clip_ids=${encodeURIComponent(clipIds.join(','))}`;
    }
    return base;
  },
  getProjectSourceUrl: (projectId) => getMediaUrl(`/api/projects/${projectId}/source`),
  getProjectSubtitles: (projectId) => fetchApi(`/projects/${projectId}/subtitles`),
  saveProjectSubtitles: (projectId, cues) => fetchApi(`/projects/${projectId}/subtitles`, { method: 'PUT', body: JSON.stringify(cues) }),

  // Clips
  getClips: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return fetchApi(`/clips${q ? `?${q}` : ''}`);
  },
  getClip: (clipId) => fetchApi(`/clips/${clipId}`),
  updateClip: (clipId, data) => fetchApi(`/clips/${clipId}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteClip: (clipId) => fetchApi(`/clips/${clipId}`, { method: 'DELETE' }),
  batchDeleteClips: (clipIds) => fetchApi('/clips/batch-delete', { method: 'POST', body: JSON.stringify({ clip_ids: clipIds }) }),
  cleanupOldClips: (days = 3) => fetchApi(`/clips/cleanup-old?days=${days}`, { method: 'POST' }),
  getClipStreamUrl: (clipId, download = false) => getMediaUrl(`/api/clips/${clipId}/stream${download ? '?download=true' : ''}`),
  getClipThumbnailUrl: (clipId) => getMediaUrl(`/api/clips/${clipId}/thumbnail`),

  // Customization, Watermark & Export
  uploadWatermarkLogo: (formData) => fetchApi('/watermark/upload', { method: 'POST', body: formData }),
  previewWatermarkFrame: (data) => fetchApi('/watermark/preview', { method: 'POST', body: JSON.stringify(data) }),
  customizeClips: (data) => fetchApi('/videos/customize', { method: 'POST', body: JSON.stringify(data), timeoutMs: 120000 }),
  createExportZip: (data) => fetchApi('/export', { method: 'POST', body: JSON.stringify(data), timeoutMs: 120000 }),
  getExportDownloadUrl: (exportId) => getMediaUrl(`/api/export/${exportId}`),

  // Social Integrations & Multi-Platform Publishing
  getSocialAccounts: () => fetchApi('/social/accounts'),
  connectSocialPlatform: (platform) => fetchApi(`/social/${platform}/connect`),
  disconnectSocialAccount: (accountId) => fetchApi(`/social/accounts/${accountId}`, { method: 'DELETE' }),
  publishMultiPlatform: (data) => fetchApi('/social/publish', { method: 'POST', body: JSON.stringify(data) }),
  getPublishingStatus: (jobId, clipId = null) => fetchApi(`/social/publish/${jobId}${clipId ? `?clip_id=${encodeURIComponent(clipId)}` : ''}`),
  retryPublishingJob: (jobId) => fetchApi(`/social/publish/${jobId}/retry`, { method: 'POST' }),

  // YouTube Direct Endpoints (backward compatible)
  getYouTubeStatus: () => fetchApi('/youtube/status'),
  getYouTubeConnect: () => fetchApi('/youtube/connect'),
  disconnectYouTubeAccount: () => fetchApi('/youtube/disconnect', { method: 'DELETE' }),
  updateYouTubePreferences: (data) => fetchApi('/youtube/preferences', { method: 'POST', body: JSON.stringify(data) }),
  uploadClipToYouTube: (data) => fetchApi('/youtube/upload', { method: 'POST', body: JSON.stringify(data), timeoutMs: 120000 }),
};
