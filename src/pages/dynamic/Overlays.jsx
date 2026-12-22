import { useRef, useState } from 'react'
import Modal, { ConfirmDialog } from '../../components/Modal'
import { useToast } from '../../context/ToastContext'

const TABS = ['profile', 'billing', 'security']

export function TabsDemo() {
  const [active, setActive] = useState('profile')
  const refs = useRef({})
  const onKey = (e) => {
    const i = TABS.indexOf(active)
    let next = null
    if (e.key === 'ArrowRight') next = TABS[(i + 1) % TABS.length]
    if (e.key === 'ArrowLeft') next = TABS[(i + TABS.length - 1) % TABS.length]
    if (e.key === 'Home') next = TABS[0]
    if (e.key === 'End') next = TABS[TABS.length - 1]
    if (next) {
      e.preventDefault()
      setActive(next)
      refs.current[next]?.focus()
    }
  }
  return (
    <section aria-labelledby="tabs-h">
      <h2 id="tabs-h">Tabs</h2>
      <div role="tablist" aria-label="Settings sections" onKeyDown={onKey}>
        {TABS.map((t) => (
          <button
            key={t}
            ref={(el) => (refs.current[t] = el)}
            role="tab"
            type="button"
            id={`tab-${t}`}
            aria-selected={active === t}
            aria-controls={`tabpanel-${t}`}
            tabIndex={active === t ? 0 : -1}
            data-testid={`tab-${t}`}
            onClick={() => setActive(t)}
          >
            {t[0].toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>
      {TABS.map((t) => (
        <div key={t} role="tabpanel" id={`tabpanel-${t}`} aria-labelledby={`tab-${t}`} hidden={active !== t} data-testid={`tabpanel-${t}`}>
          Content of the {t} tab
        </div>
      ))}
    </section>
  )
}

export function DialogsDemo() {
  const { toast } = useToast()
  const [modal, setModal] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [outcome, setOutcome] = useState('')
  const [native, setNative] = useState('')

  return (
    <section aria-labelledby="dialogs-h">
      <h2 id="dialogs-h">Dialogs and toasts</h2>
      <div className="row">
        <button type="button" data-testid="open-modal" onClick={() => setModal(true)}>
          Open modal
        </button>
        <button type="button" data-testid="open-confirm" onClick={() => setConfirm(true)}>
          Open confirm dialog
        </button>
        <button type="button" data-testid="native-alert" onClick={() => { window.alert('Native alert'); setNative('alert shown') }}>
          Native alert
        </button>
        <button type="button" data-testid="native-confirm" onClick={() => setNative(`confirm: ${window.confirm('Native confirm?')}`)}>
          Native confirm
        </button>
        <button type="button" data-testid="native-prompt" onClick={() => setNative(`prompt: ${window.prompt('Enter a value', 'default')}`)}>
          Native prompt
        </button>
      </div>
      <p data-testid="dialog-outcome" aria-live="polite">{outcome}</p>
      <p data-testid="native-result" aria-live="polite">{native}</p>
      <div className="row">
        <button type="button" data-testid="toast-success" onClick={() => toast('Success toast', 'success')}>
          Success toast
        </button>
        <button type="button" data-testid="toast-error" onClick={() => toast('Error toast', 'error')}>
          Error toast
        </button>
        <button type="button" data-testid="toast-info" onClick={() => toast('Info toast', 'info')}>
          Info toast
        </button>
      </div>
      {modal && (
        <Modal title="Sample modal" onClose={() => { setModal(false); setOutcome('Modal closed') }}>
          <p>This is a modal dialog. Press Esc to close.</p>
          <label>
            Name
            <input data-testid="modal-input" />
          </label>
          <button type="button" data-testid="modal-close" onClick={() => { setModal(false); setOutcome('Modal closed') }}>
            Close
          </button>
        </Modal>
      )}
      {confirm && (
        <ConfirmDialog
          title="Are you sure?"
          message="Please confirm this action."
          onConfirm={() => { setConfirm(false); setOutcome('Confirmed') }}
          onCancel={() => { setConfirm(false); setOutcome('Cancelled') }}
        />
      )}
    </section>
  )
}
