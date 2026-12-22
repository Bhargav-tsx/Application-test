import { Link } from 'react-router-dom'
import usePageTitle from '../hooks/usePageTitle'

const CARDS = [
  ['/products', 'Products', 'Browse, search, filter and paginate the catalog.'],
  ['/cart', 'Cart', 'Review items and proceed to checkout.'],
  ['/checkout', 'Checkout', 'Multi-step form with validation.'],
  ['/orders', 'Orders', 'Order list, details and status transitions.'],
  ['/admin', 'Admin', 'Role-gated users and known defects.'],
  ['/upload', 'Upload', 'File upload with server-side validation.'],
  ['/jobs', 'Jobs', 'Async jobs with progress polling.'],
  ['/dynamic-ui', 'Dynamic UI', 'Widgets for automation practice.'],
  ['/iframe-host', 'Iframes', 'Iframe, postMessage and new tab.'],
  ['/downloads', 'Downloads', 'Server and client-generated downloads.'],
  ['/network-errors', 'Network errors', 'Trigger 4xx/5xx, slow and failed requests.'],
]

export default function Home() {
  usePageTitle('Home')
  return (
    <section>
      <h1>Welcome to Target Shop</h1>
      <p>A demo application used as a system under test for UI and API automation.</p>
      <ul className="card-grid">
        {CARDS.map(([to, title, text]) => (
          <li key={to} className="card">
            <h2>
              <Link to={to} data-testid={`home-link-${to.slice(1)}`}>
                {title}
              </Link>
            </h2>
            <p>{text}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
