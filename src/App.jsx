import { useCallback, useEffect, useRef, useState } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import CommandPalette from './components/CommandPalette'
import ErrorBoundary from './components/ErrorBoundary'
import Icon from './components/Icons'
import Nav from './components/Nav'
import ProtectedRoute from './components/ProtectedRoute'
import ThemeToggle from './components/ThemeToggle'
import { AuthProvider } from './context/AuthContext'
import { CartProvider } from './context/CartContext'
import { PreferencesProvider } from './context/PreferencesContext'
import { ToastProvider } from './context/ToastContext'
import Admin from './pages/Admin'
import Cart from './pages/Cart'
import Checkout from './pages/Checkout'
import Downloads from './pages/Downloads'
import DynamicUi from './pages/DynamicUi'
import Home from './pages/Home'
import IframeEmbed from './pages/IframeEmbed'
import IframeHost from './pages/IframeHost'
import Jobs from './pages/Jobs'
import Login from './pages/Login'
import NetworkErrors from './pages/NetworkErrors'
import NotFound from './pages/NotFound'
import OrderDetail from './pages/OrderDetail'
import Orders from './pages/Orders'
import ProductDetail from './pages/ProductDetail'
import Products from './pages/Products'
import Upload from './pages/Upload'

function Layout() {
  const { pathname } = useLocation()
  const embed = pathname === '/iframe-embed'
  const [drawer, setDrawer] = useState(false)
  const [mobile, setMobile] = useState(() => window.matchMedia?.('(max-width: 899px)').matches ?? false)
  const triggerRef = useRef(null)
  const menuRef = useRef(null)
  const sidebarRef = useRef(null)
  const focusAfter = useRef(null)
  const guard = (el, role) => <ProtectedRoute role={role}>{el}</ProtectedRoute>

  /** target: 'menu' returns focus to the menu button, 'main' to the page, null leaves it. */
  const closeDrawer = useCallback((target) => {
    focusAfter.current = target || null
    setDrawer(false)
  }, [])

  // Move focus once the drawer has closed (app-main is no longer inert at this point).
  useEffect(() => {
    if (drawer || !focusAfter.current) return
    const target = focusAfter.current === 'menu' ? menuRef.current : document.getElementById('main')
    focusAfter.current = null
    target?.focus()
  }, [drawer])

  useEffect(() => {
    const mq = window.matchMedia?.('(max-width: 899px)')
    if (!mq?.addEventListener) return undefined
    const onMq = () => {
      setMobile(mq.matches)
      if (!mq.matches) setDrawer(false)
    }
    mq.addEventListener('change', onMq)
    return () => mq.removeEventListener('change', onMq)
  }, [])

  useEffect(() => {
    if (!drawer) return undefined
    sidebarRef.current?.querySelector('[data-testid="nav-close"]')?.focus()
    const onKey = (e) => {
      if (e.key === 'Escape') {
        closeDrawer('menu')
        return
      }
      if (e.key !== 'Tab') return
      const items = [...(sidebarRef.current?.querySelectorAll('a[href], button:not(:disabled), input, select, textarea, [tabindex]:not([tabindex="-1"])') ?? [])]
      if (items.length === 0) {
        e.preventDefault()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (!sidebarRef.current?.contains(active)) {
        e.preventDefault()
        first.focus()
      } else if (e.shiftKey && active === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && active === last) {
        e.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [drawer, closeDrawer])

  const routes = (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/products" element={<Products />} />
      <Route path="/products/:id" element={<ProductDetail />} />
      <Route path="/cart" element={guard(<Cart />)} />
      <Route path="/checkout" element={guard(<Checkout />)} />
      <Route path="/orders" element={guard(<Orders />)} />
      <Route path="/orders/:id" element={guard(<OrderDetail />)} />
      <Route path="/admin" element={guard(<Admin />, 'admin')} />
      <Route path="/upload" element={guard(<Upload />)} />
      <Route path="/jobs" element={guard(<Jobs />)} />
      <Route path="/dynamic-ui" element={<DynamicUi />} />
      <Route path="/iframe-host" element={<IframeHost />} />
      <Route path="/iframe-embed" element={<IframeEmbed />} />
      <Route path="/downloads" element={<Downloads />} />
      <Route path="/network-errors" element={<NetworkErrors />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  )

  if (embed) {
    return (
      <main id="main" tabIndex={-1} className="embed">
        {routes}
      </main>
    )
  }

  return (
    <div className="app-shell">
      <a
        href="#main"
        className="skip-link"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('main')?.focus()
        }}
      >
        Skip to content
      </a>
      <aside
        ref={sidebarRef}
        className="sidebar"
        data-open={drawer}
        data-testid="sidebar"
        {...(mobile && drawer ? { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Navigation menu' } : {})}
        inert={(mobile && !drawer) || undefined}
      >
        <Nav onNavigate={() => drawer && closeDrawer('main')} onClose={() => closeDrawer('menu')} />
      </aside>
      <div className="scrim" data-open={drawer} aria-hidden="true" onClick={() => closeDrawer('menu')} />
      <div className="app-main" inert={drawer || undefined}>
        <header className="topbar">
          <button
            ref={menuRef}
            type="button"
            className="ghost icon-button menu-toggle"
            aria-label="Open navigation"
            aria-expanded={drawer}
            data-testid="menu-toggle"
            onClick={() => setDrawer(true)}
          >
            <Icon name="menu" size={20} />
          </button>
          <span className="topbar-spacer" />
          <button ref={triggerRef} type="button" className="palette-trigger" data-testid="command-trigger" aria-label="Open command palette" aria-keyshortcuts="Control+K Meta+K">
            <Icon name="search" size={16} />
            <span>Jump to…</span>
            <kbd className="kbd" aria-hidden="true">
              Ctrl K
            </kbd>
          </button>
          <ThemeToggle />
        </header>
        <main id="main" tabIndex={-1} className="content">
          <div className="page" key={pathname}>
            {routes}
          </div>
        </main>
      </div>
      <CommandPalette triggerRef={triggerRef} />
    </div>
  )
}

/** Must be rendered inside a Router (HashRouter in main.jsx, MemoryRouter in tests). */
export default function App() {
  return (
    <ErrorBoundary>
      <PreferencesProvider>
        <ToastProvider>
          <AuthProvider>
            <CartProvider>
              <Layout />
            </CartProvider>
          </AuthProvider>
        </ToastProvider>
      </PreferencesProvider>
    </ErrorBoundary>
  )
}

