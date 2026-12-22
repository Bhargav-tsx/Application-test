import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { cart as cartApi } from '../api'
import { useAuth } from './AuthContext'

const CartContext = createContext(null)

export function CartProvider({ children }) {
  const { token } = useAuth()
  const [cart, setCart] = useState({ items: [], total: 0 })
  const [loading, setLoading] = useState(Boolean(token))
  const [error, setError] = useState(null)

  const refresh = useCallback(async () => {
    if (!token) {
      setCart({ items: [], total: 0 })
      return null
    }
    setLoading(true)
    try {
      const c = await cartApi.get()
      setCart(c)
      setError(null)
      return c
    } catch (e) {
      setError(e)
      return null
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    refresh()
  }, [refresh])

  const mutate = useCallback(
    async (fn) => {
      await fn()
      return refresh()
    },
    [refresh],
  )

  const value = useMemo(
    () => ({
      ...cart,
      loading,
      error,
      count: cart.items.reduce((s, i) => s + (Number(i.quantity) || 0), 0),
      refresh,
      add: (id, qty) => mutate(() => cartApi.add(id, qty)),
      update: (id, qty) => mutate(() => cartApi.update(id, qty)),
      remove: (id) => mutate(() => cartApi.remove(id)),
      clear: () => mutate(() => cartApi.clear()),
    }),
    [cart, loading, error, refresh, mutate],
  )
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used within CartProvider')
  return ctx
}
