import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import Icon from './Icons'

export const LINKS = [
  ['/', 'Home', 'nav-home', 'home'],
  ['/products', 'Products', 'nav-products', 'bag'],
  ['/cart', 'Cart', 'nav-cart', 'cart'],
  ['/orders', 'Orders', 'nav-orders', 'receipt'],
  ['/admin', 'Admin', 'nav-admin', 'shield'],
  ['/upload', 'Upload', 'nav-upload', 'upload'],
  ['/jobs', 'Jobs', 'nav-jobs', 'activity'],
  ['/dynamic-ui', 'Dynamic UI', 'nav-dynamic-ui', 'layers'],
  ['/iframe-host', 'Iframes', 'nav-iframe-host', 'frame'],
  ['/downloads', 'Downloads', 'nav-downloads', 'download'],
  ['/network-errors', 'Network', 'nav-network-errors', 'wifi'],
]

function NavItem({ to, label, id, icon }) {
  return (
    <NavLink to={to} end={to === '/'} data-testid={id}>
      <Icon name={icon} size={18} />
      <span>{label}</span>
    </NavLink>
  )
}

/** Sidebar content. `onNavigate` lets the mobile drawer close after a link is used. */
export default function Nav({ onNavigate, onClose }) {
  const { user, isAuthenticated, logout } = useAuth()
  const { count } = useCart()
  const name = user ? `${user.username} (${user.role})` : 'Signed in'
  return (
    <nav aria-label="Main navigation" className="nav" data-testid="nav" onClick={(e) => e.target.closest?.('a') && onNavigate?.()}>
      <Link to="/" className="brand">
        <span className="brand-mark" aria-hidden="true">
          <Icon name="bag" size={18} />
        </span>
        <span>Target Shop</span>
      </Link>
      {onClose && (
        <button type="button" className="ghost icon-button sidebar-close" aria-label="Close navigation" data-testid="nav-close" onClick={onClose}>
          <Icon name="x" size={18} />
        </button>
      )}
      <ul className="nav-links">
        {LINKS.map(([to, label, id, icon]) => (
          <li key={to}>
            <NavItem to={to} label={label} id={id} icon={icon} />
            {to === '/cart' && isAuthenticated && (
              <span className="cart-badge" data-testid="cart-badge" aria-label={`Cart items: ${count}`} role="status">
                {count}
              </span>
            )}
          </li>
        ))}
      </ul>
      <div className="nav-user">
        {isAuthenticated ? (
          <>
            <div className="nav-user-row">
              <span className="avatar" aria-hidden="true">
                {(user?.username || '?').slice(0, 1)}
              </span>
              <span className="nav-user-name" data-testid="nav-user">
                {name}
              </span>
            </div>
            <button type="button" data-testid="nav-logout" onClick={logout}>
              <Icon name="logout" size={16} />
              Logout
            </button>
          </>
        ) : (
          <NavLink to="/login" className={({ isActive }) => `nav-login${isActive ? ' active' : ''}`} data-testid="nav-login">
            <Icon name="login" size={16} />
            Login
          </NavLink>
        )}
      </div>
    </nav>
  )
}
