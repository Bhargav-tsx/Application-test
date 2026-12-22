import Icon from './Icons'

export function ErrorState({ error, onRetry, testId = 'error-state' }) {
  return (
    <div role="alert" className="state state-error" data-testid={testId}>
      <p>
        <Icon name="alert" size={18} />
        <span>{error?.message || 'Something went wrong'}</span>
      </p>
      {onRetry && (
        <button type="button" data-testid={`${testId}-retry`} onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  )
}

export function Loading({ label = 'Loading…', testId = 'loading' }) {
  return (
    <p role="status" className="state state-loading" data-testid={testId}>
      <span>{label}</span>
      <span className="skeleton-lines" aria-hidden="true">
        <span className="skeleton-line" />
        <span className="skeleton-line" />
      </span>
    </p>
  )
}
