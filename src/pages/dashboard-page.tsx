import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { ArrowRight, ImageIcon, ShieldCheck, UserX, Users } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useAuth } from '@/lib/auth-context'
import { adminsApi, reportsApi, usersApi } from '@/lib/endpoints'
import { errorMessage, formatTaka, roleLabel } from '@/lib/format'
import { STATUS_LABELS } from '@/lib/orders'
import type { SalesReport, SalesTotals, StockLevels } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { RevenueChart } from '@/components/revenue-chart'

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
  const canOrders = can('orders:read')
  const canProducts = can('products:read')

  // limit=1: only the totals are needed.
  const users = useQuery({ queryKey: ['users', 'count'], queryFn: () => usersApi.list({ limit: 1 }), enabled: canUsers })
  const suspended = useQuery({
    queryKey: ['users', 'count', 'suspended'],
    queryFn: () => usersApi.list({ limit: 1, status: 'suspended' }),
    enabled: canUsers,
  })
  const admins = useQuery({ queryKey: ['admins', 'count'], queryFn: () => adminsApi.list({ limit: 1 }), enabled: canAdmins })
  const sales = useQuery({ queryKey: ['reports', 'sales'], queryFn: reportsApi.sales, enabled: canOrders, refetchInterval: 60_000 })
  const stock = useQuery({ queryKey: ['reports', 'stock'], queryFn: reportsApi.stock, enabled: canProducts })

  if (!admin) return null

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Welcome, {admin.name}</h2>
        <p className="text-sm text-muted-foreground">Signed in as {roleLabel(admin.role)}.</p>
      </div>

      {canOrders &&
        (sales.isPending ? (
          <Skeleton className="h-96 w-full" />
        ) : sales.isError ? (
          <p className="text-sm text-destructive">{errorMessage(sales.error)}</p>
        ) : (
          <Sales report={sales.data} />
        ))}

      {(canOrders || canProducts) && (
        <div className="grid gap-4 lg:grid-cols-2">
          {canOrders && sales.data && <BestSellers report={sales.data} />}
          {canProducts && (stock.data ? <LowStock levels={stock.data} /> : <Skeleton className="h-64 w-full" />)}
        </div>
      )}

      {(canUsers || canAdmins) && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {canUsers && <StatCard label="Users" icon={Users} value={users.data?.total} loading={users.isPending} />}
          {canUsers && <StatCard label="Suspended users" icon={UserX} value={suspended.data?.total} loading={suspended.isPending} />}
          {canAdmins && <StatCard label="Admins" icon={ShieldCheck} value={admins.data?.total} loading={admins.isPending} />}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Your permissions</CardTitle>
          <CardDescription>
            {admin.role === 'super_admin' ? 'As super admin you have every permission.' : 'What your account can do. A super admin can change these.'}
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

const PERIODS = [
  { key: 'today', label: 'Today' },
  { key: 'last7Days', label: 'Last 7 days' },
  { key: 'last30Days', label: 'Last 30 days' },
] as const

/** Headline numbers for a period, the open-orders queue, and revenue per day. */
function Sales({ report }: { report: SalesReport }) {
  const [period, setPeriod] = useState<(typeof PERIODS)[number]['key']>('today')
  const t: SalesTotals = report[period]
  const open = report.openOrders

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle>Sales</CardTitle>
            <div className="flex rounded-md border p-0.5 text-sm" role="tablist" aria-label="Period">
              {PERIODS.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  role="tab"
                  aria-selected={period === p.key}
                  onClick={() => setPeriod(p.key)}
                  className={cn('rounded px-2.5 py-1', period === p.key ? 'bg-muted font-medium' : 'text-muted-foreground hover:text-foreground')}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            <div className="flex flex-col gap-1">
              <span className="text-sm text-muted-foreground">Revenue</span>
              <span className="text-5xl font-semibold tracking-tight tabular-nums">{formatTaka(t.revenue)}</span>
              <span className="text-sm text-muted-foreground">
                {formatTaka(t.collected)} collected · {t.cancelled} cancelled
              </span>
            </div>
            <dl className="grid grid-cols-3 gap-4 border-t pt-4">
              <Figure label="Orders" value={t.orders.toLocaleString('en')} />
              <Figure label="Average order" value={formatTaka(t.averageOrder)} />
              <Figure label="Items sold" value={t.itemsSold.toLocaleString('en')} />
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Open orders</CardTitle>
            <CardDescription>Waiting on the team now</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-1">
            {(['pending', 'confirmed', 'processing', 'shipped'] as const).map((s) => (
              <div key={s} className="flex items-center justify-between rounded-md px-2 py-1.5 text-sm odd:bg-muted/50">
                <span>{s === 'pending' ? 'To confirm' : STATUS_LABELS[s]}</span>
                <span className={cn('font-semibold tabular-nums', s === 'pending' && open.pending > 0 && 'text-amber-700 dark:text-amber-400')}>{open[s]}</span>
              </div>
            ))}
            <Button asChild variant="outline" size="sm" className="mt-2 self-start">
              <Link to="/orders">
                Go to orders <ArrowRight />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Revenue per day</CardTitle>
          <CardDescription>
            Last 30 days, excluding cancelled and returned orders · {formatTaka(report.last30Days.revenue)} in total
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RevenueChart days={report.daily} />
        </CardContent>
      </Card>
    </div>
  )
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-xl font-semibold tabular-nums">{value}</dd>
    </div>
  )
}

function Thumb({ src }: { src: string | null }) {
  return (
    <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted">
      {src ? <img src={src} alt="" className="size-full object-cover" /> : <ImageIcon className="size-4 text-muted-foreground" />}
    </div>
  )
}

function BestSellers({ report }: { report: SalesReport }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Best sellers</CardTitle>
        <CardDescription>Units sold in the last 30 days</CardDescription>
      </CardHeader>
      <CardContent>
        {report.bestSellers.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No sales yet.</p>
        ) : (
          <ol className="flex flex-col divide-y">
            {report.bestSellers.map((b, i) => (
              <li key={b.productId} className="flex items-center gap-3 py-2">
                <span className="w-4 text-sm text-muted-foreground tabular-nums">{i + 1}</span>
                <Thumb src={b.image} />
                <Link to={`/products/${b.productId}`} className="line-clamp-1 min-w-0 flex-1 text-sm font-medium hover:underline">
                  {b.title}
                </Link>
                <span className="text-right text-sm tabular-nums">
                  <span className="font-semibold">{b.quantity}</span> <span className="text-muted-foreground">sold</span>
                  <span className="block text-xs text-muted-foreground">{formatTaka(b.revenue)}</span>
                </span>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  )
}

function LowStock({ levels }: { levels: StockLevels }) {
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-1.5">
          <CardTitle>Low stock</CardTitle>
          <CardDescription>
            {levels.outCount} out of stock · {levels.lowCount} with {levels.threshold} or fewer left
          </CardDescription>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to="/stock-history">Stock history</Link>
        </Button>
      </CardHeader>
      <CardContent>
        {levels.variants.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Everything is well stocked.</p>
        ) : (
          <ul className="flex flex-col divide-y">
            {levels.variants.map((v) => (
              <li key={v.variantId} className="flex items-center gap-3 py-2">
                <Thumb src={v.image} />
                <div className="flex min-w-0 flex-1 flex-col">
                  <Link to={`/products/${v.productId}`} className="line-clamp-1 text-sm font-medium hover:underline">
                    {v.title}
                  </Link>
                  <span className="text-xs text-muted-foreground">
                    {v.weight} · {v.flavour} · <span className="font-mono">{v.sku}</span>
                  </span>
                </div>
                {v.stock === 0 ? (
                  <Badge variant="destructive">Out of stock</Badge>
                ) : (
                  <Badge variant="outline" className="tabular-nums">
                    {v.stock} left
                  </Badge>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
