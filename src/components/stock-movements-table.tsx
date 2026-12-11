import { Link } from 'react-router'
import { formatDateTime } from '@/lib/orders'
import { byLabel, REASON_LABELS, signed } from '@/lib/stock'
import type { StockMovement } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

/** Stock changes, newest first. `showProduct` adds the product column (off on a product's own page). */
export function StockMovementsTable({ rows, showProduct = true }: { rows: StockMovement[]; showProduct?: boolean }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>When</TableHead>
          {showProduct && <TableHead>Product</TableHead>}
          <TableHead>Variant</TableHead>
          <TableHead>Reason</TableHead>
          <TableHead className="text-right">Change</TableHead>
          <TableHead className="text-right">Stock after</TableHead>
          <TableHead>By</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((m) => (
          <TableRow key={m.id}>
            <TableCell className="whitespace-nowrap text-muted-foreground">{formatDateTime(m.createdAt)}</TableCell>
            {showProduct && (
              <TableCell className="max-w-56">
                <Link to={`/products/${m.productId}`} className="line-clamp-1 font-medium hover:underline">
                  {m.title}
                </Link>
              </TableCell>
            )}
            <TableCell>
              <div className="flex flex-col">
                <span className="whitespace-nowrap">
                  {m.weight} · {m.flavour}
                </span>
                <span className="font-mono text-xs text-muted-foreground">{m.sku}</span>
              </div>
            </TableCell>
            <TableCell>
              <div className="flex flex-col items-start gap-0.5">
                <Badge variant="outline">{REASON_LABELS[m.reason]}</Badge>
                {m.orderNumber && (
                  <Link to={`/orders/${m.orderNumber}`} className="font-mono text-xs text-muted-foreground hover:underline">
                    {m.orderNumber}
                  </Link>
                )}
                {m.note && <span className="text-xs text-muted-foreground">{m.note}</span>}
              </div>
            </TableCell>
            <TableCell
              className={cn(
                'text-right font-semibold tabular-nums',
                m.change > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-foreground',
              )}
            >
              {signed(m.change)}
            </TableCell>
            <TableCell className="text-right tabular-nums">{m.stockAfter}</TableCell>
            <TableCell className="whitespace-nowrap text-muted-foreground">{byLabel(m)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
