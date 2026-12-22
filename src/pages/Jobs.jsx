import { useCallback, useEffect, useRef, useState } from 'react'
import { jobs as api } from '../api'
import { ErrorState, Loading } from '../components/States'
import { useToast } from '../context/ToastContext'
import usePageTitle from '../hooks/usePageTitle'

const ACTIVE = ['queued', 'running']
export const POLL_MS = 1000

/** progress may be 0-100 or a 0-1 fraction; completed is always 100. */
export function toPercent(job) {
  if (job.status === 'completed') return 100
  const p = Number(job.progress) || 0
  return Math.max(0, Math.min(100, Math.round(p > 0 && p < 1 ? p * 100 : p)))
}

export default function Jobs() {
  usePageTitle('Jobs')
  const { toast } = useToast()
  const [type, setType] = useState('report')
  const [duration, setDuration] = useState('5')
  const [state, setState] = useState({ status: 'loading', items: [] })
  const [formError, setFormError] = useState('')
  const hasActive = useRef(false)
  const creating = useRef(false)
  const refresh = useCallback(async () => {
    try {
      const items = await api.list()
      hasActive.current = items.some((j) => ACTIVE.includes(j.status))
      setState({ status: 'ok', items })
    } catch (error) {
      setState((s) => (s.status === 'ok' ? s : { status: 'error', items: [], error }))
    }
  }, [])

  useEffect(() => {
    refresh()
    const t = setInterval(() => {
      if (hasActive.current) refresh()
    }, POLL_MS)
    return () => clearInterval(t)
  }, [refresh])

  const create = async (e) => {
    e.preventDefault()
    const d = Number(duration)
    if (!Number.isFinite(d) || d < 1 || d > 30) {
      setFormError('Duration must be between 1 and 30 seconds')
      return
    }
    setFormError('')
    if (creating.current) return
    creating.current = true
    try {
      await api.create(type, d)
      hasActive.current = true
      toast('Job created', 'success')
      refresh()
    } catch (err) {
      setFormError(err.message)
    } finally {
      creating.current = false
    }
  }

  const cancel = async (id) => {
    try {
      await api.cancel(id)
      refresh()
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  return (
    <section>
      <h1>Jobs</h1>
      <form onSubmit={create} aria-label="Create job" className="row" data-testid="job-form" noValidate>
        <label>
          Type
          <select data-testid="job-type" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="report">report</option>
            <option value="export">export</option>
            <option value="fail">fail</option>
          </select>
        </label>
        <label>
          Duration (seconds)
          <input
            type="number"
            min="1"
            max="30"
            step="1"
            data-testid="job-duration"
            value={duration}
            aria-invalid={formError ? 'true' : 'false'}
            onChange={(e) => setDuration(e.target.value)}
          />
        </label>
        <button type="submit" data-testid="job-create">
          Create job
        </button>
      </form>
      {formError && (
        <p role="alert" className="form-error" data-testid="job-form-error">
          {formError}
        </p>
      )}
      {state.status === 'loading' && <Loading testId="jobs-loading" />}
      {state.status === 'error' && <ErrorState error={state.error} onRetry={refresh} testId="jobs-error" />}
      {state.status === 'ok' && state.items.length === 0 && <p className="state" data-testid="jobs-empty">No jobs yet</p>}
      {state.status === 'ok' && state.items.length > 0 && (
        <div className="table-wrap">
        <table data-testid="jobs-table">
          <caption className="sr-only">Jobs</caption>
          <thead>
            <tr>
              <th scope="col">ID</th>
              <th scope="col">Type</th>
              <th scope="col">Status</th>
              <th scope="col">Progress</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {state.items.map((j) => {
              const pct = toPercent(j)
              return (
                <tr key={j.id} data-testid={`job-row-${j.id}`}>
                  <td>{String(j.id).slice(0, 8)}</td>
                  <td>{j.type}</td>
                  <td>
                    <span className={`badge badge-${j.status}`} data-testid={`job-status-${j.id}`}>
                      {j.status}
                    </span>
                  </td>
                  <td>
                    <div
                      className="progress"
                      role="progressbar"
                      aria-label={`Job ${j.id} progress`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={pct}
                      data-testid={`job-progress-${j.id}`}
                    >
                      <div className="progress-bar" style={{ transform: `scaleX(${pct / 100})` }} />
                    </div>
                    <span aria-hidden="true" className="progress-pct">
                      {pct}%
                    </span>
                  </td>
                  <td>
                    <button type="button" data-testid={`job-cancel-${j.id}`} disabled={!ACTIVE.includes(j.status)} onClick={() => cancel(j.id)}>
                      Cancel
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        </div>
      )}
    </section>
  )
}
