import { Dialog } from '@base-ui/react/dialog'
import { Command } from 'cmdk'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { usePreferences } from '../context/PreferencesContext'
import Icon from './Icons'
import { LINKS } from './Nav'

/**
 * Cmd/Ctrl+K command palette. Base UI Dialog (focus trap, Esc, aria) + cmdk (filtering, arrow keys).
 * Keyboard-opened: instant. Pointer-opened: scales from the trigger (transform-origin).
 */
export default function CommandPalette({ triggerRef }) {
  const [open, setOpen] = useState(false)
  const [instant, setInstant] = useState(false)
  const [origin, setOrigin] = useState('50% 0%')
  const navigate = useNavigate()
  const { isAuthenticated, logout } = useAuth()
  const { theme, toggleTheme, reduceMotion, setReduceMotion } = usePreferences()

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setInstant(true)
        setOrigin('50% 0%')
        setOpen((o) => !o)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Pointer open: derive the transform-origin from the trigger button.
  useEffect(() => {
    const el = triggerRef?.current
    if (!el) return undefined
    const onClick = (e) => {
      const r = el.getBoundingClientRect()
      const w = Math.min(576, window.innerWidth - 32)
      const left = Math.max(16, (window.innerWidth - w) / 2)
      const x = Math.max(0, Math.min(w, r.left + r.width / 2 - left))
      setOrigin(`${Math.round(x)}px 0px`)
      setInstant(e.detail === 0) // keyboard-activated click => instant
      setOpen(true)
    }
    el.addEventListener('click', onClick)
    return () => el.removeEventListener('click', onClick)
  }, [triggerRef])

  const run = (fn) => () => {
    setOpen(false)
    fn()
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Backdrop className="palette-backdrop" data-instant={instant ? '' : undefined} />
        <Dialog.Viewport className="palette-viewport">
          <Dialog.Popup
            className="palette"
            data-testid="command-palette"
            data-instant={instant ? '' : undefined}
            style={{ '--palette-origin': origin }}
            aria-label="Command palette"
          >
            <Dialog.Title className="sr-only">Command palette</Dialog.Title>
            <Command label="Command palette" loop>
              <Command.Input data-testid="command-input" placeholder="Type a command or page…" aria-label="Command" autoFocus />
              <Command.List>
                <Command.Empty>No matching commands.</Command.Empty>
                <Command.Group heading="Navigate">
                  {LINKS.map(([to, label, id, icon]) => (
                    <Command.Item key={to} value={`go ${label}`} data-testid={`command-item-${id.replace('nav-', '')}`} onSelect={run(() => navigate(to))}>
                      <Icon name={icon} size={16} />
                      {label}
                    </Command.Item>
                  ))}
                  {!isAuthenticated && (
                    <Command.Item value="go Login" data-testid="command-item-login" onSelect={run(() => navigate('/login'))}>
                      <Icon name="login" size={16} />
                      Login
                    </Command.Item>
                  )}
                </Command.Group>
                <Command.Group heading="Preferences">
                  <Command.Item value="toggle theme dark light" data-testid="command-item-theme" onSelect={run(toggleTheme)}>
                    <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={16} />
                    {theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                  </Command.Item>
                  <Command.Item value="toggle reduce motion animations" data-testid="command-item-motion" onSelect={run(() => setReduceMotion(!reduceMotion))}>
                    <Icon name="motion" size={16} />
                    {reduceMotion ? 'Enable animations' : 'Reduce motion'}
                  </Command.Item>
                  {isAuthenticated && (
                    <Command.Item value="logout sign out" data-testid="command-item-logout" onSelect={run(logout)}>
                      <Icon name="logout" size={16} />
                      Log out
                    </Command.Item>
                  )}
                </Command.Group>
              </Command.List>
            </Command>
            <div className="palette-foot" aria-hidden="true">
              <span><span className="kbd">↑↓</span> navigate</span>
              <span><span className="kbd">↵</span> select</span>
              <span><span className="kbd">esc</span> close</span>
            </div>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
