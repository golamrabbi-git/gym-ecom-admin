import { useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { MoreHorizontal, Pencil, Plus, Power, Search, Trash2 } from 'lucide-react'
import { useAuth } from '@/lib/auth-context'
import { couponDates, couponOffer, couponState, STATE_CLASSES, STATE_LABELS } from '@/lib/coupons'
import { couponsApi } from '@/lib/endpoints'
import { errorMessage, formatTaka } from '@/lib/format'
import type { Coupon, CouponState } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useDebounce } from '@/hooks/use-debounce'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Pagination } from '@/components/pagination'
import { CouponDialog } from './coupon-dialog'

const PAGE_SIZE = 20
const TABS: { key: CouponState | 'all'; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'scheduled', label: 'Scheduled' },
  { key: 'expired', label: 'Expired' },
  { key: 'inactive', label: 'Off' },
]

type DialogState = { mode: 'create' } | { mode: 'edit'; coupon: Coupon } | null

export function CouponsPage() {
  const { can } = useAuth()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [tab, setTab] = useState<CouponState | 'all'>('all')
  const [page, setPage] = useState(1)
  const [dialog, setDialog] = useState<DialogState>(null)
  const [toDelete, setToDelete] = useState<Coupon | null>(null)
  const q = useDebounce(search.trim())

  const params = { page, limit: PAGE_SIZE, ...(q && { q }), ...(tab !== 'all' && { state: tab }) }
  const { data, isPending, isError, error } = useQuery({
    queryKey: ['coupons', 'list', params],
    queryFn: () => couponsApi.list(params),
    placeholderData: keepPreviousData,
  })
  const coupons = data?.data ?? []
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['coupons'] })

  const toggle = useMutation({
    mutationFn: (c: Coupon) => couponsApi.update(c.id, { isActive: !c.isActive }),
    onSuccess: ({ coupon }) => {
      toast.success(`${coupon.code} switched ${coupon.isActive ? 'on' : 'off'}`)
      void invalidate()
    },
    onError: (err) => toast.error(errorMessage(err)),
  })
  const remove = useMutation({
    mutationFn: (id: string) => couponsApi.remove(id),
    onSuccess: () => {
      toast.success('Coupon deleted')
      void invalidate()
    },
    onError: (err) => toast.error(errorMessage(err)),
  })

  const canUpdate = can('coupons:update')
  const canDelete = can('coupons:delete')
  const COLS = 6

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            placeholder="Search code or description"
            className="pl-8"
            aria-label="Search coupons"
          />
        </div>
        {can('coupons:create') && (
          <Button onClick={() => setDialog({ mode: 'create' })}>
            <Plus /> New coupon
          </Button>
        )}
      </div>

      <div className="-mx-1 flex gap-1 overflow-x-auto px-1" role="tablist" aria-label="Coupon state">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => {
              setTab(t.key)
              setPage(1)
            }}
            className={cn(
              'shrink-0 rounded-md px-3 py-1.5 text-sm transition-colors',
              tab === t.key ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <Card className="py-0">
        <CardContent className="px-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Code</TableHead>
                <TableHead>Discount</TableHead>
                <TableHead className="hidden md:table-cell">Dates</TableHead>
                <TableHead className="text-right">Used</TableHead>
                <TableHead>State</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {isPending &&
                Array.from({ length: 3 }, (_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={COLS} className="pl-4">
                      <Skeleton className="h-9 w-full" />
                    </TableCell>
                  </TableRow>
                ))}
              {isError && (
                <TableRow>
                  <TableCell colSpan={COLS} className="py-10 text-center text-destructive">
                    {errorMessage(error)}
                  </TableCell>
                </TableRow>
              )}
              {data && coupons.length === 0 && (
                <TableRow>
                  <TableCell colSpan={COLS} className="py-10 text-center text-muted-foreground">
                    {q || tab !== 'all' ? 'No coupons match.' : 'No coupons yet. Create the first one.'}
                  </TableCell>
                </TableRow>
              )}
              {coupons.map((c) => {
                const state = couponState(c)
                return (
                  <TableRow key={c.id}>
                    <TableCell className="pl-4">
                      <div className="flex flex-col">
                        <span className="font-mono font-medium">{c.code}</span>
                        {c.description && <span className="line-clamp-1 text-xs text-muted-foreground">{c.description}</span>}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span>{couponOffer(c)}</span>
                        <span className="text-xs text-muted-foreground">
                          {c.minSubtotal > 0 ? `Orders from ${formatTaka(c.minSubtotal)}` : 'Any order'}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="hidden whitespace-nowrap text-muted-foreground md:table-cell">{couponDates(c)}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {c.usedCount}
                      <span className="text-muted-foreground">{c.usageLimit !== null && ` / ${c.usageLimit}`}</span>
                      <span className="block text-xs text-muted-foreground">
                        {c.perCustomerLimit === 1 ? 'once each' : `${c.perCustomerLimit}× each`}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={STATE_CLASSES[state]}>
                        {STATE_LABELS[state]}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {(canUpdate || canDelete) && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${c.code}`}>
                              <MoreHorizontal />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {canUpdate && (
                              <>
                                <DropdownMenuItem onClick={() => setDialog({ mode: 'edit', coupon: c })}>
                                  <Pencil /> Edit
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => toggle.mutate(c)}>
                                  <Power /> Switch {c.isActive ? 'off' : 'on'}
                                </DropdownMenuItem>
                              </>
                            )}
                            {canDelete && c.usedCount === 0 && (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem variant="destructive" onClick={() => setToDelete(c)}>
                                  <Trash2 /> Delete
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {data && data.total > 0 && <Pagination page={page} totalPages={data.totalPages} total={data.total} onPageChange={setPage} />}

      <CouponDialog
        open={!!dialog}
        onOpenChange={(open) => !open && setDialog(null)}
        coupon={dialog?.mode === 'edit' ? dialog.coupon : null}
        onSaved={() => void invalidate()}
      />
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={`Delete ${toDelete?.code}?`}
        description="This permanently deletes the coupon. Only coupons that were never used can be deleted; used ones can be switched off."
        onConfirm={() => toDelete && remove.mutate(toDelete.id)}
      />
    </div>
  )
}
