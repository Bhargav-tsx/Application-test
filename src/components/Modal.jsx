import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'

/** Accessible modal: role=dialog, aria-modal, focus trap, Esc closes, restores focus. */
export default function Modal({ title, onClose, children, testId = 'modal', role = 'dialog' }) {
  const ref = useRef(null)
  const titleId = `${testId}-title`

  useEffect(() => {
    const previous = document.activeElement
    const first = ref.current?.querySelector(FOCUSABLE)
    first?.focus()
    return () => previous?.focus?.()
  }, [])

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onClose()
      return
    }
    if (e.key !== 'Tab') return
    const nodes = ref.current.querySelectorAll(FOCUSABLE)
    if (!nodes.length) return
    const first = nodes[0]
    const last = nodes[nodes.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  return createPortal(
    <div className="modal-backdrop" data-testid={`${testId}-backdrop`}>
      <div
        ref={ref}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        className="modal"
        data-testid={testId}
        onKeyDown={onKeyDown}
      >
        <h2 id={titleId}>{title}</h2>
        {children}
      </div>
    </div>,
    document.body,
  )
}

export function ConfirmDialog({ title, message, confirmLabel = 'Confirm', onConfirm, onCancel, testId = 'confirm-dialog' }) {
  return (
    <Modal title={title} onClose={onCancel} testId={testId} role="alertdialog">
      <p>{message}</p>
      <div className="row">
        <button type="button" data-testid={`${testId}-cancel`} onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className="danger" data-testid={`${testId}-confirm`} onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </Modal>
  )
}
