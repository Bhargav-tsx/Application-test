import { useCallback, useEffect, useRef, useState } from 'react'
import { files } from '../api'
import { ErrorState, Loading } from '../components/States'
import usePageTitle from '../hooks/usePageTitle'

const nameOf = (f) => (typeof f === 'string' ? f : (f.name ?? f.filename ?? f.stored_name ?? ''))

export default function Upload() {
  usePageTitle('Upload')
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [list, setList] = useState({ status: 'loading', items: [] })
  const input = useRef(null)

  const load = useCallback(() => {
    files
      .list()
      .then((items) => setList({ status: 'ok', items }))
      .catch((e) => setList({ status: 'error', items: [], error: e }))
  }, [])
  useEffect(() => load(), [load])

  const submit = async (e) => {
    e.preventDefault()
    if (!file) return
    setBusy(true)
    setError('')
    setResult(null)
    try {
      const res = await files.upload(file)
      setResult(res)
      setFile(null)
      if (input.current) input.current.value = ''
      load()
    } catch (err) {
      setError(`${err.status ? `(${err.status}) ` : ''}${err.message}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section>
      <h1>Upload</h1>
      <form onSubmit={submit} aria-label="Upload file" data-testid="upload-form">
        <label htmlFor="upload-file">Choose a file</label>
        <input
          id="upload-file"
          ref={input}
          type="file"
          data-testid="upload-input"
          aria-describedby="upload-hint"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
        <p id="upload-hint" className="hint" data-testid="upload-hint">
          Max 1 MB. Allowed types: png, jpeg, pdf, txt, csv. (The server validates; larger or other files return 413 / 415.)
        </p>
        {file && (
          <p data-testid="upload-selected">
            Selected: {file.name} ({file.size} bytes)
          </p>
        )}
        <button type="submit" data-testid="upload-submit" disabled={!file || busy}>
          {busy ? 'Uploading…' : 'Upload'}
        </button>
      </form>
      {error && (
        <p role="alert" className="form-error" data-testid="upload-error">
          {error}
        </p>
      )}
      {result && (
        <p role="status" className="form-success" data-testid="upload-result">
          Uploaded successfully: {nameOf(result) || 'file'}
        </p>
      )}
      <h2>Uploaded files</h2>
      {list.status === 'loading' && <Loading testId="upload-list-loading" />}
      {list.status === 'error' && <ErrorState error={list.error} onRetry={load} testId="upload-list-error" />}
      {list.status === 'ok' && list.items.length === 0 && <p data-testid="upload-empty">No files uploaded yet</p>}
      {list.items.length > 0 && (
        <ul data-testid="upload-list">
          {list.items.map((f, i) => {
            const name = nameOf(f)
            // Unique per entry even when the same file name is uploaded twice.
            const uid = f?.id != null ? String(f.id) : `${name}-${i}`
            return (
              <li key={uid} data-testid={`upload-item-${uid}`}>
                {name}
                {f.size != null && ` (${f.size} bytes)`}{' '}
                <a href={files.url(name)} download data-testid={`download-link-${uid}`}>
                  Download
                </a>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
