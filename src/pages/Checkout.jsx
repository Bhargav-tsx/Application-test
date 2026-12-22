import { useState } from 'react'
import { Link } from 'react-router-dom'
import { orders } from '../api'
import Field from '../components/Field'
import { useCart } from '../context/CartContext'
import usePageTitle from '../hooks/usePageTitle'
import { COUNTRIES, money, validateShipping } from '../utils/validation'

const EMPTY = { full_name: '', email: '', address: '', city: '', postal_code: '', country: '' }
const METHODS = [
  ['card', 'Credit card'],
  ['cod', 'Cash on delivery'],
  ['invoice', 'Invoice'],
]

export default function Checkout() {
  const cart = useCart()
  const [step, setStepRaw] = useState(1)
  const [shipping, setShipping] = useState(EMPTY)
  const [touched, setTouched] = useState({})
  const [method, setMethod] = useState('card')
  const [terms, setTerms] = useState(false)
  const [busy, setBusy] = useState(false)
  const [serverError, setServerError] = useState('')
  const [order, setOrder] = useState(null)
  const setStep = (n) => {
    setServerError('')
    setStepRaw(n)
  }

  usePageTitle(order ? 'Order confirmed' : 'Checkout')

  const errors = validateShipping(shipping)
  const shippingValid = Object.keys(errors).length === 0
  const shown = (k) => (touched[k] ? errors[k] : undefined)
  const bind = (k) => ({
    value: shipping[k],
    onChange: (e) => {
      setServerError('')
      setShipping((s) => ({ ...s, [k]: e.target.value }))
      setTouched((t) => ({ ...t, [k]: true }))
    },
    onBlur: () => setTouched((t) => ({ ...t, [k]: true })),
  })

  const submit = async () => {
    setBusy(true)
    setServerError('')
    try {
      const created = await orders.create({
        shipping: { ...shipping, full_name: shipping.full_name.trim(), email: shipping.email.trim() },
        payment_method: method,
      })
      setOrder(created)
      cart.refresh()
    } catch (e) {
      setServerError(e.message)
    } finally {
      setBusy(false)
    }
  }

  if (order) {
    return (
      <section data-testid="order-success" role="status">
        <h1>Thank you! Order confirmed</h1>
        <p>
          Your order id is <strong data-testid="order-id">{order.id}</strong>.
        </p>
        <Link to={`/orders/${order.id}`} data-testid="view-order">
          View order
        </Link>
      </section>
    )
  }

  if (!cart.loading && cart.items.length === 0) {
    return (
      <section>
        <h1>Checkout</h1>
        <p className="state" data-testid="checkout-empty">
          Your cart is empty. <Link to="/products">Browse products</Link>
        </p>
      </section>
    )
  }

  return (
    <section className="narrow">
      <h1>Checkout</h1>
      <ol className="steps" aria-label="Checkout steps" data-testid="checkout-steps">
        {['Shipping', 'Payment', 'Review'].map((s, i) => (
          <li key={s} aria-current={step === i + 1 ? 'step' : undefined} className={step === i + 1 ? 'active' : ''}>
            {i + 1}. {s}
          </li>
        ))}
      </ol>

      {step === 1 && (
        <form aria-label="Shipping details" noValidate onSubmit={(e) => e.preventDefault()} data-testid="checkout-step-1">
          <h2>Step 1: Shipping</h2>
          <Field label="Full name" error={shown('full_name')} testId="checkout-full-name" hint="2–60 characters">
            {(p) => <input {...p} autoComplete="name" {...bind('full_name')} />}
          </Field>
          <Field label="Email" error={shown('email')} testId="checkout-email">
            {(p) => <input {...p} type="email" autoComplete="email" {...bind('email')} />}
          </Field>
          <Field label="Address" error={shown('address')} testId="checkout-address">
            {(p) => <input {...p} autoComplete="street-address" {...bind('address')} />}
          </Field>
          <Field label="City" error={shown('city')} testId="checkout-city">
            {(p) => <input {...p} autoComplete="address-level2" {...bind('city')} />}
          </Field>
          <Field label="Postal code" error={shown('postal_code')} testId="checkout-postal-code" hint="Exactly 5 digits">
            {(p) => <input {...p} inputMode="numeric" autoComplete="postal-code" {...bind('postal_code')} />}
          </Field>
          <Field
            label="Country"
            error={shown('country')}
            testId="checkout-country"
            hint="Demo: choosing “Atlantis (XX)” triggers a simulated server error (HTTP 500) on submit."
          >
            {(p) => (
              <select {...p} {...bind('country')}>
                <option value="">Select a country</option>
                {COUNTRIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <button type="button" data-testid="checkout-next" disabled={!shippingValid} onClick={() => setStep(2)}>
            Next
          </button>
        </form>
      )}

      {step === 2 && (
        <form aria-label="Payment method" onSubmit={(e) => e.preventDefault()} data-testid="checkout-step-2">
          <h2>Step 2: Payment</h2>
          <fieldset>
            <legend>Payment method</legend>
            {METHODS.map(([v, l]) => (
              <label key={v} className="inline">
                <input type="radio" name="payment_method" value={v} checked={method === v} onChange={() => {
                  setServerError('')
                  setMethod(v)
                }} data-testid={`payment-${v}`} />
                {l}
              </label>
            ))}
          </fieldset>
          <label className="inline">
            <input type="checkbox" checked={terms} onChange={(e) => {
              setServerError('')
              setTerms(e.target.checked)
            }} data-testid="checkout-terms" />I accept the terms and conditions
          </label>
          <div className="row">
            <button type="button" data-testid="checkout-back" onClick={() => setStep(1)}>
              Back
            </button>
            <button type="button" data-testid="checkout-next" disabled={!terms} onClick={() => setStep(3)}>
              Next
            </button>
          </div>
        </form>
      )}

      {step === 3 && (
        <section aria-label="Review order" data-testid="checkout-step-3">
          <h2>Step 3: Review &amp; submit</h2>
          <dl data-testid="review-summary">
            <dt>Name</dt>
            <dd>{shipping.full_name.trim()}</dd>
            <dt>Email</dt>
            <dd>{shipping.email}</dd>
            <dt>Address</dt>
            <dd>
              {shipping.address}, {shipping.city} {shipping.postal_code}, {shipping.country}
            </dd>
            <dt>Payment</dt>
            <dd data-testid="review-payment">{method}</dd>
            <dt>Total</dt>
            <dd data-testid="review-total">{money(cart.total)}</dd>
          </dl>
          {serverError && (
            <p role="alert" className="form-error" data-testid="checkout-error">
              {serverError}
            </p>
          )}
          <div className="row">
            <button type="button" data-testid="checkout-back" onClick={() => setStep(2)} disabled={busy}>
              Back
            </button>
            <button type="button" data-testid="checkout-submit" disabled={!shippingValid || !terms || busy} onClick={submit}>
              {busy ? 'Placing order…' : 'Place order'}
            </button>
          </div>
        </section>
      )}
    </section>
  )
}
