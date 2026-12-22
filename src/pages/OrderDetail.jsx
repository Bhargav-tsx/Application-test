import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { orders as api } from '../api'
import { ErrorState, Loading } from '../components/States'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import usePageTitle from '../hooks/usePageTitle'
import { money } from '../utils/validation'

const PENDING = ['pending']

export default function OrderDetail() {
  const { id } = useParams()
  const { isAdmin } = useAuth()
  const { toast } = useToast()
  const [state, setState] = useState({ status: 'loading' })
  const [busy, setBusy] = useState(false)
  usePageTitle(`Order #${id}`)

  const load = useCallback(() => {
    api
      .get(id)
      .then((order) => setState({ status: 'ok', order }))
      .catch((error) => setState({ status: error.status === 404 ? 'notfound' : 'error', error }))
  }, [id])

  useEffect(() => {
    setState({ status: 'loading' })
    load()
  }, [load])

  const act = async (fn, msg) => {
    setBusy(true)
    try {
      await fn()
      toast(msg, 'success')
    } catch (e) {
      toast(e.message, 'error') // includes 409 illegal transition
    } finally {
      setBusy(false)
      load()
    }
  }

  if (state.status === 'loading') return <Loading testId="order-loading" />
  if (state.status === 'notfound')
    return (
      <section data-testid="order-not-found">
        <h1>Order not found</h1>
        <Link to="/orders">Back to orders</Link>
      </section>
    )
  if (state.status === 'error') return <ErrorState error={state.error} onRetry={load} testId="order-error" />

  const o = state.order
  const s = o.status
  const pending = PENDING.includes(s)
  const canCancel = pending || s === 'paid'

  return (
    <article>
      <p>
        <Link to="/orders">← Back to orders</Link>
      </p>
      <h1>Order #{o.id}</h1>
      <p>
        Status: <span className={`badge badge-${s}`} data-testid="order-status">{s}</span>
      </p>
      <div className="table-wrap">
      <table data-testid="order-items">
        <caption className="sr-only">Order items</caption>
        <thead>
          <tr>
            <th scope="col">Item</th>
            <th scope="col">Qty</th>
            <th scope="col">Price</th>
          </tr>
        </thead>
        <tbody>
          {(o.items ?? []).map((i, idx) => (
            <tr key={i.product_id ?? idx}>
              <td>{i.name}</td>
              <td>{i.quantity}</td>
              <td>{money(i.unit_price)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      <p className="total">
        Total: <strong data-testid="order-total">{money(o.total)}</strong>
      </p>
      {o.shipping && (
        <p data-testid="order-shipping">
          Ship to {o.shipping.full_name}, {o.shipping.address}, {o.shipping.city} {o.shipping.postal_code}, {o.shipping.country}
        </p>
      )}
      <div className="row" role="group" aria-label="Order actions">
        <button type="button" data-testid="order-pay" disabled={busy || !pending} onClick={() => act(() => api.transition(id, 'paid'), 'Order paid')}>
          Pay
        </button>
        <button type="button" data-testid="order-cancel" disabled={busy || !canCancel} onClick={() => act(() => api.cancel(id), 'Order cancelled')}>
          Cancel
        </button>
        {isAdmin && (
          <>
            <button type="button" data-testid="order-ship" disabled={busy || s !== 'paid'} onClick={() => act(() => api.transition(id, 'shipped'), 'Order shipped')}>
              Ship
            </button>
            <button type="button" data-testid="order-deliver" disabled={busy || s !== 'shipped'} onClick={() => act(() => api.transition(id, 'delivered'), 'Order delivered')}>
              Deliver
            </button>
          </>
        )}
      </div>
    </article>
  )
}
