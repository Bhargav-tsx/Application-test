import { useEffect, useState } from 'react'

export default function TimingDemo() {
  const [lazy, setLazy] = useState(false)
  const [enabled, setEnabled] = useState(false)
  const [count, setCount] = useState(0)
  const [running, setRunning] = useState(true)

  useEffect(() => {
    const a = setTimeout(() => setLazy(true), 2000)
    const b = setTimeout(() => setEnabled(true), 3000)
    return () => {
      clearTimeout(a)
      clearTimeout(b)
    }
  }, [])

  useEffect(() => {
    if (!running) return undefined
    const t = setInterval(() => setCount((c) => c + 1), 1000)
    return () => clearInterval(t)
  }, [running])

  return (
    <section aria-labelledby="timing-h">
      <h2 id="timing-h">Timing</h2>
      <div aria-live="polite">
        {lazy ? (
          <p data-testid="lazy-content">Lazy content loaded after 2 seconds</p>
        ) : (
          <p data-testid="lazy-placeholder">Loading lazy content…</p>
        )}
      </div>
      <button type="button" data-testid="delayed-button" disabled={!enabled}>
        {enabled ? 'Now enabled' : 'Enabled after 3 seconds'}
      </button>
      <p>
        Counter: <strong data-testid="counter-value">{count}</strong>{' '}
        <button type="button" data-testid="counter-toggle" onClick={() => setRunning(!running)}>
          {running ? 'Pause' : 'Resume'}
        </button>
      </p>
    </section>
  )
}
