import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { ADMIN, apiError, mockApi, renderApp } from './utils'

const loginOk = { access_token: 'tok', token_type: 'bearer', expires_in: 3600, user: ADMIN }
const base = {
  'GET /products': { items: [], total: 0, page: 1, page_size: 12, total_pages: 1 },
  'GET /products/categories': [],
  'GET /cart': { items: [], total: 0, count: 0 },
  'GET /auth/me': ADMIN,
}

async function fill(user, u, p) {
  if (u) await user.type(screen.getByTestId('login-username'), u)
  if (p) await user.type(screen.getByTestId('login-password'), p)
  await user.click(screen.getByTestId('login-submit'))
}

describe('Login page', () => {
  it('shows required-field validation without calling the API', async () => {
    const fetchMock = mockApi(base)
    renderApp('/login')
    await fill(userEvent.setup())
    expect(screen.getByTestId('login-username-error')).toHaveTextContent('Username is required')
    expect(screen.getByTestId('login-password-error')).toHaveTextContent('Password is required')
    expect(screen.getByTestId('login-username')).toHaveAttribute('aria-invalid', 'true')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('logs in successfully, stores the token and redirects to products', async () => {
    const fetchMock = mockApi({ ...base, 'POST /auth/login': loginOk })
    renderApp('/login')
    await fill(userEvent.setup(), 'admin', 'Admin123!')
    await waitFor(() => expect(document.title).toBe('Products – Target Shop'))
    expect(localStorage.getItem('ts_token')).toBe('tok')
    const call = fetchMock.mock.calls.find(([u]) => u.endsWith('/auth/login'))
    expect(JSON.parse(call[1].body)).toEqual({ username: 'admin', password: 'Admin123!' })
    expect(await screen.findByTestId('nav-logout')).toBeInTheDocument()
  })

  it('sends expires_in when provided', async () => {
    const fetchMock = mockApi({ ...base, 'POST /auth/login': loginOk })
    renderApp('/login')
    const user = userEvent.setup()
    await user.type(screen.getByTestId('login-expires'), '5')
    await fill(user, 'admin', 'Admin123!')
    await waitFor(() => expect(localStorage.getItem('ts_token')).toBe('tok'))
    const call = fetchMock.mock.calls.find(([u]) => u.endsWith('/auth/login'))
    expect(JSON.parse(call[1].body).expires_in).toBe(5)
  })

  it.each([
    [401, 'Invalid username or password'],
    [423, 'Account locked'],
    [403, 'Account disabled'],
    [422, 'Validation failed'],
  ])('shows the envelope message for %i', async (status, message) => {
    mockApi({ ...base, 'POST /auth/login': apiError(status, 'x', message) })
    renderApp('/login')
    await fill(userEvent.setup(), 'admin', 'bad')
    expect(await screen.findByTestId('login-error')).toHaveTextContent(message)
    expect(localStorage.getItem('ts_token')).toBeNull()
    expect(document.title).toBe('Login – Target Shop')
  })
})
