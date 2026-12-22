export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8100/api/v1'
export const TOKEN_KEY = 'ts_token'

// Blocked/unavailable storage must not crash the app: fall back to an in-memory token for this page load.
let memoryToken = null
export const getToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return memoryToken
  }
}
export const setToken = (t) => {
  memoryToken = t
  try {
    localStorage.setItem(TOKEN_KEY, t)
  } catch {
    /* in-memory only */
  }
}
export const clearToken = () => {
  memoryToken = null
  try {
    localStorage.removeItem(TOKEN_KEY)
  } catch {
    /* nothing stored */
  }
}

export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

let unauthorizedHandler = null
export const setUnauthorizedHandler = (fn) => {
  unauthorizedHandler = fn
}

async function parse(res) {
  const text = await res.text()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

/** Envelope: {error:{code,message,details}}; 422 details = {errors:[{loc,msg,type}]}. */
export function formatMessage(env, data, status) {
  let msg = env?.message || (typeof data === 'string' && data) || `Request failed (${status})`
  const errs = env?.details?.errors
  if (Array.isArray(errs) && errs.length) {
    const parts = errs.map((e) => {
      const field = (Array.isArray(e.loc) ? e.loc : [])
        .filter((p) => p !== 'body' && p !== 'query' && p !== 'path')
        .join('.')
      return field ? `${field}: ${e.msg}` : String(e.msg)
    })
    msg = `${msg} (${parts.join('; ')})`
  }
  return msg
}

/**
 * Core request helper. Throws ApiError (status 0 for network failures).
 * Options: method, body (JSON), form (FormData), headers, signal, auth, handle401, raw.
 */
export async function request(path, opts = {}) {
  const { method = 'GET', body, form, headers = {}, signal, auth = true, handle401 = true, raw = false } = opts
  const h = { Accept: 'application/json', ...headers }
  const token = getToken()
  if (auth && token) h.Authorization = `Bearer ${token}`
  let payload
  if (form) payload = form
  else if (body !== undefined) {
    h['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }
  const url = /^https?:/.test(path) ? path : `${API_URL}${path}`
  let res
  try {
    res = await fetch(url, { method, headers: h, body: payload, signal })
  } catch (e) {
    if (e && e.name === 'AbortError') throw e
    throw new ApiError(0, 'network_error', 'Network error: could not reach the server')
  }
  const data = res.status === 204 ? null : await parse(res)
  if (!res.ok) {
    const env = data && typeof data === 'object' ? data.error : null
    if (res.status === 401 && handle401 && token && unauthorizedHandler) unauthorizedHandler()
    throw new ApiError(
      res.status,
      env?.code || `http_${res.status}`,
      formatMessage(env, data, res.status),
      env?.details,
    )
  }
  return raw ? { data, headers: res.headers, status: res.status } : data
}

/** Normalize list responses that may be an array or {items,...}. */
export function asList(data) {
  if (Array.isArray(data)) return { items: data, total: data.length, page: 1, total_pages: 1 }
  const items = data?.items ?? []
  return { ...data, items, total: data?.total ?? items.length, total_pages: data?.total_pages ?? 1 }
}

export const qs = (params) => {
  const sp = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') sp.set(k, v)
  })
  const s = sp.toString()
  return s ? `?${s}` : ''
}
