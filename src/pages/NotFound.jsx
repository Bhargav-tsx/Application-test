import { Link } from 'react-router-dom'
import usePageTitle from '../hooks/usePageTitle'

export default function NotFound() {
  usePageTitle('Page not found')
  return (
    <section data-testid="not-found">
      <h1>404 – Page not found</h1>
      <p>The page you are looking for does not exist.</p>
      <Link to="/" data-testid="not-found-home">
        Go to home
      </Link>
    </section>
  )
}
