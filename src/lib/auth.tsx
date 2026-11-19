import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { onSessionExpired, refreshSession, session } from './api'
import { AuthContext, type AuthStatus } from './auth-context'
import { authApi } from './endpoints'
import type { Admin } from './types'

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<AuthStatus>(() => (session.wasSignedIn() ? 'loading' : 'anonymous'))
  const [admin, setAdminState] = useState<Admin | null>(null)

  const signOutLocally = useCallback(() => {
    session.clear()
    setAdminState(null)
    setStatus('anonymous')
    queryClient.clear()
  }, [queryClient])

  // Restore the session after a reload: swap the refresh cookie for an access token, then load the admin.
  useEffect(() => {
    if (!session.wasSignedIn()) return
    let cancelled = false
    refreshSession()
      .then((ok) => {
        if (!ok) throw new Error('Session expired')
        return authApi.me()
      })
      .then(({ admin }) => {
        if (cancelled) return
        setAdminState(admin)
        setStatus('authenticated')
      })
      .catch(() => {
        if (!cancelled) signOutLocally()
      })
    return () => {
      cancelled = true
    }
  }, [signOutLocally])

  useEffect(() => onSessionExpired(signOutLocally), [signOutLocally])

  const login = useCallback(async (email: string, password: string) => {
    const { admin, ...tokens } = await authApi.login({ email, password })
    session.save(tokens)
    setAdminState(admin)
    setStatus('authenticated')
  }, [])

  const logout = useCallback(() => {
    signOutLocally()
    // Revoke on the server and clear the cookie; the local sign-out already happened, so ignore failures.
    authApi.logout().catch(() => {})
  }, [signOutLocally])

  const can = useCallback(
    (...permissions: string[]) => !!admin && permissions.every((p) => admin.permissions.includes(p)),
    [admin],
  )

  const value = useMemo(
    () => ({ status, admin, login, logout, setAdmin: setAdminState, can }),
    [status, admin, login, logout, can],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
