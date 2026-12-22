import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mockApi, renderApp } from './utils'

const original = window.matchMedia
const setViewport = (mobile) => {
  window.matchMedia = (query) => ({
    matches: query.includes('max-width: 899px') ? mobile : false,
    media: query,
    addEventListener() {},
    removeEventListener() {},
  })
}

afterEach(() => {
  window.matchMedia = original
})

describe('mobile drawer semantics', () => {
  beforeEach(() => {
    mockApi({})
  })

  it('is a plain non-dialog, non-inert nav on desktop', () => {
    setViewport(false)
    renderApp('/')
    const sidebar = screen.getByTestId('sidebar')
    expect(sidebar).not.toHaveAttribute('role')
    expect(sidebar).not.toHaveAttribute('inert')
    fireEvent.click(screen.getByTestId('menu-toggle'))
    expect(sidebar).not.toHaveAttribute('aria-modal')
  })

  it('is inert while closed and a modal dialog while open on mobile', async () => {
    setViewport(true)
    renderApp('/')
    const sidebar = screen.getByTestId('sidebar')
    expect(sidebar).toHaveAttribute('inert')
    expect(sidebar).not.toHaveAttribute('role')
    fireEvent.click(screen.getByTestId('menu-toggle'))
    expect(sidebar).toHaveAttribute('role', 'dialog')
    expect(sidebar).toHaveAttribute('aria-modal', 'true')
    expect(sidebar).toHaveAccessibleName('Navigation menu')
    expect(sidebar).not.toHaveAttribute('inert')
    await waitFor(() => expect(screen.getByTestId('nav-close')).toHaveFocus())
  })

  it('traps Tab inside the drawer and Esc returns focus to the menu toggle', async () => {
    setViewport(true)
    renderApp('/')
    const user = userEvent.setup()
    await user.click(screen.getByTestId('menu-toggle'))
    const close = screen.getByTestId('nav-close')
    await waitFor(() => expect(close).toHaveFocus())
    // Shift+Tab from the first control wraps to the last control inside the drawer.
    await user.tab({ shift: true })
    const sidebar = screen.getByTestId('sidebar')
    expect(sidebar.contains(document.activeElement)).toBe(true)
    expect(document.activeElement).not.toBe(close)
    // Forward Tab from the last wraps back to the first.
    await user.tab()
    expect(close).toHaveFocus()

    await user.keyboard('{Escape}')
    expect(sidebar).toHaveAttribute('data-open', 'false')
    await waitFor(() => expect(screen.getByTestId('menu-toggle')).toHaveFocus())
    expect(sidebar).not.toHaveAttribute('role')
  })
})
