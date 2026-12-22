import { useId } from 'react'

/** Labelled form field with inline role=alert error and aria-invalid. */
export default function Field({ label, name, error, children, hint, testId }) {
  const id = useId()
  const errId = `${id}-err`
  const hintId = `${id}-hint`
  const control = children({
    id,
    name,
    'aria-invalid': error ? 'true' : 'false',
    'aria-describedby': [error && errId, hint && hintId].filter(Boolean).join(' ') || undefined,
    'data-testid': testId,
  })
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {control}
      {hint && (
        <small id={hintId} className="hint">
          {hint}
        </small>
      )}
      {error && (
        <p id={errId} role="alert" className="field-error" data-testid={`${testId}-error`}>
          {error}
        </p>
      )}
    </div>
  )
}
