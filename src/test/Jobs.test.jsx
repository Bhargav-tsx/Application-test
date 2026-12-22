import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../api', () => ({
  jobs: { list: vi.fn(), create: vi.fn(), cancel: vi.fn() },
}))

import { jobs } from '../api'
import { ToastProvider } from '../context/ToastContext'
import Jobs, { toPercent } from '../pages/Jobs'

const flush = () => act(async () => { await vi.advanceTimersByTimeAsync(0) })
const tick = (ms) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })

describe('toPercent', () => {
  it('normalises progress values', () => {
    expect(toPercent({ status: 'running', progress: 40 })).toBe(40)
    expect(toPercent({ status: 'running', progress: 0.5 })).toBe(50)
    expect(toPercent({ status: 'completed', progress: 0 })).toBe(100)
    expect(toPercent({ status: 'running', progress: 250 })).toBe(100)
  })
})

describe('Jobs page polling', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('polls every second while a job is active and stops when it completes', async () => {
    vi.useFakeTimers()
    const states = [
      [{ id: 'j1', type: 'report', status: 'running', progress: 10 }],
      [{ id: 'j1', type: 'report', status: 'running', progress: 50 }],
      [{ id: 'j1', type: 'report', status: 'completed', progress: 100 }],
    ]
    let i = 0
    jobs.list.mockImplementation(async () => states[Math.min(i++, states.length - 1)])
    render(
      <MemoryRouter>
        <ToastProvider>
          <Jobs />
        </ToastProvider>
      </MemoryRouter>,
    )
    await flush()
    const bar = () => screen.getByTestId('job-progress-j1')
    expect(bar()).toHaveAttribute('role', 'progressbar')
    expect(bar()).toHaveAttribute('aria-valuenow', '10')
    expect(screen.getByTestId('job-cancel-j1')).toBeEnabled()

    await tick(1000)
    expect(bar()).toHaveAttribute('aria-valuenow', '50')
    await tick(1000)
    expect(bar()).toHaveAttribute('aria-valuenow', '100')
    expect(screen.getByTestId('job-status-j1')).toHaveTextContent('completed')
    expect(screen.getByTestId('job-cancel-j1')).toBeDisabled()

    const callsAfterDone = jobs.list.mock.calls.length
    await tick(3000)
    expect(jobs.list.mock.calls.length).toBe(callsAfterDone)
  })

  it('shows job-form-error (no native validation block) for 0, -1 and empty duration', async () => {
    jobs.list.mockResolvedValue([])
    render(
      <MemoryRouter>
        <ToastProvider>
          <Jobs />
        </ToastProvider>
      </MemoryRouter>,
    )
    const user = userEvent.setup()
    await screen.findByTestId('jobs-empty')
    expect(screen.getByTestId('job-form')).toHaveAttribute('novalidate')
    const input = screen.getByTestId('job-duration')
    for (const v of ['0', '-1']) {
      await user.clear(input)
      await user.type(input, v)
      await user.click(screen.getByTestId('job-create'))
      expect(await screen.findByTestId('job-form-error')).toBeInTheDocument()
    }
    await user.clear(input)
    await user.click(screen.getByTestId('job-create'))
    expect(screen.getByTestId('job-form-error')).toBeInTheDocument()
    expect(jobs.create).not.toHaveBeenCalled()
  })

  it('shows the empty state', async () => {
    vi.useFakeTimers()
    jobs.list.mockResolvedValue([])
    render(
      <MemoryRouter>
        <ToastProvider>
          <Jobs />
        </ToastProvider>
      </MemoryRouter>,
    )
    await flush()
    expect(screen.getByTestId('jobs-empty')).toBeInTheDocument()
  })
})
