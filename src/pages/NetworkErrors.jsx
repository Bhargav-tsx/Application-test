import { useState } from 'react'
import { request } from '../api/client'
import usePageTitle from '../hooks/usePageTitle'

const call = (path, opts) => request(path, { auth: false, handle401: false, ...opts })

export default function NetworkErrors() {
  usePageTitle('Network Errors')
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)

  const run = async (label, fn) => {
    setBusy(true)
    setResult({ kind: 'loading', text: `${label}: running…` })
    try {
      const data = await fn()
      setResult({ kind: 'success', text: `${label}: success ${JSON.stringify(data)}` })
    } catch (e) {
      const status = e.status ? `HTTP ${e.status} ` : ''
      setResult({ kind: 'error', text: `${label}: ${status}${e.message}` })
    } finally {
      setBusy(false)
    }
  }

  const slow = () =>
    run('Slow request', async () => {
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), 2000)
      try {
        return await call('/delay/3000', { signal: ctrl.signal })
      } catch (e) {
        if (e.name === 'AbortError') throw new Error('Request timed out after 2s (aborted)')
        throw e
      } finally {
        clearTimeout(timer)
      }
    })

  const offline = () =>
    run('Offline', async () => {
      throw new Error('Network error: you appear to be offline (simulated)')
    })

  const rateLimit = () =>
    run('429', async () => {
      for (let n = 1; n <= 8; n++) {
        try {
          await call('/limited')
        } catch (e) {
          if (e.status === 429) throw new Error(`rate limited on request ${n} of 8 — ${e.message}`)
          throw e
        }
      }
      return 'no 429 seen after 8 requests'
    })

  const buttons = [
    ['trigger-500', 'Trigger 500', () => run('500', () => call('/status/500'))],
    ['trigger-404', 'Trigger 404', () => run('404', () => call('/status/404'))],
    ['trigger-429', 'Trigger 429 (up to 8 calls)', rateLimit],
    ['trigger-slow', 'Slow request (3s, 2s timeout)', slow],
    ['trigger-unreachable', 'Unreachable host', () => run('Unreachable', () => call('http://localhost:9/'))],
    ['trigger-offline', 'Simulate offline', offline],
    ['trigger-flaky', 'Flaky endpoint', () => run('Flaky', () => call('/flaky'))],
    ['trigger-health', 'Health check', () => run('Health', () => call('/health'))],
  ]

  return (
    <section>
      <h1>Network errors</h1>
      <div className="row" role="group" aria-label="Network error triggers">
        {buttons.map(([id, label, fn]) => (
          <button key={id} type="button" data-testid={id} onClick={fn} disabled={busy}>
            {label}
          </button>
        ))}
      </div>
      <div
        data-testid="network-result"
        data-kind={result?.kind ?? 'idle'}
        role={result?.kind === 'error' ? 'alert' : 'status'}
        aria-live="polite"
        className={`network-result ${result?.kind ?? ''}`}
      >
        {result ? result.text : 'No request made yet'}
      </div>
    </section>
  )
}
