import axios, { AxiosError } from 'axios';
import {
  V24_APP_SOURCE,
  V24_APP_TYPE,
  V24_APP_VERSION,
  getV24ApiBaseUrl,
  getV24ApiUrl,
} from '@/config/api';

const SESSION_STORAGE_KEY = 'menumitra_staff_session_v24';
const DEVICE_ID_STORAGE_KEY = 'menumitra_web_device_id';
const LEGACY_BASE_URL_STORAGE_KEY = 'menumitra_v24_custom_base_url';

export interface StaffSession {
  accessToken: string;
  refreshToken: string;
  userId: number;
  name: string;
  role: string;
  expiresOn: string;
  mobile: string;
  deviceId: string;
  apiBaseUrl: string;
}

/**
 * Return a stable device identifier (minimum 5 characters as required by backend).
 */
export function getOrCreateDeviceId(): string {
  if (typeof window === 'undefined') return 'web-ssr-device';
  const existing = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY);
  if (existing && existing.length >= 5) {
    return existing;
  }
  const generated =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? `web-${crypto.randomUUID()}`
      : `web-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, generated);
  return generated;
}

/**
 * Return a short browser/OS device model string (minimum 2 characters).
 */
export function getDeviceModel(): string {
  if (typeof navigator === 'undefined') return 'Web Browser';
  const ua = navigator.userAgent || '';
  if (ua.includes('Chrome') && !ua.includes('Edg')) return 'Web Chrome';
  if (ua.includes('Firefox')) return 'Web Firefox';
  if (ua.includes('Safari') && !ua.includes('Chrome')) return 'Web Safari';
  if (ua.includes('Edg')) return 'Web Edge';
  return 'Web Browser';
}

export function getStaffSession(): StaffSession | null {
  if (typeof window === 'undefined') return null;
  try {
    window.localStorage.removeItem(LEGACY_BASE_URL_STORAGE_KEY);
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StaffSession;
    if (!parsed?.accessToken || !parsed?.userId) return null;
    const expectedBaseUrl = getV24ApiBaseUrl();
    if (!parsed.apiBaseUrl || parsed.apiBaseUrl.replace(/\/+$/, '') !== expectedBaseUrl) {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveStaffSession(session: StaffSession): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
}

export function clearStaffSession(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(SESSION_STORAGE_KEY);
}

/**
 * Extract a human-readable error message (including backend error code when present)
 * from v2.4 error-contract / FastAPI / Axios error responses.
 */
export function extractApiErrorMessage(err: unknown, fallback = 'Request failed. Please try again.'): string {
  if (axios.isAxiosError(err)) {
    const axiosErr = err as AxiosError<{
      detail?: unknown;
      message?: string;
      code?: string;
      error?: string | { code?: unknown; message?: unknown; status?: unknown; field?: unknown };
    }>;
    const data = axiosErr.response?.data;

    if (data?.error && typeof data.error === 'object') {
      const msg = typeof data.error.message === 'string' ? data.error.message.trim() : '';
      const code = typeof data.error.code === 'string' ? data.error.code.trim() : '';
      if (msg && code) return `${msg} (${code})`;
      if (msg) return msg;
      if (code) return code;
    }

    const topCode = typeof data?.code === 'string' ? data.code.trim() : '';

    if (typeof data?.detail === 'string' && data.detail.trim()) {
      return topCode ? `${data.detail.trim()} (${topCode})` : data.detail.trim();
    }
    if (Array.isArray(data?.detail) && data.detail.length > 0) {
      const first = data.detail[0] as { msg?: string; loc?: unknown[] };
      if (first?.msg) {
        return topCode ? `${first.msg} (${topCode})` : first.msg;
      }
    }
    if (typeof data?.message === 'string' && data.message.trim()) {
      return topCode ? `${data.message.trim()} (${topCode})` : data.message.trim();
    }
    if (typeof data?.error === 'string' && data.error.trim()) {
      return topCode ? `${data.error.trim()} (${topCode})` : data.error.trim();
    }
    if (axiosErr.message) {
      return axiosErr.message;
    }
  } else if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

export async function staffLoginStep1(mobile: string): Promise<{ role?: string | null }> {
  const deviceId = getOrCreateDeviceId();
  const deviceModel = getDeviceModel();
  const response = await axios.post<{ role?: string | null }>(
    getV24ApiUrl('login'),
    {
      mobile,
      app_type: V24_APP_TYPE,
      version: V24_APP_VERSION,
      device_id: deviceId,
      device_model: deviceModel,
    },
    { headers: { 'Content-Type': 'application/json' } }
  );
  return response.data;
}

export async function staffVerifyPinStep2(
  mobile: string,
  pin: string
): Promise<StaffSession> {
  const resolvedBaseUrl = getV24ApiBaseUrl();
  const deviceId = getOrCreateDeviceId();
  const deviceModel = getDeviceModel();
  const response = await axios.post<{
    user_id: number;
    name: string;
    role: string;
    access_token: string;
    refresh_token: string;
    expires_on: string;
  }>(
    getV24ApiUrl('verifyPin', resolvedBaseUrl),
    {
      mobile,
      pin,
      device_id: deviceId,
      device_model: deviceModel,
      app_type: V24_APP_TYPE,
      type: 'pin',
    },
    { headers: { 'Content-Type': 'application/json' } }
  );

  const d = response.data;
  const session: StaffSession = {
    accessToken: d.access_token,
    refreshToken: d.refresh_token,
    userId: d.user_id,
    name: d.name || 'Staff User',
    role: d.role || 'staff',
    expiresOn: d.expires_on || '',
    mobile,
    deviceId,
    apiBaseUrl: resolvedBaseUrl,
  };
  saveStaffSession(session);
  return session;
}

export async function staffLogout(session: StaffSession): Promise<void> {
  try {
    await axios.post(
      getV24ApiUrl('logout', session.apiBaseUrl),
      {
        app_source: V24_APP_SOURCE,
      },
      {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.accessToken}`,
        },
      }
    );
  } catch {
    // Clear local session regardless of server response
  } finally {
    clearStaffSession();
  }
}
