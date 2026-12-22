import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { auth as authApi } from '../api'
import { clearToken, getToken, setToken, setUnauthorizedHandler } from '../api/client'
import { useToast } from './ToastContext'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [token, setTokenState] = useState(() => getToken())
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(() => Boolean(getToken()))
  const [sessionError, setSessionError] = useState(null)
  const { toast } = useToast()
  const navigate = useNavigate()

  const reset = useCallback(() => {
    clearToken()
    setTokenState(null)
    setUser(null)
    setSessionError(null)
  }, [])

  // Restore the user for a stored token. Non-401 failures (e.g. network) keep the token and
  // expose `sessionError` so the UI can offer a retry instead of treating the user as non-admin.
  const verify = useCallback(() => {
    if (!getToken()) return () => {}
    let alive = true
    setLoading(true)
    setSessionError(null)
    authApi
      .me()
      .then((u) => {
        if (alive) setUser(u?.user ?? u)
      })
      .catch((e) => {
        if (alive && e?.status !== 401) setSessionError(e)
      })
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [])
  useEffect(() => verify(), [verify])

  // Global 401 handling.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      reset()
      toast('Session expired', 'error')
      navigate('/login')
    })
    return () => setUnauthorizedHandler(null)
  }, [reset, toast, navigate])

  const login = useCallback(async (username, password, expiresIn) => {
    const res = await authApi.login(username, password, expiresIn)
    setToken(res.access_token)
    setTokenState(res.access_token)
    setUser(res.user)
    setSessionError(null)
    setLoading(false)
    return res
  }, [])

  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } catch {
      /* ignore: token cleared regardless */
    }
    reset()
  }, [reset])

  const value = useMemo(
    () => ({
      token,
      user,
      loading,
      sessionError,
      retrySession: verify,
      isAuthenticated: Boolean(token),
      isAdmin: user?.role === 'admin',
      login,
      logout,
    }),
    [token, user, loading, sessionError, verify, login, logout],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
