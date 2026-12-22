import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { validateShipping } from '../utils/validation'
import { ADMIN, apiError, mockApi, renderApp } from './utils'

const cart = {
  items: [{ product_id: 1, sku: 'W-1', name: 'Widget', price: 10, quantity: 2, line_total: 20 }],
  total: 20,
  count: 2,
}
const routes = { 'GET /auth/me': ADMIN, 'GET /cart': cart }

async function fillValid(user, overrides = {}) {
  const v = { name: 'Jane Doe', email: 'jane@example.com', address: '1 Main St', city: 'Springfield', postal: '12345', country: 'US', ...overrides }
  await user.type(screen.getByTestId('checkout-full-name'), v.name)
  await user.type(screen.getByTestId('checkout-email'), v.email)
  await user.type(screen.getByTestId('checkout-address'), v.address)
  await user.type(screen.getByTestId('checkout-city'), v.city)
  await user.type(screen.getByTestId('checkout-postal-code'), v.postal)
  await user.selectOptions(screen.getByTestId('checkout-country'), v.country)
}

const open = async () => {
  renderApp('/checkout', { token: 't' })
  await screen.findByTestId('checkout-step-1')
}

describe('validateShipping boundaries', () => {
  const ok = { full_name: 'Jo', email: 'a@b.co', address: 'x', city: 'y', postal_code: '12345', country: 'US' }
  it('accepts valid values', () => expect(validateShipping(ok)).toEqual({}))
  it('full_name 1 invalid, 2 valid, 60 valid, 61 invalid', () => {
    expect(validateShipping({ ...ok, full_name: 'J' }).full_name).toBeTruthy()
    expect(validateShipping({ ...ok, full_name: 'Jo' }).full_name).toBeUndefined()
    expect(validateShipping({ ...ok, full_name: 'a'.repeat(60) }).full_name).toBeUndefined()
    expect(validateShipping({ ...ok, full_name: 'a'.repeat(61) }).full_name).toBeTruthy()
  })
  it('postal 4 invalid, 5 valid, 6 invalid, letters invalid', () => {
    expect(validateShipping({ ...ok, postal_code: '1234' }).postal_code).toBeTruthy()
    expect(validateShipping({ ...ok, postal_code: '12345' }).postal_code).toBeUndefined()
    expect(validateShipping({ ...ok, postal_code: '123456' }).postal_code).toBeTruthy()
    expect(validateShipping({ ...ok, postal_code: '12a45' }).postal_code).toBeTruthy()
  })
})

describe('Checkout page', () => {
  it('disables Next until the form is valid and shows required errors', async () => {
    mockApi(routes)
    await open()
    const user = userEvent.setup()
    expect(screen.getByTestId('checkout-next')).toBeDisabled()
    await user.click(screen.getByTestId('checkout-full-name'))
    await user.tab()
    const err = screen.getByTestId('checkout-full-name-error')
    expect(err).toHaveAttribute('role', 'alert')
    expect(err).toHaveTextContent('Full name is required')
    expect(screen.getByTestId('checkout-full-name')).toHaveAttribute('aria-invalid', 'true')
  })

  it('validates email format', async () => {
    mockApi(routes)
    await open()
    const user = userEvent.setup()
    await user.type(screen.getByTestId('checkout-email'), 'not-an-email')
    expect(screen.getByTestId('checkout-email-error')).toHaveTextContent('valid email')
    await user.clear(screen.getByTestId('checkout-email'))
    await user.type(screen.getByTestId('checkout-email'), 'a@b.co')
    expect(screen.queryByTestId('checkout-email-error')).not.toBeInTheDocument()
  })

  it.each([
    ['1234', true],
    ['12345', false],
    ['123456', true],
  ])('postal code %s -> error shown: %s', async (postal, hasError) => {
    mockApi(routes)
    await open()
    await userEvent.setup().type(screen.getByTestId('checkout-postal-code'), postal)
    if (hasError) expect(screen.getByTestId('checkout-postal-code-error')).toHaveTextContent('exactly 5 digits')
    else expect(screen.queryByTestId('checkout-postal-code-error')).not.toBeInTheDocument()
  })

  it('completes the 3 steps and shows the order id', async () => {
    const fetchMock = mockApi({ ...routes, 'POST /orders': { status: 201, body: { id: 77, status: 'pending' } } })
    await open()
    const user = userEvent.setup()
    await fillValid(user)
    expect(screen.getByTestId('checkout-next')).toBeEnabled()
    await user.click(screen.getByTestId('checkout-next'))
    expect(screen.getByTestId('checkout-next')).toBeDisabled() // terms not accepted
    await user.click(screen.getByTestId('payment-cod'))
    await user.click(screen.getByTestId('checkout-terms'))
    await user.click(screen.getByTestId('checkout-next'))
    expect(screen.getByTestId('review-payment')).toHaveTextContent('cod')
    await user.click(screen.getByTestId('checkout-submit'))
    expect(await screen.findByTestId('order-id')).toHaveTextContent('77')
    const call = fetchMock.mock.calls.find(([u]) => u.endsWith('/orders'))
    expect(JSON.parse(call[1].body)).toMatchObject({ payment_method: 'cod', shipping: { postal_code: '12345', country: 'US' } })
  })

  it('displays a server error for country XX', async () => {
    mockApi({
      ...routes,
      'POST /orders': apiError(500, 'internal_error', 'Internal server error'),
    })
    await open()
    const user = userEvent.setup()
    await fillValid(user, { country: 'XX' })
    await user.click(screen.getByTestId('checkout-next'))
    await user.click(screen.getByTestId('checkout-terms'))
    await user.click(screen.getByTestId('checkout-next'))
    await user.click(screen.getByTestId('checkout-submit'))
    await waitFor(() => expect(screen.getByTestId('checkout-error')).toHaveTextContent('Internal server error'))
  })

  it('clears the server error when a field is edited or the step changes', async () => {
    mockApi({ ...routes, 'POST /orders': apiError(500, 'internal_error', 'Internal server error') })
    await open()
    const user = userEvent.setup()
    await fillValid(user, { country: 'XX' })
    await user.click(screen.getByTestId('checkout-next'))
    await user.click(screen.getByTestId('checkout-terms'))
    await user.click(screen.getByTestId('checkout-next'))
    await user.click(screen.getByTestId('checkout-submit'))
    await screen.findByTestId('checkout-error')
    await user.click(screen.getByTestId('checkout-back'))
    await user.click(screen.getByTestId('checkout-back'))
    await user.type(screen.getByTestId('checkout-city'), 'x')
    await user.click(screen.getByTestId('checkout-next'))
    await user.click(screen.getByTestId('checkout-next'))
    expect(screen.queryByTestId('checkout-error')).not.toBeInTheDocument()
  })

  it('does not flash the empty state before the first cart fetch', async () => {
    mockApi(routes)
    renderApp('/checkout', { token: 't' })
    expect(screen.queryByTestId('checkout-empty')).not.toBeInTheDocument()
    expect(await screen.findByTestId('checkout-step-1')).toBeInTheDocument()
  })

  it('shows help text about XX near the country select', async () => {
    mockApi(routes)
    await open()
    expect(screen.getByText(/XX\)” triggers a simulated server error/)).toBeInTheDocument()
  })
})
