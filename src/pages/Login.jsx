import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import Field from '../components/Field'
import { useAuth } from '../context/AuthContext'
import usePageTitle from '../hooks/usePageTitle'

export default function Login() {
  usePageTitle('Login')
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ username: '', password: '', expires: '' })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    const errs = {}
    if (!form.username.trim()) errs.username = 'Username is required'
    if (!form.password) errs.password = 'Password is required'
    if (form.expires && !(Number.isInteger(Number(form.expires)) && Number(form.expires) >= 1 && Number(form.expires) <= 3600))
      errs.expires = 'Expiry must be a whole number of seconds between 1 and 3600'
    setErrors(errs)
    setServerError('')
    if (Object.keys(errs).length) return
    setBusy(true)
    try {
      await login(form.username.trim(), form.password, form.expires ? Number(form.expires) : undefined)
      navigate(location.state?.from || '/products', { replace: true })
    } catch (err) {
      setServerError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="narrow">
      <h1>Login</h1>
      <p className="hint" data-testid="login-hint">
        Demo credentials: admin / Admin123!, user / User123!, disabled / Disabled123! (disabled account)
      </p>
      <form onSubmit={submit} noValidate aria-label="Login form" data-testid="login-form">
        <Field label="Username" error={errors.username} testId="login-username">
          {(p) => <input {...p} autoComplete="username" value={form.username} onChange={set('username')} />}
        </Field>
        <Field label="Password" error={errors.password} testId="login-password">
          {(p) => <input {...p} type="password" autoComplete="current-password" value={form.password} onChange={set('password')} />}
        </Field>
        <Field
          label="Short-lived token (expires_in seconds)"
          error={errors.expires}
          testId="login-expires"
          hint="Optional, 1–3600. Use a small value (e.g. 5) to test token expiry."
        >
          {(p) => <input {...p} type="number" min="1" max="3600" step="1" value={form.expires} onChange={set('expires')} />}
        </Field>
        {serverError && (
          <p role="alert" className="form-error" data-testid="login-error">
            {serverError}
          </p>
        )}
        <button type="submit" data-testid="login-submit" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </section>
  )
}
