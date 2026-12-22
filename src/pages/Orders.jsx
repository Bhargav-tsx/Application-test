import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { orders as api } from '../api'
import { ErrorState, Loading } from '../components/States'
import usePageTitle from '../hooks/usePageTitle'
import { money } from '../utils/validation'

const STATUSES = ['pending', 'paid', 'shipped', 'delivered', 'cancelled']
const PAGE_SIZE = 10

export default function Orders() {
  usePageTitle('Orders')
  const [params, setParams] = useSearchParams()
  const status = params.get('status') || ''
  const page = Math.max(1, Number(params.get('page')) || 1)
  const [state, setState] = useState({ status: 'loading' })

  const load = useCallback(() => {
    setState({ status: 'loading' })
    api
      .list({ status, page, page_size: PAGE_SIZE })
      .then((data) => setState({ status: 'ok', data }))
      .catch((error) => setState({ status: 'error', error }))
  }, [status, page])

  useEffect(() => load(), [load])

  const update = (changes) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)))
      return next
    })

  const items = state.data?.items ?? []
  const totalPages = state.data?.total_pages ?? 1

  return (
    <section>
      <h1>Orders</h1>
      <label>
        Status
        <select data-testid="order-status-filter" value={status} onChange={(e) => update({ status: e.target.value, page: '' })}>
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </label>
      {state.status === 'loading' && <Loading testId="orders-loading" />}
      {state.status === 'error' && <ErrorState error={state.error} onRetry={load} testId="orders-error" />}
      {state.status === 'ok' && items.length === 0 && (
        <p className="state" data-testid="orders-empty">
          No orders found
        </p>
      )}
      {state.status === 'ok' && items.length > 0 && (
        <div className="table-wrap">
        <table data-testid="orders-table">
          <caption className="sr-only">Orders</caption>
          <thead>
            <tr>
              <th scope="col">Order</th>
              <th scope="col">Status</th>
              <th scope="col">Total</th>
              <th scope="col">Created</th>
            </tr>
          </thead>
          <tbody>
            {items.map((o) => (
              <tr key={o.id} data-testid={`order-row-${o.id}`}>
                <td>
                  <Link to={`/orders/${o.id}`} data-testid={`order-link-${o.id}`}>
                    #{o.id}
                  </Link>
                </td>
                <td>
                  <span className={`badge badge-${o.status}`}>{o.status}</span>
                </td>
                <td>{money(o.total)}</td>
                <td>{o.created_at ? new Date(o.created_at).toLocaleString() : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      )}
      <nav className="pagination" aria-label="Pagination">
        <button type="button" data-testid="pagination-prev" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>
          Previous
        </button>
        <span data-testid="pagination-info">
          Page {page} of {totalPages}
        </span>
        <button type="button" data-testid="pagination-next" disabled={page >= totalPages} onClick={() => update({ page: String(page + 1) })}>
          Next
        </button>
      </nav>
    </section>
  )
}
