import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { apiError, mockApi, renderApp } from './utils'

const item = (id) => ({ id, sku: `SKU-${id}`, name: `Product ${id}`, description: 'd', price: 9.99, category: 'Books', stock: 5 })
const page = (items, extra = {}) => ({ items, total: items.length, page: 1, page_size: 12, total_pages: 1, ...extra })

describe('Products catalog', () => {
  it('shows a loading skeleton, then results', async () => {
    mockApi({ 'GET /products': page([item(1), item(2)]), 'GET /products/categories': ['Books'] })
    renderApp('/products')
    expect(screen.getByTestId('products-skeleton')).toBeInTheDocument()
    expect(await screen.findByTestId('product-card-1')).toHaveTextContent('Product 1')
    expect(screen.getByTestId('product-card-2')).toBeInTheDocument()
    expect(screen.queryByTestId('products-skeleton')).not.toBeInTheDocument()
    expect(document.title).toBe('Products – Target Shop')
  })

  it('shows the empty state', async () => {
    mockApi({ 'GET /products': page([]), 'GET /products/categories': [] })
    renderApp('/products')
    expect(await screen.findByTestId('products-empty')).toHaveTextContent('No products found')
  })

  it('shows an error state and retries', async () => {
    let calls = 0
    mockApi({
      'GET /products': () => (++calls === 1 ? apiError(500, 'internal', 'Boom') : page([item(1)])),
      'GET /products/categories': [],
    })
    renderApp('/products')
    expect(await screen.findByTestId('products-error')).toHaveTextContent('Boom')
    await userEvent.setup().click(screen.getByTestId('products-error-retry'))
    expect(await screen.findByTestId('product-card-1')).toBeInTheDocument()
  })

  it('paginates with next/prev', async () => {
    const fetchMock = mockApi({
      'GET /products': (u) => {
        const p = Number(u.searchParams.get('page') || 1)
        return page([item(p)], { page: p, total: 2, total_pages: 2 })
      },
      'GET /products/categories': [],
    })
    renderApp('/products')
    await screen.findByTestId('product-card-1')
    expect(screen.getByTestId('pagination-prev')).toBeDisabled()
    const user = userEvent.setup()
    await user.click(screen.getByTestId('pagination-next'))
    expect(await screen.findByTestId('product-card-2')).toBeInTheDocument()
    expect(screen.getByTestId('pagination-info')).toHaveTextContent('Page 2 of 2')
    expect(screen.getByTestId('pagination-next')).toBeDisabled()
    expect(fetchMock.mock.calls.some(([u]) => u.includes('page=2'))).toBe(true)
    await user.click(screen.getByTestId('pagination-prev'))
    expect(await screen.findByTestId('product-card-1')).toBeInTheDocument()
  })

  it('debounces search and sends q to the API', async () => {
    const fetchMock = mockApi({ 'GET /products': page([item(1)]), 'GET /products/categories': [] })
    renderApp('/products')
    await screen.findByTestId('product-card-1')
    await userEvent.setup().type(screen.getByTestId('product-search'), 'abc')
    await waitFor(() => expect(fetchMock.mock.calls.some(([u]) => u.includes('q=abc'))).toBe(true), { timeout: 2000 })
    expect(fetchMock.mock.calls.filter(([u]) => u.includes('q=a&') || u.endsWith('q=a')).length).toBe(0)
  })

  it('shows Page 1 of 1 when there are no results (total_pages 0)', async () => {
    mockApi({ 'GET /products': page([], { total: 0, total_pages: 0 }), 'GET /products/categories': [] })
    renderApp('/products')
    await screen.findByTestId('products-empty')
    expect(screen.getByTestId('pagination-info')).toHaveTextContent('Page 1 of 1')
    expect(screen.getByTestId('pagination-next')).toBeDisabled()
  })

  it('resets filters when navigating to /products via the nav link with no params', async () => {
    const fetchMock = mockApi({ 'GET /products': page([item(1)]), 'GET /products/categories': [] })
    renderApp('/products?q=abc')
    await screen.findByTestId('product-card-1')
    expect(screen.getByTestId('product-search')).toHaveValue('abc')
    await userEvent.setup().click(screen.getByTestId('nav-products'))
    await waitFor(() => expect(screen.getByTestId('product-search')).toHaveValue(''))
    await waitFor(() => {
      const last = fetchMock.mock.calls.filter(([u]) => u.includes('/products?')).at(-1)[0]
      expect(last).not.toContain('q=abc')
    })
  })

  it('redirects to login when adding to cart unauthenticated', async () => {
    mockApi({ 'GET /products': page([item(1)]), 'GET /products/categories': [] })
    renderApp('/products')
    await userEvent.setup().click(await screen.findByTestId('add-to-cart-1'))
    expect(await screen.findByTestId('login-form')).toBeInTheDocument()
  })
})
