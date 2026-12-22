import { useEffect, useRef, useState } from 'react'
import usePageTitle from '../hooks/usePageTitle'

export default function IframeHost() {
  usePageTitle('Iframe Host')
  const frame = useRef(null)
  const [message, setMessage] = useState('')
  const [received, setReceived] = useState('')
  const src = `${window.location.href.split('#')[0]}#/iframe-embed`

  useEffect(() => {
    const onMessage = (e) => {
      if (e.origin !== window.location.origin) return
      if (e.data?.type === 'embed-submit') setReceived(String(e.data.value))
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  const send = (e) => {
    e.preventDefault()
    frame.current?.contentWindow?.postMessage({ type: 'host-message', value: message }, window.location.origin)
  }

  return (
    <section>
      <h1>Iframe host</h1>
      <iframe ref={frame} title="Embedded frame" data-testid="embedded-frame" src={src} className="embedded-frame" />
      <form onSubmit={send} aria-label="Send message to frame" className="row">
        <label>
          Message to frame
          <input data-testid="host-message-input" value={message} onChange={(e) => setMessage(e.target.value)} />
        </label>
        <button type="submit" data-testid="host-send">
          Send to frame
        </button>
      </form>
      <p role="status" data-testid="host-received">
        {received ? `Frame said: ${received}` : 'No message from frame yet'}
      </p>
      <p>
        <a href="#/products" target="_blank" rel="noopener" data-testid="new-tab-link">
          Open products in a new tab
        </a>
      </p>
    </section>
  )
}
