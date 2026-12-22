import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { products as api } from '../api'
import { ErrorState } from '../components/States'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useToast } from '../context/ToastContext'
import usePageTitle from '../hooks/usePageTitle'
import { money } from '../utils/validation'

const SORTS = [
  ['', 'Default'],
  ['name', 'Name (A–Z)'],
  ['-name', 'Name (Z–A)'],
  ['price', 'Price (low to high)'],
  ['-price', 'Price (high to low)'],
  ['created_at', 'Oldest first'],
  ['-created_at', 'Newest first'],
  ['stock', 'Stock (low to high)'],
  ['-stock', 'Stock (high to low)'],
  ['sku', 'SKU'],
]
const PAGE_SIZES = [6, 12, 24]

export default function Products() {
  usePageTitle('Products')
  const [params, setParams] = useSearchParams()
  const { isAuthenticated } = useAuth()
  const cart = useCart()
  const { toast } = useToast()
  const navigate = useNavigate()
  const location = useLocation()

  const get = (k, d = '') => params.get(k) ?? d
  const page = Math.max(1, Number(get('page', 1)) || 1)
  const pageSize = Number(get('page_size', 12)) || 12
  const [local, setLocal] = useState({ q: get('q'), min_price: get('min_price'), max_price: get('max_price') })
  const adding = useRef(false)
  const [categories, setCategories] = useState([])
  const [state, setState] = useState({ status: 'loading', data: null, error: null })

  const update = useCallback(
    (changes, resetPage = true) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          Object.entries(changes).forEach(([k, v]) => (v === '' || v == null ? next.delete(k) : next.set(k, String(v))))
          if (resetPage) next.delete('page')
          return next
        },
        { replace: true },
      ),
    [setParams],
  )

  // Debounced text filters (300ms).
  useEffect(() => {
    const t = setTimeout(() => {
      const differs = ['q', 'min_price', 'max_price'].some((k) => (params.get(k) ?? '') !== local[k])
      if (differs) update(local)
    }, 300)
    return () => clearTimeout(t)
  }, [local, params, update])

  // Navigating to /products with no params (e.g. nav link) resets filters to defaults.
  useEffect(() => {
    if (location.search === '') setLocal({ q: '', min_price: '', max_price: '' })
  }, [location.key, location.search])

  useEffect(() => {
    api.categories().then((c) => setCategories(Array.isArray(c) ? c : (c?.items ?? []))).catch(() => {})
  }, [])

  const query = params.toString()
  const load = useCallback(() => {
    const ctrl = new AbortController()
    setState((s) => ({ ...s, status: 'loading', error: null }))
    const p = new URLSearchParams(query)
    api
      .list(
        {
          page: p.get('page') || 1,
          page_size: p.get('page_size') || 12,
          sort: p.get('sort'),
          q: p.get('q'),
          category: p.get('category'),
          min_price: p.get('min_price'),
          max_price: p.get('max_price'),
        },
        ctrl.signal,
      )
      .then((data) => setState({ status: 'ok', data, error: null }))
      .catch((error) => error.name !== 'AbortError' && setState({ status: 'error', data: null, error }))
    return () => ctrl.abort()
  }, [query])

  useEffect(() => load(), [load])

  const addToCart = async (p) => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: location.pathname + location.search } })
      return
    }
    if (adding.current) return
    adding.current = true
    try {
      await cart.add(p.id, 1)
      toast(`${p.name} added to cart`, 'success')
    } catch (e) {
      toast(e.message, 'error')
    } finally {
      adding.current = false
    }
  }

  const items = state.data?.items ?? []
  const totalPages = state.data?.total_pages ?? 1

  return (
    <section>
      <h1>Products</h1>
      <form className="filters" role="search" aria-label="Product filters" onSubmit={(e) => e.preventDefault()}>
        <label>
          Search
          <input
            type="search"
            data-testid="product-search"
            value={local.q}
            onChange={(e) => setLocal((l) => ({ ...l, q: e.target.value }))}
            placeholder="Search products"
          />
        </label>
        <label>
          Category
          <select data-testid="product-category" value={get('category')} onChange={(e) => update({ category: e.target.value })}>
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label>
          Min price
          <input
            type="number"
            min="0"
            data-testid="product-min-price"
            value={local.min_price}
            onChange={(e) => setLocal((l) => ({ ...l, min_price: e.target.value }))}
          />
        </label>
        <label>
          Max price
          <input
            type="number"
            min="0"
            data-testid="product-max-price"
            value={local.max_price}
            onChange={(e) => setLocal((l) => ({ ...l, max_price: e.target.value }))}
          />
        </label>
        <label>
          Sort by
          <select data-testid="product-sort" value={get('sort')} onChange={(e) => update({ sort: e.target.value })}>
            {SORTS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </form>

      {state.status === 'loading' && (
        <ul className="product-grid" data-testid="products-skeleton" aria-busy="true" aria-label="Loading products">
          {Array.from({ length: 6 }, (_, i) => (
            <li key={i} className="card skeleton" aria-hidden="true" />
          ))}
        </ul>
      )}
      {state.status === 'error' && <ErrorState error={state.error} onRetry={load} testId="products-error" />}
      {state.status === 'ok' && items.length === 0 && (
        <p className="state" data-testid="products-empty">
          No products found
        </p>
      )}
      {state.status === 'ok' && items.length > 0 && (
        <>
          <p aria-live="polite" data-testid="products-total">
            {state.data.total} product(s)
          </p>
          <ul className="product-grid" data-testid="product-list">
            {items.map((p) => (
              <li key={p.id} className="card" data-testid={`product-card-${p.id}`}>
                <h2>
                  <Link to={`/products/${p.id}`} data-testid={`product-link-${p.id}`}>
                    {p.name}
                  </Link>
                </h2>
                <p className="muted">
                  {p.category} · SKU {p.sku}
                </p>
                <p className="price" data-testid={`product-price-${p.id}`}>
                  {money(p.price)}
                </p>
                <p className="muted">{p.stock > 0 ? `${p.stock} in stock` : 'Out of stock'}</p>
                <button type="button" data-testid={`add-to-cart-${p.id}`} onClick={() => addToCart(p)} disabled={p.stock <= 0}>
                  Add to cart
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <nav className="pagination" aria-label="Pagination">
        <button type="button" data-testid="pagination-prev" disabled={page <= 1} onClick={() => update({ page: page - 1 }, false)}>
          Previous
        </button>
        <span data-testid="pagination-info" aria-live="polite">
          Page {page} of {Math.max(1, totalPages)}
        </span>
        <button
          type="button"
          data-testid="pagination-next"
          disabled={page >= Math.max(1, totalPages)}
          onClick={() => update({ page: page + 1 }, false)}
        >
          Next
        </button>
        <label>
          Page size
          <select data-testid="page-size" value={pageSize} onChange={(e) => update({ page_size: e.target.value })}>
            {PAGE_SIZES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      </nav>
    </section>
  )
}
