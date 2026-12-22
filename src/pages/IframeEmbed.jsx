import { useEffect, useState } from 'react'
import usePageTitle from '../hooks/usePageTitle'

export default function IframeEmbed() {
  usePageTitle('Embedded Frame')
  const [value, setValue] = useState('')
  const [submitted, setSubmitted] = useState('')
  const [received, setReceived] = useState('')

  useEffect(() => {
    const onMessage = (e) => {
      if (e.origin !== window.location.origin) return
      if (e.data?.type === 'host-message') setReceived(String(e.data.value))
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  const submit = (e) => {
    e.preventDefault()
    setSubmitted(value)
    window.parent?.postMessage({ type: 'embed-submit', value }, window.location.origin)
  }

  return (
    <div data-testid="embed-root">
      <h1>Embedded Frame</h1>
      <form onSubmit={submit} aria-label="Embedded form">
        <label htmlFor="embed-input">Message</label>
        <input id="embed-input" data-testid="embed-input" value={value} onChange={(e) => setValue(e.target.value)} />
        <button type="submit" data-testid="embed-submit">
          Send to host
        </button>
      </form>
      {submitted && (
        <p role="status" data-testid="embed-result">
          Submitted: {submitted}
        </p>
      )}
      <p data-testid="embed-received">{received ? `Host said: ${received}` : 'No message from host yet'}</p>
    </div>
  )
}
