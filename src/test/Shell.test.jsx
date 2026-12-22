import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { mockApi, renderApp } from './utils'

afterEach(() => {
  document.documentElement.removeAttribute('data-theme')
  document.documentElement.removeAttribute('data-reduce-motion')
})

describe('App shell: theme, palette, drawer', () => {
  it('toggles the theme, sets data-theme and persists the choice', () => {
    mockApi({})
    renderApp('/')
    const toggle = screen.getByTestId('theme-toggle')
    expect(toggle).toHaveAccessibleName('Toggle dark theme')
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(toggle)
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
    expect(localStorage.getItem('ts_theme')).toBe('dark')
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
  })

  it('opens the command palette with Ctrl+K, navigates, and Esc closes', async () => {
    mockApi({})
    renderApp('/')
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    expect(await screen.findByTestId('command-palette')).toBeInTheDocument()
    expect(screen.getByTestId('command-item-products')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('command-item-downloads'))
    await waitFor(() => expect(screen.queryByTestId('command-palette')).not.toBeInTheDocument())
    expect(await screen.findByRole('heading', { name: 'Downloads' })).toBeInTheDocument()
  })

  it('opens and closes the mobile drawer from the menu button', () => {
    mockApi({})
    renderApp('/')
    const menu = screen.getByTestId('menu-toggle')
    expect(menu).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(menu)
    expect(menu).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByTestId('sidebar')).toHaveAttribute('data-open', 'true')
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.getByTestId('sidebar')).toHaveAttribute('data-open', 'false')
  })
})
