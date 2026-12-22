import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Loading } from '../components/States'
import { useCart } from '../context/CartContext'
import { useToast } from '../context/ToastContext'
import usePageTitle from '../hooks/usePageTitle'
import { money } from '../utils/validation'

export default function Cart() {
  usePageTitle('Cart')
  const cart = useCart()
  const { toast } = useToast()
  const [busy, setBusy] = useState(false)

  const run = async (fn, okMsg) => {
    setBusy(true)
    try {
      await fn()
      if (okMsg) toast(okMsg, 'success')
    } catch (e) {
      toast(e.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  if (cart.loading && cart.items.length === 0) return <Loading testId="cart-loading" />

  return (
    <section>
      <h1>Your cart</h1>
      {cart.items.length === 0 ? (
        <p className="state" data-testid="cart-empty">
          Your cart is empty. <Link to="/products">Browse products</Link>
        </p>
      ) : (
        <>
          <div className="table-wrap">
          <table data-testid="cart-table">
            <caption className="sr-only">Cart items</caption>
            <thead>
              <tr>
                <th scope="col">Product</th>
                <th scope="col">Price</th>
                <th scope="col">Quantity</th>
                <th scope="col">Subtotal</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {cart.items.map((i) => {
                const { name, price } = i
                return (
                  <tr key={i.product_id} data-testid={`cart-item-${i.product_id}`}>
                    <td>
                      <Link to={`/products/${i.product_id}`}>{name}</Link>
                    </td>
                    <td>{money(price)}</td>
                    <td>
                      <button
                        type="button"
                        aria-label={`Decrease quantity of ${name}`}
                        data-testid={`cart-dec-${i.product_id}`}
                        disabled={busy || i.quantity <= 1}
                        onClick={() => run(() => cart.update(i.product_id, i.quantity - 1))}
                      >
                        −
                      </button>
                      <span className="qty" data-testid={`cart-qty-${i.product_id}`} aria-label={`Quantity of ${name}`}>
                        {i.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase quantity of ${name}`}
                        data-testid={`cart-inc-${i.product_id}`}
                        disabled={busy || i.quantity >= 99}
                        onClick={() => run(() => cart.update(i.product_id, i.quantity + 1))}
                      >
                        +
                      </button>
                    </td>
                    <td data-testid={`cart-subtotal-${i.product_id}`}>{money(i.line_total)}</td>
                    <td>
                      <button
                        type="button"
                        aria-label={`Remove ${name}`}
                        data-testid={`cart-remove-${i.product_id}`}
                        disabled={busy}
                        onClick={() => run(() => cart.remove(i.product_id), 'Item removed')}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          </div>
          <p className="total">
            Total: <strong data-testid="cart-total">{money(cart.total)}</strong>
          </p>
          <div className="row">
            <button type="button" data-testid="cart-clear" disabled={busy} onClick={() => run(cart.clear, 'Cart cleared')}>
              Clear cart
            </button>
            <Link to="/checkout" className="button" data-testid="cart-checkout">
              Proceed to checkout
            </Link>
          </div>
        </>
      )}
    </section>
  )
}
