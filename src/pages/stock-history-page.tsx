import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Search, X } from 'lucide-react'
import { reportsApi, type StockMovementParams } from '@/lib/endpoints'
import { errorMessage } from '@/lib/format'
import { MOVEMENT_REASONS, REASON_LABELS } from '@/lib/stock'
import type { MovementReason } from '@/lib/types'
import { useDebounce } from '@/hooks/use-debounce'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Pagination } from '@/components/pagination'
import { StockMovementsTable } from '@/components/stock-movements-table'

const PAGE_SIZE = 25
const ALL = 'all'

/** Every change to stock: orders, cancellations, returns and staff edits. ?product= narrows to one product. */
export function StockHistoryPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const product = searchParams.get('product') ?? undefined
  const [search, setSearch] = useState('')
  const [reason, setReason] = useState<MovementReason | typeof ALL>(ALL)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const q = useDebounce(search.trim())

  const params: StockMovementParams = {
    page,
    limit: PAGE_SIZE,
    ...(q && { q }),
    ...(product && { product }),
    ...(reason !== ALL && { reason }),
    ...(from && { from }),
    ...(to && { to }),
  }
  const { data, isPending, isError, error } = useQuery({
    queryKey: ['stock-movements', params],
    queryFn: () => reportsApi.movements(params),
    placeholderData: keepPreviousData,
  })

  const changed =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v)
      setPage(1)
    }
  const filtered = !!q || reason !== ALL || !!from || !!to || !!product
  const clear = () => {
    setSearch('')
    setReason(ALL)
    setFrom('')
    setTo('')
    setPage(1)
    setSearchParams({})
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-semibold">Stock history</h2>
        <p className="text-sm text-muted-foreground">Every change to a variant's stock, newest first.</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-72">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => changed(setSearch)(e.target.value)}
            placeholder="SKU, product or order number"
            className="pl-8"
            aria-label="Search stock history"
          />
        </div>
        <Select value={reason} onValueChange={(v) => changed(setReason)(v as MovementReason | typeof ALL)}>
          <SelectTrigger className="w-44" aria-label="Reason">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All reasons</SelectItem>
            {MOVEMENT_REASONS.map((r) => (
              <SelectItem key={r} value={r}>
                {REASON_LABELS[r]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input type="date" value={from} max={to || undefined} onChange={(e) => changed(setFrom)(e.target.value)} className="w-40" aria-label="From" />
        <span className="text-sm text-muted-foreground">to</span>
        <Input type="date" value={to} min={from || undefined} onChange={(e) => changed(setTo)(e.target.value)} className="w-40" aria-label="To" />
        {filtered && (
          <Button variant="ghost" size="sm" onClick={clear}>
            <X /> Clear
          </Button>
        )}
      </div>
      {product && data?.data[0] && (
        <p className="text-sm text-muted-foreground">
          Showing <span className="font-medium text-foreground">{data.data[0].title}</span> only.
        </p>
      )}

      <Card className="py-0">
        <CardContent className="px-0">
          {isPending ? (
            <div className="flex flex-col gap-2 p-4">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : isError ? (
            <p className="p-6 text-sm text-destructive">{errorMessage(error)}</p>
          ) : data.data.length === 0 ? (
            <p className="p-10 text-center text-sm text-muted-foreground">
              {filtered ? 'No stock changes match these filters.' : 'No stock changes yet.'}
            </p>
          ) : (
            <StockMovementsTable rows={data.data} />
          )}
        </CardContent>
      </Card>

      {data && data.total > 0 && <Pagination page={page} totalPages={data.totalPages} total={data.total} onPageChange={setPage} />}
    </div>
  )
}
