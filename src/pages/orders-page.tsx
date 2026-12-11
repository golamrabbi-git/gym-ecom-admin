import { useState } from 'react'
import { useNavigate } from 'react-router'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Search, X } from 'lucide-react'
import { ordersApi, type OrderListParams } from '@/lib/endpoints'
import { errorMessage, formatTaka } from '@/lib/format'
import { displayPhone, formatDateTime, ORDER_STATUSES, STATUS_LABELS } from '@/lib/orders'
import type { OrderStatus, PaymentStatus } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useDebounce } from '@/hooks/use-debounce'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { OrderStatusBadge, PaymentBadge } from '@/components/order-badges'
import { Pagination } from '@/components/pagination'

const PAGE_SIZE = 20
const ALL = 'all' // Radix Select can't use an empty value

export function OrdersPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<OrderStatus | typeof ALL>(ALL)
  const [payment, setPayment] = useState<PaymentStatus | typeof ALL>(ALL)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const q = useDebounce(search.trim())

  const params: OrderListParams = {
    page,
    limit: PAGE_SIZE,
    q,
    ...(status !== ALL && { status }),
    ...(payment !== ALL && { paymentStatus: payment }),
    ...(from && { from }),
    ...(to && { to }),
  }
  const { data, isPending, isError, error } = useQuery({
    queryKey: ['orders', 'list', params],
    queryFn: () => ordersApi.list(params),
    placeholderData: keepPreviousData,
  })

  const changed =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v)
      setPage(1)
    }
  const filtered = !!q || payment !== ALL || !!from || !!to
  const allCount = data ? Object.values(data.statusCounts).reduce((a, b) => a + b, 0) : undefined

  return (
    <div className="flex flex-col gap-4">
      {/* Status tabs with counts (the counts follow the other filters). */}
      <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
        {[ALL, ...ORDER_STATUSES].map((s) => {
          const count = s === ALL ? allCount : data?.statusCounts[s as OrderStatus]
          const active = status === s
          return (
            <button
              key={s}
              type="button"
              onClick={() => changed(setStatus)(s as OrderStatus | typeof ALL)}
              className={cn(
                'flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors',
                active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
            >
              {s === ALL ? 'All' : STATUS_LABELS[s as OrderStatus]}
              {count !== undefined && (
                <span
                  className={cn(
                    'rounded-full px-1.5 text-xs tabular-nums',
                    active ? 'bg-primary-foreground/20' : s === 'pending' && count > 0 ? 'bg-amber-100 text-amber-800' : 'bg-muted',
                  )}
                >
                  {count}
                </span>
              )}
            </button>
          )
        })}
      </div>

      <div className="flex flex-col gap-2 lg:flex-row">
        <div className="relative flex-1">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => changed(setSearch)(e.target.value)}
            placeholder="Search order number, name or phone"
            className="pl-8"
          />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
          <Select value={payment} onValueChange={(v) => changed(setPayment)(v as PaymentStatus | typeof ALL)}>
            <SelectTrigger className="w-full sm:w-36" aria-label="Payment">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All payments</SelectItem>
              <SelectItem value="unpaid">Unpaid</SelectItem>
              <SelectItem value="paid">Paid</SelectItem>
              <SelectItem value="refunded">Refunded</SelectItem>
            </SelectContent>
          </Select>
          <Input type="date" value={from} max={to || undefined} onChange={(e) => changed(setFrom)(e.target.value)} aria-label="From date" className="sm:w-40" />
          <Input type="date" value={to} min={from || undefined} onChange={(e) => changed(setTo)(e.target.value)} aria-label="To date" className="sm:w-40" />
          {filtered && (
            <Button
              variant="ghost"
              onClick={() => {
                setSearch('')
                setPayment(ALL)
                setFrom('')
                setTo('')
                setPage(1)
              }}
            >
              <X /> Clear
            </Button>
          )}
        </div>
      </div>

      <Card className="py-0">
        <CardContent className="px-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Order</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead className="hidden lg:table-cell">Deliver to</TableHead>
                <TableHead className="hidden md:table-cell">Items</TableHead>
                <TableHead>Total</TableHead>
                <TableHead className="hidden sm:table-cell">Payment</TableHead>
                <TableHead className="pr-4">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isPending &&
                Array.from({ length: 4 }, (_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={7} className="pl-4">
                      <Skeleton className="h-10 w-full" />
                    </TableCell>
                  </TableRow>
                ))}
              {isError && (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-destructive">
                    {errorMessage(error)}
                  </TableCell>
                </TableRow>
              )}
              {data?.data.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                    {filtered || status !== ALL ? 'No orders match these filters.' : 'No orders yet.'}
                  </TableCell>
                </TableRow>
              )}
              {data?.data.map((o) => (
                <TableRow key={o.id} className="cursor-pointer" onClick={() => navigate(`/orders/${o.number}`)}>
                  <TableCell className="pl-4">
                    <div className="flex flex-col">
                      <span className="font-medium tabular-nums">{o.number}</span>
                      <span className="text-xs text-muted-foreground">{formatDateTime(o.createdAt)}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="line-clamp-1">{o.customer.name}</span>
                      <span className="text-xs text-muted-foreground tabular-nums">{displayPhone(o.customer.phone)}</span>
                    </div>
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground lg:table-cell">
                    {o.address.area}, {o.address.district}
                  </TableCell>
                  <TableCell className="hidden tabular-nums text-muted-foreground md:table-cell">{o.itemCount}</TableCell>
                  <TableCell className="font-medium tabular-nums whitespace-nowrap">{formatTaka(o.total)}</TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <PaymentBadge status={o.paymentStatus} />
                  </TableCell>
                  <TableCell className="pr-4">
                    <OrderStatusBadge status={o.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {data && <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onPageChange={setPage} />}
    </div>
  )
}
