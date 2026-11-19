import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { Loader2, ShieldAlert } from 'lucide-react'
import { useAuth } from '@/lib/auth-context'

export function FullScreenLoader() {
  return (
    <div className="flex min-h-svh items-center justify-center bg-background">
      <Loader2 className="size-6 animate-spin text-muted-foreground" aria-label="Loading" />
    </div>
  )
}

/** Renders children only for a signed-in admin; otherwise redirects to /login. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <FullScreenLoader />
  if (status === 'anonymous') return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return children
}

/** Renders children only when the admin has the permission. */
export function RequirePermission({ permission, children }: { permission: string; children: ReactNode }) {
  const { can } = useAuth()
  if (can(permission)) return children
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-24 text-center">
      <ShieldAlert className="size-8 text-muted-foreground" />
      <h2 className="text-lg font-semibold">No access</h2>
      <p className="text-sm text-muted-foreground">
        You need the <code className="rounded bg-muted px-1">{permission}</code> permission to view this page.
      </p>
    </div>
  )
}
