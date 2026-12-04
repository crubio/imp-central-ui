// In dev, Vite proxies /api → https://api.electricimp.com to bypass CORS.
// In production build this should be the real API base or an env var.
const BASE = import.meta.env.VITE_API_BASE ?? '/api/v5'

// Auth responses are flat JSON; API responses are JSON:API
const AUTH_CONTENT_TYPE = 'application/json'
const API_CONTENT_TYPE = 'application/vnd.api+json'

export function getToken(): string | null {
  return localStorage.getItem('imp_access_token')
}

export function setTokens(access: string, refresh?: string | null): void {
  localStorage.setItem('imp_access_token', access)
  if (refresh) localStorage.setItem('imp_refresh_token', refresh)
}

export function clearTokens(): void {
  localStorage.removeItem('imp_access_token')
  localStorage.removeItem('imp_refresh_token')
}

export interface AuthResponse {
  access_token?: string
  refresh_token?: string
  // present when MFA is required instead of access_token
  login_token?: string
  expires_at?: string
}

// Raw auth POST — does not attach Bearer, uses application/json
export async function authRequest(
  body: Record<string, string>,
  additionalHeaders?: Record<string, string>,
): Promise<AuthResponse> {
  const headers: Record<string, string> = {
    'Content-Type': AUTH_CONTENT_TYPE,
    ...additionalHeaders,
  }
  const res = await fetch(`${BASE}/auth`, { method: 'POST', headers, body: JSON.stringify(body) })
  const data: AuthResponse = await res.json()
  if (!res.ok) {
    const err = data as unknown as { errors?: { detail?: string }[] }
    throw new Error(err?.errors?.[0]?.detail ?? `HTTP ${res.status}`)
  }
  return data
}

// Raw token refresh — does not attach Bearer
async function refreshAccessToken(): Promise<string> {
  const refresh = localStorage.getItem('imp_refresh_token')
  if (!refresh) throw new Error('No refresh token')
  const res = await fetch(`${BASE}/auth/token`, {
    method: 'POST',
    headers: { 'Content-Type': AUTH_CONTENT_TYPE },
    body: JSON.stringify({ token: refresh }),
  })
  if (!res.ok) throw new Error('Refresh failed')
  const data: AuthResponse = await res.json()
  if (!data.access_token) throw new Error('No access_token in refresh response')
  setTokens(data.access_token, data.refresh_token)
  return data.access_token
}

// Lower-level helper: attaches Bearer token, handles 401→refresh→retry,
// and returns the raw Response WITHOUT throwing on non-2xx.
// Throws only on transport failure or failed refresh (same as request()).
// Does NOT set Content-Type — caller controls it via init.headers.
export async function authedFetch(path: string, init?: RequestInit): Promise<Response> {
  const token = getToken()
  const authHeader: Record<string, string> = token ? { 'Authorization': `Bearer ${token}` } : {}

  // Merge auth header first so caller's init.headers can override if needed
  const headers = { ...authHeader, ...(init?.headers as Record<string, string> | undefined) }
  const opts: RequestInit = { ...init, headers }

  let res = await fetch(`${BASE}${path}`, opts)

  if (res.status === 401) {
    try {
      const newToken = await refreshAccessToken()
      const retryHeaders = { ...headers, 'Authorization': `Bearer ${newToken}` }
      res = await fetch(`${BASE}${path}`, { ...opts, headers: retryHeaders })
    } catch {
      clearTokens()
      window.location.href = '/login'
      throw new Error('Session expired')
    }
  }

  return res
}

export async function request<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': API_CONTENT_TYPE }
  const opts: RequestInit = { method, headers }
  if (body) opts.body = JSON.stringify(body)

  const res = await authedFetch(path, opts)

  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    const msg = (err as { errors?: { detail?: string }[] })?.errors?.[0]?.detail ?? `HTTP ${res.status}`
    throw new Error(msg)
  }

  if (res.status === 204) return null as T
  return res.json() as Promise<T>
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
  delete: <T>(path: string, body?: unknown) => request<T>('DELETE', path, body),
}
