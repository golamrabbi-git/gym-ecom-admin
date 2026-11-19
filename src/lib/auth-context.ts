import { createContext, useContext } from 'react'
import type { Admin } from './types'

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous'

export interface AuthContextValue {
  status: AuthStatus
  admin: Admin | null
  login: (email: string, password: string) => Promise<void>
  logout: () => void
  /** Replace the stored admin (e.g. after editing your own profile). */
  setAdmin: (admin: Admin) => void
  /** True when the signed-in admin has every listed permission. */
  can: (...permissions: string[]) => boolean
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
