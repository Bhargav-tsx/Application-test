import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { USER, apiError, mockApi, renderApp } from './utils'

const AUTH = { 'GET /auth/me': USER, 'GET /cart': { items: [], total: 0, count: 0 } }

describe('page contracts: states and document titles', () => {
  it('NotFound shows its testids, heading, home link and title', async () => {
    mockApi({})
    renderApp('/no/such/page')
    expect(await screen.findByTestId('not-found')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '404 – Page not found' })).toBeInTheDocument()
    expect(screen.getByTestId('not-found-home')).toHaveAttribute('href', '/')
    expect(document.title).toBe('Page not found – Target Shop')
  })

  it('Cart empty state', async () => {
    mockApi(AUTH)
    renderApp('/cart', { token: 't' })
    expect(await screen.findByTestId('cart-empty')).toHaveTextContent('Your cart is empty.')
    expect(screen.getByRole('link', { name: 'Browse products' })).toBeInTheDocument()
    expect(document.title).toBe('Cart – Target Shop')
  })

  it('Orders empty state', async () => {
    mockApi({ ...AUTH, 'GET /orders': { items: [], total: 0, page: 1, page_size: 10, total_pages: 1 } })
    renderApp('/orders', { token: 't' })
    expect(await screen.findByTestId('orders-empty')).toHaveTextContent('No orders found')
    expect(document.title).toBe('Orders – Target Shop')
  })

  it('OrderDetail shows order-not-found on 404', async () => {
    mockApi({ ...AUTH, 'GET /orders/999': apiError(404, 'not_found', 'Order not found') })
    renderApp('/orders/999', { token: 't' })
    expect(await screen.findByTestId('order-not-found')).toHaveTextContent('Order not found')
    expect(screen.getByRole('link', { name: 'Back to orders' })).toBeInTheDocument()
    expect(document.title).toBe('Order #999 – Target Shop')
  })

  it('Upload submit is disabled until a file is chosen', async () => {
    mockApi({ ...AUTH, 'GET /upload': { items: [] } })
    renderApp('/upload', { token: 't' })
    expect(await screen.findByTestId('upload-form')).toBeInTheDocument()
    expect(screen.getByTestId('upload-submit')).toBeDisabled()
    expect(await screen.findByTestId('upload-empty')).toBeInTheDocument()
    expect(document.title).toBe('Upload – Target Shop')
  })

  it('public pages set their titles', async () => {
    mockApi({})
    renderApp('/downloads')
    expect(await screen.findByRole('heading', { name: 'Downloads' })).toBeInTheDocument()
    expect(document.title).toBe('Downloads – Target Shop')
  })
})
