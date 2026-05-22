let authToken: string | null = null;

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL?.replace(/\/$/, '') ?? 'http://127.0.0.1:8000/api';

export function setApiToken(token: string | null) {
  authToken = token;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...((options.headers as Record<string, string> | undefined) ?? {}),
  };

  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const text = await response.text();
  const json = text ? JSON.parse(text) : {};

  if (!response.ok) {
    throw new Error(json.message ?? `API request failed (${response.status})`);
  }

  return json as T;
}

export async function apiHealth() {
  return request<{ ok: boolean }>('/health');
}

export async function apiLogin(username: string, password: string) {
  const result = await request<{
    token: string;
    user: { id: number; store_id: number; name: string; username: string; role: string };
  }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
  setApiToken(result.token);
  return result;
}

export async function apiLogout() {
  try {
    await request('/auth/logout', { method: 'POST' });
  } finally {
    setApiToken(null);
  }
}

export async function rpc<T>(domain: string, action: string, payload: Record<string, unknown> = {}) {
  const result = await request<{ data: T }>(`/rpc/${domain}/${action}`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return result.data;
}

