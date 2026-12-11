import type { AccessToken, FieldError } from './types'

// Unset in production builds: the site calls its own /api, which vercel.json forwards to the API.
const API_URL = (import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? 'http://localhost:5050' : '')).replace(/\/+$/, '')
const BASE = `${API_URL}/api/admin`

export class ApiError extends Error {
  status: number
  details: FieldError[]

  constructor(status: number, message: string, details: FieldError[] = []) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details
  }
}

// ---- Session ----
// The refresh token lives in an httpOnly cookie set by the API (`admin_rt`, path /api/admin/auth):
// page scripts can't read it, the browser sends it to the auth endpoints automatically.
// The short-lived access token is kept in memory only and sent as a Bearer header.
// localStorage only holds a non-secret "was signed in" flag, so a reload knows whether to
// try restoring the session (the cookie itself is invisible to JavaScript).
let accessToken: string | null = null
const SIGNED_IN_KEY = 'adminpanel.signedIn'

const flag = {
  get: () => {
    try {
      return localStorage.getItem(SIGNED_IN_KEY) === '1'
    } catch {
      return false
    }
  },
  set: (on: boolean) => {
    try {
      if (on) localStorage.setItem(SIGNED_IN_KEY, '1')
      else localStorage.removeItem(SIGNED_IN_KEY)
    } catch {
      /* storage unavailable: a reload just shows the login page */
    }
  },
}

export const session = {
  /** True if this browser had a session that may still be restorable from the cookie. */
  wasSignedIn: () => flag.get(),
  save({ accessToken: token }: AccessToken) {
    accessToken = token
    flag.set(true)
  },
  clear() {
    accessToken = null
    flag.set(false)
  },
}

// Called when the session can't be renewed (refresh cookie expired or revoked).
const expiredListeners = new Set<() => void>()
export const onSessionExpired = (listener: () => void) => {
  expiredListeners.add(listener)
  return () => {
    expiredListeners.delete(listener)
  }
}

// Every request asks for cookie mode and allows cookies. The API only reads the refresh
// cookie when this header is present (it doubles as CSRF protection).
const COOKIE_MODE = { 'X-Auth-Mode': 'cookie' }

// ---- Requests ----
async function parse<T>(res: Response, as: 'json' | 'blob' = 'json'): Promise<T> {
  if (res.status === 204) return undefined as T
  if (as === 'blob' && res.ok) return (await res.blob()) as T
  const text = await res.text()
  let body: unknown
  try {
    body = text ? JSON.parse(text) : undefined
  } catch {
    body = undefined
  }
  if (!res.ok) {
    const err = (body ?? {}) as { error?: string; details?: FieldError[] }
    throw new ApiError(res.status, err.error ?? res.statusText ?? 'Request failed', err.details ?? [])
  }
  return body as T
}

// Refresh tokens are single-use, and the API ends every session if one is reused.
// So only one refresh may run at a time: shared within this tab via `refreshing`,
// and across tabs via the Web Locks API (tabs share the cookie, so they must take turns).
let refreshing: Promise<boolean> | null = null

async function doRefresh(): Promise<boolean> {
  try {
    const res = await fetch(`${BASE}/auth/refresh`, { method: 'POST', credentials: 'include', headers: COOKIE_MODE })
    session.save(await parse<AccessToken>(res))
    return true
  } catch (err) {
    // Only a rejected/missing cookie ends the session; a network blip keeps it for the next try.
    if (err instanceof ApiError && (err.status === 401 || err.status === 403)) session.clear()
    return false
  }
}

export function refreshSession(): Promise<boolean> {
  refreshing ??= (
    typeof navigator !== 'undefined' && navigator.locks
      ? navigator.locks.request('adminpanel-refresh', doRefresh)
      : doRefresh()
  ).finally(() => {
    refreshing = null
  })
  return refreshing
}

type Query = Record<string, string | number | undefined | null>

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  query?: Query
  /** Send the access token and retry once after refreshing on 401 (default true). */
  auth?: boolean
  /** 'blob' for files such as PDFs (errors still come back as JSON). Default 'json'. */
  as?: 'json' | 'blob'
}

export async function api<T>(path: string, { method = 'GET', body, query, auth = true, as = 'json' }: RequestOptions = {}): Promise<T> {
  const url = new URL(BASE + path)
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value))
  }

  const isForm = body instanceof FormData
  const send = () =>
    fetch(url, {
      method,
      credentials: 'include',
      headers: {
        ...COOKIE_MODE,
        ...(body !== undefined && !isForm && { 'Content-Type': 'application/json' }),
        ...(auth && accessToken && { Authorization: `Bearer ${accessToken}` }),
      },
      body: isForm ? body : body !== undefined ? JSON.stringify(body) : undefined,
    })

  let res = await send()
  if (auth && res.status === 401) {
    if (await refreshSession()) {
      res = await send()
    } else {
      expiredListeners.forEach((listener) => listener())
    }
  }
  return parse<T>(res, as)
}

/**
 * Shows a PDF in a new tab, or saves it. Pass a `tab` opened synchronously in the click handler
 * (browsers block windows opened after an await); without one, or if it was blocked, the file is saved.
 */
export function showFile(blob: Blob, filename: string, tab?: Window | null) {
  const url = URL.createObjectURL(blob)
  if (tab && !tab.closed) {
    tab.location.href = url
  } else {
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
  }
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
