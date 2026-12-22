import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { admin, auth, cart, jobs, orders } from '../api'
import { ApiError, formatMessage } from '../api/client'

// Asserts the frontend calls the exact paths/methods/bodies defined in backend/app/routers/*.py.
let fetchMock
const reply = (body, status = 200) =>
  fetchMock.mockResolvedValueOnce(new Response(status === 204 ? null : JSON.stringify(body), { status }))
const last = () => {
  const [url, init] = fetchMock.mock.calls.at(-1)
  const u = new URL(url)
  return {
    method: init.method,
    path: u.pathname,
    search: u.search,
    body: init.body ? JSON.parse(init.body) : undefined,
  }
}

beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

describe('cart contract', () => {
  it('GET /api/v1/cart reads the flat cart view', async () => {
    const view = {
      items: [{ product_id: 1, sku: 'S', name: 'N', price: 2.5, quantity: 2, line_total: 5 }],
      count: 2,
      total: 5,
    }
    reply(view)
    const c = await cart.get()
    expect(last()).toMatchObject({ method: 'GET', path: '/api/v1/cart' })
    expect(c).toEqual(view)
  })

  it('add / update / remove / clear', async () => {
    reply({ items: [], count: 0, total: 0 }, 201)
    await cart.add(3, 2)
    expect(last()).toMatchObject({ method: 'POST', path: '/api/v1/cart/items', body: { product_id: 3, quantity: 2 } })
    reply({ items: [], count: 0, total: 0 })
    await cart.update(3, 5)
    expect(last()).toMatchObject({ method: 'PATCH', path: '/api/v1/cart/items/3', body: { quantity: 5 } })
    reply(null, 204)
    await cart.remove(3)
    expect(last()).toMatchObject({ method: 'DELETE', path: '/api/v1/cart/items/3' })
    reply(null, 204)
    await cart.clear()
    expect(last()).toMatchObject({ method: 'DELETE', path: '/api/v1/cart' })
  })
})

describe('admin defects contract', () => {
  it('GET /admin/defects', async () => {
    reply({ defects: [{ name: 'a', enabled: false, description: 'd' }] })
    await admin.getDefects()
    expect(last()).toMatchObject({ method: 'GET', path: '/api/v1/admin/defects' })
  })

  it('POST /admin/defects sends {enabled, defects}', async () => {
    reply({ defects: [] })
    await admin.setDefects(true, ['a', 'b'])
    expect(last()).toMatchObject({ method: 'POST', path: '/api/v1/admin/defects', body: { enabled: true, defects: ['a', 'b'] } })
    reply({ defects: [] })
    await admin.setDefects(false)
    expect(last().body).toEqual({ enabled: false })
  })

  it('POST /admin/reset', async () => {
    reply({ status: 'reset' })
    await admin.reset()
    expect(last()).toMatchObject({ method: 'POST', path: '/api/v1/admin/reset' })
  })
})

describe('auth contract', () => {
  it('POST /auth/login with and without expires_in', async () => {
    reply({ access_token: 't' })
    await auth.login('u', 'p', 30)
    expect(last()).toMatchObject({ method: 'POST', path: '/api/v1/auth/login', body: { username: 'u', password: 'p', expires_in: 30 } })
    reply({ access_token: 't' })
    await auth.login('u', 'p')
    expect(last().body).toEqual({ username: 'u', password: 'p' })
  })
})

describe('orders contract', () => {
  it('create / list / get / cancel / transition', async () => {
    const shipping = { full_name: 'a', email: 'a@b.co', address: 'x', city: 'y', postal_code: '12345', country: 'US' }
    reply({ id: 1 }, 201)
    await orders.create({ shipping, payment_method: 'cod' })
    expect(last()).toMatchObject({ method: 'POST', path: '/api/v1/orders', body: { shipping, payment_method: 'cod' } })
    reply({ items: [], total: 0, page: 1, page_size: 10, total_pages: 1 })
    await orders.list({ status: 'paid', page: 2, page_size: 10 })
    expect(last()).toMatchObject({ method: 'GET', path: '/api/v1/orders' })
    expect(new URLSearchParams(last().search).get('status')).toBe('paid')
    reply({ id: 4 })
    await orders.get(4)
    expect(last()).toMatchObject({ method: 'GET', path: '/api/v1/orders/4' })
    reply({ id: 4 })
    await orders.cancel(4)
    expect(last()).toMatchObject({ method: 'POST', path: '/api/v1/orders/4/cancel' })
    reply({ id: 4 })
    await orders.transition(4, 'paid')
    expect(last()).toMatchObject({ method: 'POST', path: '/api/v1/orders/4/transition', body: { to: 'paid' } })
  })
})

describe('jobs contract', () => {
  it('create / list / cancel', async () => {
    reply({ id: 'job-1' }, 202)
    await jobs.create('report', 5)
    expect(last()).toMatchObject({ method: 'POST', path: '/api/v1/jobs', body: { type: 'report', duration_s: 5 } })
    reply({ items: [], total: 0 })
    await jobs.list()
    expect(last()).toMatchObject({ method: 'GET', path: '/api/v1/jobs' })
    reply({ id: 'job-1' })
    await jobs.cancel('job-1')
    expect(last()).toMatchObject({ method: 'POST', path: '/api/v1/jobs/job-1/cancel' })
  })
})

describe('422 error formatting', () => {
  it('includes field names and messages from details.errors', async () => {
    const env = {
      error: {
        code: 'validation_error',
        message: 'Request validation failed',
        details: { errors: [{ loc: ['body', 'shipping', 'country'], msg: 'bad country', type: 'x' }, { loc: ['body', 'quantity'], msg: 'too big', type: 'y' }] },
      },
    }
    reply(env, 422)
    const err = await cart.add(1, 100).catch((e) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err.message).toBe('Request validation failed (shipping.country: bad country; quantity: too big)')
    expect(formatMessage({ message: 'm' }, null, 400)).toBe('m')
  })
})
