import { fireEvent, screen } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockApi, renderApp } from './utils'

const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8')
const bootScript = /<script>([\s\S]*?)<\/script>/.exec(html)[1]
const runBoot = () => new Function(bootScript)()
const root = document.documentElement

afterEach(() => {
  vi.restoreAllMocks()
  root.removeAttribute('data-theme')
  root.removeAttribute('data-reduce-motion')
  window.history.replaceState(null, '', '/')
})

describe('index.html pre-paint script', () => {
  it('sets data-reduce-motion from ?reduceMotion and persists it', () => {
    window.history.replaceState(null, '', '/?reduceMotion')
    runBoot()
    expect(root).toHaveAttribute('data-reduce-motion', 'true')
    expect(localStorage.getItem('ts_reduce_motion')).toBe('1')
  })

  it('parses a hash-query reduceMotion and clears it with =off', () => {
    window.history.replaceState(null, '', '/#/products?reduceMotion=1')
    runBoot()
    expect(root).toHaveAttribute('data-reduce-motion', 'true')
    root.removeAttribute('data-reduce-motion')
    window.history.replaceState(null, '', '/#/products?reduceMotion=off')
    runBoot()
    expect(root).not.toHaveAttribute('data-reduce-motion')
    expect(localStorage.getItem('ts_reduce_motion')).toBeNull()
  })

  it('does not treat ?reduceMotionX as reduceMotion', () => {
    window.history.replaceState(null, '', '/?reduceMotionX')
    runBoot()
    expect(root).not.toHaveAttribute('data-reduce-motion')
    expect(localStorage.getItem('ts_reduce_motion')).toBeNull()
    window.history.replaceState(null, '', '/#/products?reduceMotionX=1&reduceMotion=false')
    runBoot()
    expect(root).not.toHaveAttribute('data-reduce-motion')
  })

  it('still honours ?reduceMotion and the theme when localStorage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    window.history.replaceState(null, '', '/?reduceMotion')
    expect(() => runBoot()).not.toThrow()
    expect(root).toHaveAttribute('data-reduce-motion', 'true')
    expect(root).toHaveAttribute('data-theme', 'light')
  })

  it('falls back to prefers-color-scheme when storage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const mm = vi.spyOn(window, 'matchMedia').mockImplementation((q) => ({ matches: q.includes('dark'), media: q }))
    runBoot()
    expect(mm).toHaveBeenCalled()
    expect(root).toHaveAttribute('data-theme', 'dark')
  })
})

describe('theme preference', () => {
  it('applies a stored theme and keeps it after toggling', () => {
    localStorage.setItem('ts_theme', 'dark')
    mockApi({})
    renderApp('/')
    expect(root).toHaveAttribute('data-theme', 'dark')
    fireEvent.click(screen.getByTestId('theme-toggle'))
    expect(root).toHaveAttribute('data-theme', 'light')
    expect(localStorage.getItem('ts_theme')).toBe('light')
  })

  it('does not throw when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    mockApi({})
    renderApp('/')
    fireEvent.click(screen.getByTestId('theme-toggle'))
    expect(root).toHaveAttribute('data-theme', 'dark')
  })
})
