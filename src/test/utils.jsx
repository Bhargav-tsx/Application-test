import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'
import App from '../App'

export const json = (body, status = 200) => ({ status, body })
export const apiError = (status, code, message) => ({ status, body: { error: { code, message, details: null } } })

/**
 * Stub global fetch. `routes` maps "METHOD /path" (no base url, no query) to either
 * a body, {status, body}, or a function (url, init) => same. Unmatched => 404 envelope.
 */
export function mockApi(routes = {}) {
  const fn = vi.fn(async (url, init = {}) => {
    const u = new URL(url)
    const key = `${(init.method || 'GET').toUpperCase()} ${u.pathname.replace(/^\/api\/v1/, '')}`
    let h = routes[key]
    if (typeof h === 'function') h = await h(u, init)
    if (h === undefined) h = apiError(404, 'not_found', `No mock for ${key}`)
    const res = h && typeof h === 'object' && 'status' in h && 'body' in h ? h : { status: 200, body: h }
    return new Response(res.status === 204 ? null : JSON.stringify(res.body), { status: res.status })
  })
  vi.stubGlobal('fetch', fn)
  return fn
}

export const ADMIN = { id: 1, username: 'admin', role: 'admin' }
export const USER = { id: 2, username: 'user', role: 'user' }

/** Render the whole app at a route; optionally pre-authenticated. */
export function renderApp(route = '/', { token } = {}) {
  if (token) localStorage.setItem('ts_token', token)
  return render(
    <MemoryRouter initialEntries={[route]}>
      <App />
    </MemoryRouter>,
  )
}
