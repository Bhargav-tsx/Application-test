import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import usePageTitle from '../hooks/usePageTitle'

export function AccessDenied() {
  usePageTitle('Access denied')
  return (
    <section role="alert" data-testid="access-denied">
      <h1>Access denied</h1>
      <p>403 – You do not have permission to view this page.</p>
    </section>
  )
}

export default function ProtectedRoute({ role, children }) {
  const { isAuthenticated, loading, user, sessionError, retrySession } = useAuth()
  const location = useLocation()
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  if (loading) return <p role="status" data-testid="auth-loading">Loading…</p>
  if (sessionError && !user) {
    return (
      <section role="alert" data-testid="session-error">
        <h1>Could not verify session</h1>
        <p>{sessionError.message}</p>
        <button type="button" data-testid="session-error-retry" onClick={retrySession}>
          Retry
        </button>
      </section>
    )
  }
  if (role && user?.role !== role) return <AccessDenied />
  return children
}
