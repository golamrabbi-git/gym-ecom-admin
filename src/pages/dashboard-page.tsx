import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { ClipboardCheck, ShieldCheck, UserX, Users } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useAuth } from '@/lib/auth-context'
import { adminsApi, ordersApi, usersApi } from '@/lib/endpoints'
import { roleLabel } from '@/lib/format'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

function StatCard({ label, value, icon: Icon, loading }: { label: string; value?: number; icon: LucideIcon; loading: boolean }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardDescription>{label}</CardDescription>
        <Icon className="size-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        {loading ? <Skeleton className="h-8 w-16" /> : <p className="text-3xl font-semibold tabular-nums">{value ?? '—'}</p>}
      </CardContent>
    </Card>
  )
}

export function DashboardPage() {
  const { admin, can } = useAuth()
  const canUsers = can('users:read')
  const canAdmins = can('admins:read')

  // limit=1: only the totals are needed.
  const users = useQuery({ queryKey: ['users', 'count'], queryFn: () => usersApi.list({ limit: 1 }), enabled: canUsers })
  const suspended = useQuery({
    queryKey: ['users', 'count', 'suspended'],
    queryFn: () => usersApi.list({ limit: 1, status: 'suspended' }),
    enabled: canUsers,
  })
  const admins = useQuery({ queryKey: ['admins', 'count'], queryFn: () => adminsApi.list({ limit: 1 }), enabled: canAdmins })
  const canOrders = can('orders:read')
  const pending = useQuery({
    queryKey: ['orders', 'list', 'count', 'pending'],
    queryFn: () => ordersApi.list({ limit: 1, status: 'pending' }),
    enabled: canOrders,
  })

  if (!admin) return null

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Welcome, {admin.name}</h2>
        <p className="text-sm text-muted-foreground">Signed in as {roleLabel(admin.role)}.</p>
      </div>

      {(canUsers || canAdmins || canOrders) && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {canOrders && (
            <Link to="/orders" className="rounded-xl transition-opacity hover:opacity-80">
              <StatCard label="Orders to confirm" icon={ClipboardCheck} value={pending.data?.total} loading={pending.isPending} />
            </Link>
          )}
          {canUsers && <StatCard label="Users" icon={Users} value={users.data?.total} loading={users.isPending} />}
          {canUsers && (
            <StatCard label="Suspended users" icon={UserX} value={suspended.data?.total} loading={suspended.isPending} />
          )}
          {canAdmins && <StatCard label="Admins" icon={ShieldCheck} value={admins.data?.total} loading={admins.isPending} />}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Your permissions</CardTitle>
          <CardDescription>
            {admin.role === 'super_admin'
              ? 'As super admin you have every permission.'
              : 'What your account can do. A super admin can change these.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {admin.permissions.map((p) => (
            <Badge key={p} variant="outline" className="font-mono">
              {p}
            </Badge>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
