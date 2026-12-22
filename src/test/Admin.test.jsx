import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../api', () => ({
  admin: { getDefects: vi.fn(), setDefects: vi.fn(), reset: vi.fn() },
  users: { list: vi.fn(), create: vi.fn(), enable: vi.fn(), disable: vi.fn() },
}))

import { admin, users } from '../api'
import { ToastProvider } from '../context/ToastContext'
import Admin from '../pages/Admin'

const renderAdmin = () =>
  render(
    <MemoryRouter>
      <ToastProvider>
        <Admin />
      </ToastProvider>
    </MemoryRouter>,
  )

describe('Admin page', () => {
  beforeEach(() => vi.clearAllMocks())

  it('shows a loading state (no checkboxes) until defects load', async () => {
    let resolve
    admin.getDefects.mockReturnValue(new Promise((r) => (resolve = r)))
    users.list.mockResolvedValue([])
    renderAdmin()
    expect(screen.getByTestId('defects-panel')).toBeInTheDocument()
    expect(screen.getByTestId('defects-loading')).toBeInTheDocument()
    expect(screen.queryByTestId('defect-slow_products')).not.toBeInTheDocument()
    resolve({ defects: [{ name: 'slow_products', enabled: true, description: 'd' }] })
    expect(await screen.findByTestId('defect-slow_products')).toBeChecked()
  })

  it('refetches users and defects after Reset data succeeds', async () => {
    admin.getDefects.mockResolvedValue({ defects: [{ name: 'slow_products', enabled: true }] })
    admin.reset.mockResolvedValue({})
    users.list
      .mockResolvedValueOnce([{ id: 9, username: 'stale', role: 'user' }])
      .mockResolvedValue([{ id: 1, username: 'admin', role: 'admin' }])
    renderAdmin()
    const user = userEvent.setup()
    expect(await screen.findByTestId('user-row-stale')).toBeInTheDocument()
    await user.click(screen.getByTestId('reset-data'))
    await user.click(screen.getByTestId('confirm-dialog-confirm'))
    expect(await screen.findByTestId('user-row-admin')).toBeInTheDocument()
    expect(screen.queryByTestId('user-row-stale')).not.toBeInTheDocument()
    expect(admin.getDefects).toHaveBeenCalledTimes(2)
    expect(users.list).toHaveBeenCalledTimes(2)
  })
})
