import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { ADMIN, USER, apiError, mockApi, renderApp } from './utils'

describe('ProtectedRoute / admin gating', () => {
  it('redirects unauthenticated users to login', async () => {
    mockApi({})
    renderApp('/admin')
    expect(await screen.findByTestId('login-form')).toBeInTheDocument()
  })

  it('shows Access denied to non-admin users', async () => {
    mockApi({ 'GET /auth/me': USER, 'GET /cart': { items: [], total: 0, count: 0 } })
    renderApp('/admin', { token: 't' })
    expect(await screen.findByTestId('access-denied')).toHaveTextContent('Access denied')
    expect(document.title).toBe('Access denied – Target Shop')
  })

  it('shows users and defects to admins and applies defects', async () => {
    const fetchMock = mockApi({
      'GET /auth/me': ADMIN,
      'GET /cart': { items: [], total: 0, count: 0 },
      'GET /users': { items: [ADMIN, { id: 3, username: 'disabled', role: 'user', disabled: true }] },
      'GET /admin/defects': {
        defects: [
          { name: 'slow_search', enabled: false, description: 'Search is slow' },
          { name: 'bad_total', enabled: true, description: 'Cart total wrong' },
        ],
      },
      'POST /admin/defects': { defects: [] },
    })
    renderApp('/admin', { token: 't' })
    expect(await screen.findByTestId('users-table')).toBeInTheDocument()
    expect(screen.getByTestId('user-toggle-disabled')).toHaveTextContent('Enable')
    const box = await screen.findByTestId('defect-slow_search')
    expect(screen.getByTestId('defect-desc-bad_total')).toHaveTextContent('Cart total wrong')
    const user = userEvent.setup()
    await user.click(box) // enable slow_search
    await user.click(screen.getByTestId('defect-bad_total')) // disable bad_total
    await user.click(screen.getByTestId('defects-apply'))
    const posts = () => fetchMock.mock.calls.filter(([u, i]) => u.endsWith('/admin/defects') && i.method === 'POST')
    await waitFor(() => expect(posts()).toHaveLength(2))
    expect(posts().map(([, i]) => JSON.parse(i.body))).toEqual([
      { enabled: true, defects: ['slow_search'] },
      { enabled: false, defects: ['bad_total'] },
    ])
  })

  it('shows a retryable session error (not Access denied) when /auth/me fails with a network error', async () => {
    let calls = 0
    mockApi({
      'GET /auth/me': () => {
        if (++calls === 1) throw new TypeError('Failed to fetch')
        return ADMIN
      },
      'GET /cart': { items: [], total: 0, count: 0 },
      'GET /users': { items: [ADMIN] },
      'GET /admin/defects': { defects: [{ name: 'a', enabled: false, description: '' }] },
    })
    renderApp('/admin', { token: 't' })
    expect(await screen.findByTestId('session-error')).toHaveTextContent('Could not verify session')
    expect(screen.queryByTestId('access-denied')).not.toBeInTheDocument()
    expect(localStorage.getItem('ts_token')).toBe('t')
    await userEvent.setup().click(screen.getByTestId('session-error-retry'))
    expect(await screen.findByTestId('users-table')).toBeInTheDocument()
  })

  it('toasts "No changes to apply" when applying defects without changes', async () => {
    const fetchMock = mockApi({
      'GET /auth/me': ADMIN,
      'GET /cart': { items: [], total: 0, count: 0 },
      'GET /users': { items: [ADMIN] },
      'GET /admin/defects': { defects: [{ name: 'a', enabled: false, description: '' }] },
    })
    renderApp('/admin', { token: 't' })
    await screen.findByTestId('defect-a')
    await userEvent.setup().click(screen.getByTestId('defects-apply'))
    expect(await screen.findByText('No changes to apply')).toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([, i]) => i?.method === 'POST')).toBe(false)
  })

  it('on 401 clears the token, toasts "Session expired" and redirects to login', async () => {
    mockApi({ 'GET /auth/me': ADMIN, 'GET /cart': apiError(401, 'unauthorized', 'Token expired') })
    renderApp('/cart', { token: 't' })
    expect(await screen.findByTestId('login-form')).toBeInTheDocument()
    expect(localStorage.getItem('ts_token')).toBeNull()
    expect(await screen.findByText('Session expired')).toBeInTheDocument()
  })
})
