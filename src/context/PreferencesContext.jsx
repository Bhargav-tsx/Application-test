import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

export const THEME_KEY = 'ts_theme'
export const MOTION_KEY = 'ts_reduce_motion'

const PreferencesContext = createContext(null)

function systemTheme() {
  try {
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

function storedTheme() {
  try {
    const v = window.localStorage.getItem(THEME_KEY)
    return v === 'light' || v === 'dark' ? v : null
  } catch {
    return null
  }
}

const motionForced = () => {
  const v = document.documentElement.getAttribute('data-reduce-motion')
  return v !== null && v !== 'false'
}

/**
 * Theme (light/dark) + forced reduced-motion preference.
 * - Theme: stored choice (localStorage `ts_theme`) wins, otherwise follows prefers-color-scheme live.
 * - Reduced motion: `<html data-reduce-motion>` (set pre-paint by index.html from localStorage
 *   `ts_reduce_motion=1` or a `?reduceMotion` query), plus the OS `prefers-reduced-motion` media query
 *   (handled purely in CSS: tokens.css disables all animations/transitions in both cases).
 *   All storage access is try/catch guarded so blocked storage never throws.
 */
export function PreferencesProvider({ children }) {
  const [stored, setStored] = useState(storedTheme)
  const [system, setSystem] = useState(systemTheme)
  const [forced, setForced] = useState(motionForced)
  const theme = stored ?? system

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)')
    if (!mq?.addEventListener) return undefined
    const on = () => setSystem(mq.matches ? 'dark' : 'light')
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  // Keep in sync if something else (automation, devtools) toggles the attribute.
  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return undefined
    const mo = new MutationObserver(() => setForced(motionForced()))
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-reduce-motion'] })
    return () => mo.disconnect()
  }, [])

  const setTheme = useCallback((t) => {
    try {
      window.localStorage.setItem(THEME_KEY, t)
    } catch {
      /* storage blocked: theme still applies for this session */
    }
    setStored(t)
  }, [])

  const toggleTheme = useCallback(() => setTheme(theme === 'dark' ? 'light' : 'dark'), [theme, setTheme])

  const setReduceMotion = useCallback((on) => {
    try {
      if (on) window.localStorage.setItem(MOTION_KEY, '1')
      else window.localStorage.removeItem(MOTION_KEY)
    } catch {
      /* ignore */
    }
    if (on) document.documentElement.setAttribute('data-reduce-motion', 'true')
    else document.documentElement.removeAttribute('data-reduce-motion')
    setForced(on)
  }, [])

  const value = useMemo(
    () => ({ theme, setTheme, toggleTheme, reduceMotion: forced, setReduceMotion }),
    [theme, setTheme, toggleTheme, forced, setReduceMotion],
  )

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  )
}

const FALLBACK = {
  theme: 'light',
  setTheme: () => {},
  toggleTheme: () => {},
  reduceMotion: false,
  setReduceMotion: () => {},
}

/** Safe outside the provider (isolated component tests): returns inert defaults. */
export function usePreferences() {
  return useContext(PreferencesContext) ?? FALLBACK
}
