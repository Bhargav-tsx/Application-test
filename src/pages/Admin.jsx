import { useCallback, useEffect, useState } from 'react'
import { admin, users as usersApi } from '../api'
import Field from '../components/Field'
import { ConfirmDialog } from '../components/Modal'
import { ErrorState, Loading } from '../components/States'
import { useToast } from '../context/ToastContext'
import usePageTitle from '../hooks/usePageTitle'

/** Backend shape: {defects:[{name,enabled,description}]} -> list + checked map + server-state map. */
function normalizeDefects(data) {
  const list = data?.defects ?? []
  return {
    list,
    map: Object.fromEntries(list.map((d) => [d.name, Boolean(d.enabled)])),
    server: Object.fromEntries(list.map((d) => [d.name, Boolean(d.enabled)])),
  }
}

function UsersPanel({ refreshKey = 0 }) {
  const { toast } = useToast()
  const [state, setState] = useState({ status: 'loading', users: [] })
  const [form, setForm] = useState({ username: '', password: '', role: 'user' })
  const [formError, setFormError] = useState('')

  const load = useCallback(() => {
    usersApi
      .list()
      .then((users) => setState({ status: 'ok', users }))
      .catch((error) => setState({ status: 'error', users: [], error }))
  }, [])
  // refreshKey changes after "Reset data" so the table never shows stale users.
  useEffect(() => load(), [load, refreshKey])

  const create = async (e) => {
    e.preventDefault()
    setFormError('')
    try {
      await usersApi.create(form)
      toast('User created', 'success')
      setForm({ username: '', password: '', role: 'user' })
      load()
    } catch (err) {
      setFormError(err.message)
    }
  }

  const toggle = async (u) => {
    try {
      await (u.disabled ? usersApi.enable(u.id) : usersApi.disable(u.id))
      load()
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  const isDisabled = (u) => Boolean(u.disabled)

  return (
    <section aria-labelledby="users-h">
      <h2 id="users-h">Users</h2>
      {state.status === 'loading' && <Loading testId="users-loading" />}
      {state.status === 'error' && <ErrorState error={state.error} onRetry={load} testId="users-error" />}
      {state.status === 'ok' && (
        <div className="table-wrap">
        <table data-testid="users-table">
          <caption className="sr-only">Users</caption>
          <thead>
            <tr>
              <th scope="col">ID</th>
              <th scope="col">Username</th>
              <th scope="col">Role</th>
              <th scope="col">Status</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {state.users.map((u) => (
              <tr key={u.id} data-testid={`user-row-${u.username}`}>
                <td>{u.id}</td>
                <td>{u.username}</td>
                <td>{u.role}</td>
                <td>{isDisabled(u) ? 'disabled' : 'active'}</td>
                <td>
                  <button type="button" data-testid={`user-toggle-${u.username}`} onClick={() => toggle(u)}>
                    {isDisabled(u) ? 'Enable' : 'Disable'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      )}
      <form onSubmit={create} aria-label="Create user" data-testid="create-user-form">
        <h3>Create user</h3>
        <Field label="Username" testId="new-username">
          {(p) => <input {...p} required value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />}
        </Field>
        <Field label="Password" testId="new-password">
          {(p) => <input {...p} type="password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />}
        </Field>
        <Field label="Role" testId="new-role">
          {(p) => (
            <select {...p} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="user">user</option>
              <option value="admin">admin</option>
            </select>
          )}
        </Field>
        {formError && (
          <p role="alert" className="form-error" data-testid="create-user-error">
            {formError}
          </p>
        )}
        <button type="submit" data-testid="create-user-submit">
          Create user
        </button>
      </form>
    </section>
  )
}

function DefectsPanel({ onReset }) {
  const { toast } = useToast()
  const [state, setState] = useState({ status: 'loading', list: [], map: {}, server: {} })
  const [confirmReset, setConfirmReset] = useState(false)

  const load = useCallback(() => {
    admin
      .getDefects()
      .then((d) => setState({ status: 'ok', ...normalizeDefects(d) }))
      .catch((error) => setState({ status: 'error', error, list: [], map: {}, server: {} }))
  }, [])
  useEffect(() => load(), [load])

  const apply = async () => {
    try {
      const names = Object.keys(state.map)
      const toEnable = names.filter((n) => state.map[n] && !state.server[n])
      const toDisable = names.filter((n) => !state.map[n] && state.server[n])
      if (!toEnable.length && !toDisable.length) {
        toast('No changes to apply', 'info')
        return
      }
      let res = null
      if (toEnable.length) res = await admin.setDefects(true, toEnable)
      if (toDisable.length) res = await admin.setDefects(false, toDisable)
      if (res) setState((s) => ({ ...s, ...normalizeDefects(res) }))
      toast('Defects applied', 'success')
    } catch (e) {
      toast(e.message, 'error')
      load()
    }
  }

  const reset = async () => {
    setConfirmReset(false)
    try {
      await admin.reset()
      toast('Data reset', 'success')
      // backend reset keeps tokens: just refetch defects (show loading, not stale checkboxes) and users
      setState({ status: 'loading', list: [], map: {}, server: {} })
      load()
      onReset?.()
    } catch (e) {
      toast(e.message, 'error')
    }
  }

  return (
    <section aria-labelledby="defects-h" data-testid="defects-panel">
      <h2 id="defects-h">Known defects</h2>
      {/* checkboxes render only once defect state has loaded (no misleading unchecked state) */}
      {state.status === 'loading' && <Loading testId="defects-loading" />}
      {state.status === 'error' && <ErrorState error={state.error} onRetry={load} testId="defects-error" />}
      {state.status === 'ok' && (
        <fieldset>
          <legend>Toggle defects</legend>
          {state.list.length === 0 && <p>No defects available.</p>}
          {state.list.map((d) => (
            <div key={d.name}>
              <label className="inline">
                <input
                  type="checkbox"
                  data-testid={`defect-${d.name}`}
                  checked={Boolean(state.map[d.name])}
                  aria-describedby={`defect-desc-${d.name}`}
                  onChange={(e) => setState((s) => ({ ...s, map: { ...s.map, [d.name]: e.target.checked } }))}
                />
                {d.name}
              </label>
              {d.description && (
                <small id={`defect-desc-${d.name}`} className="hint" data-testid={`defect-desc-${d.name}`}>
                  {d.description}
                </small>
              )}
            </div>
          ))}
        </fieldset>
      )}
      <div className="row">
        <button type="button" data-testid="defects-apply" disabled={state.status !== 'ok'} onClick={apply}>
          Apply
        </button>
        <button type="button" className="danger" data-testid="reset-data" onClick={() => setConfirmReset(true)}>
          Reset data
        </button>
      </div>
      {confirmReset && (
        <ConfirmDialog
          title="Reset data"
          message="Reset all demo data to its initial state?"
          confirmLabel="Reset"
          onConfirm={reset}
          onCancel={() => setConfirmReset(false)}
        />
      )}
    </section>
  )
}

export default function Admin() {
  usePageTitle('Admin')
  const [refreshKey, setRefreshKey] = useState(0)
  return (
    <section>
      <h1>Admin</h1>
      <UsersPanel refreshKey={refreshKey} />
      <DefectsPanel onReset={() => setRefreshKey((k) => k + 1)} />
    </section>
  )
}
