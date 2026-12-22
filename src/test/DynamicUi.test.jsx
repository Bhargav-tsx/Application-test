import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { ToastProvider, useToast } from '../context/ToastContext'
import DynamicUi from '../pages/DynamicUi'

function Trigger() {
  const { toast } = useToast()
  return (
    <button type="button" onClick={() => toast('Saved!', 'success')}>
      go
    </button>
  )
}

const renderDyn = () =>
  render(
    <MemoryRouter>
      <ToastProvider>
        <DynamicUi />
      </ToastProvider>
    </MemoryRouter>,
  )

describe('Toast', () => {
  it('renders a role=status toast and auto-dismisses after 3s', () => {
    vi.useFakeTimers()
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    )
    fireEvent.click(screen.getByText('go'))
    expect(screen.getByRole('status')).toHaveTextContent('Saved!')
    expect(screen.getByTestId('toast')).toHaveAttribute('data-type', 'success')
    act(() => vi.advanceTimersByTime(2900))
    expect(screen.getByTestId('toast')).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(200))
    expect(screen.queryByTestId('toast')).not.toBeInTheDocument()
  })

  it('can be dismissed manually', async () => {
    const user = userEvent.setup()
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    )
    await user.click(screen.getByText('go'))
    await user.click(screen.getByTestId('toast-close'))
    expect(screen.queryByTestId('toast')).not.toBeInTheDocument()
  })
})

describe('Dynamic UI page', () => {
  it('has an accessible tablist that switches panels with click and arrow keys', async () => {
    const user = userEvent.setup()
    renderDyn()
    expect(screen.getByRole('tablist')).toBeInTheDocument()
    expect(screen.getByTestId('tab-profile')).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByTestId('tabpanel-profile')).toBeVisible()
    await user.click(screen.getByTestId('tab-billing'))
    expect(screen.getByTestId('tab-billing')).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByTestId('tabpanel-billing')).toBeVisible()
    expect(screen.getByTestId('tabpanel-profile')).not.toBeVisible()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('tab-security')).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByTestId('tab-security')).toHaveFocus()
  })

  it('opens a modal dialog, traps focus and closes with Esc', async () => {
    const user = userEvent.setup()
    renderDyn()
    await user.click(screen.getByTestId('open-modal'))
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(screen.getByTestId('modal-input')).toHaveFocus()
    await user.tab()
    expect(screen.getByTestId('modal-close')).toHaveFocus()
    await user.tab()
    expect(screen.getByTestId('modal-input')).toHaveFocus() // wrapped
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByTestId('dialog-outcome')).toHaveTextContent('Modal closed')
    expect(screen.getByTestId('open-modal')).toHaveFocus()
  })

  it('confirm dialog reports confirm/cancel', async () => {
    const user = userEvent.setup()
    renderDyn()
    await user.click(screen.getByTestId('open-confirm'))
    await user.click(screen.getByTestId('confirm-dialog-confirm'))
    expect(screen.getByTestId('dialog-outcome')).toHaveTextContent('Confirmed')
  })

  it('shows lazy content after 2s and enables the delayed button after 3s', () => {
    vi.useFakeTimers()
    renderDyn()
    expect(screen.queryByTestId('lazy-content')).not.toBeInTheDocument()
    expect(screen.getByTestId('delayed-button')).toBeDisabled()
    act(() => vi.advanceTimersByTime(2000))
    expect(screen.getByTestId('lazy-content')).toBeInTheDocument()
    expect(screen.getByTestId('delayed-button')).toBeDisabled()
    act(() => vi.advanceTimersByTime(1000))
    expect(screen.getByTestId('delayed-button')).toBeEnabled()
  })

  it('sorts the table and updates aria-sort; reorders the list with buttons', async () => {
    const user = userEvent.setup()
    renderDyn()
    await user.click(screen.getByTestId('sort-name'))
    expect(screen.getByTestId('sort-th-name')).toHaveAttribute('aria-sort', 'ascending')
    await user.click(screen.getByTestId('sort-name'))
    expect(screen.getByTestId('sort-th-name')).toHaveAttribute('aria-sort', 'descending')
    await user.click(screen.getByTestId('dnd-down-alpha'))
    expect(screen.getByTestId('dnd-order')).toHaveTextContent('Beta, Alpha, Gamma, Delta')
  })
})
