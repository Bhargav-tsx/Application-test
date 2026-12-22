import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'

const ToastContext = createContext(null)
export const TOAST_MS = 3000

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const nextId = useRef(1)

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), [])
  const toast = useCallback(
    (message, type = 'info') => {
      const id = nextId.current++
      setToasts((t) => [...t, { id, message, type }])
      setTimeout(() => dismiss(id), TOAST_MS)
      return id
    },
    [dismiss],
  )
  const value = useMemo(() => ({ toast, dismiss }), [toast, dismiss])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-region" data-testid="toast-region">
        {toasts.map((t) => (
          <div key={t.id} role="status" className={`toast toast-${t.type}`} data-testid="toast" data-type={t.type}>
            <span>{t.message}</span>
            <button type="button" aria-label="Dismiss notification" data-testid="toast-close" onClick={() => dismiss(t.id)}>
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}
