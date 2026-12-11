import { useState } from 'react'
import { formatTaka } from '@/lib/format'
import { cn } from '@/lib/utils'

export interface DayPoint {
  /** YYYY-MM-DD */
  date: string
  orders: number
  revenue: number
}

const PLOT_HEIGHT = 180

/** A round axis top and step: 4 gridlines at 1 / 2 / 2.5 / 5 × 10ⁿ. */
const niceScale = (max: number) => {
  if (max <= 0) return { top: 1000, step: 250 }
  const raw = max / 4
  const power = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= raw)!
  return { top: step * 4, step }
}

/** Axis labels: in full under 10,000, compact (10K, 1.5M) when the axis reaches it. */
const axisLabel = (value: number, compact: boolean) => {
  if (!compact) return value.toLocaleString('en')
  if (value >= 1_000_000) return `${+(value / 1_000_000).toFixed(1)}M`
  return `${+(value / 1000).toFixed(1)}K`
}

const dayLabel = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const fullDay = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })

/**
 * Revenue per day as bars (one series, so no legend: the card title names it). Hover or focus a
 * day for its revenue and order count; the table view lists every day without hovering.
 */
export function RevenueChart({ days }: { days: DayPoint[] }) {
  const [active, setActive] = useState<number | null>(null)
  const [asTable, setAsTable] = useState(false)
  const { top, step } = niceScale(Math.max(...days.map((d) => d.revenue)))
  const ticks = Array.from({ length: 5 }, (_, i) => i * step)
  const compact = top >= 10_000
  const labelEvery = Math.ceil(days.length / 6)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-end">
        <div className="flex rounded-md border p-0.5 text-xs">
          {(['Chart', 'Table'] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setAsTable(v === 'Table')}
              className={cn('rounded px-2 py-1', (v === 'Table') === asTable ? 'bg-muted font-medium text-foreground' : 'text-muted-foreground')}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      {asTable ? (
        <div className="max-h-72 overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-card text-left text-muted-foreground">
              <tr>
                <th className="py-1.5 font-normal">Day</th>
                <th className="py-1.5 text-right font-normal">Orders</th>
                <th className="py-1.5 text-right font-normal">Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {[...days].reverse().map((d) => (
                <tr key={d.date}>
                  <td className="py-1.5">{fullDay(d.date)}</td>
                  <td className="py-1.5 text-right tabular-nums">{d.orders}</td>
                  <td className="py-1.5 text-right tabular-nums">{formatTaka(d.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="flex gap-2">
          {/* Y axis */}
          <div className="relative w-10 shrink-0 text-right text-[11px] text-muted-foreground tabular-nums" style={{ height: PLOT_HEIGHT }}>
            {ticks.map((t) => (
              <span key={t} className="absolute right-0 -translate-y-1/2" style={{ bottom: `${(t / top) * 100}%` }}>
                {axisLabel(t, compact)}
              </span>
            ))}
          </div>

          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className="relative" style={{ height: PLOT_HEIGHT }} onPointerLeave={() => setActive(null)}>
              {/* Gridlines: recessive, behind the bars */}
              {ticks.map((t) => (
                <span key={t} aria-hidden className={cn('absolute inset-x-0 h-px', t === 0 ? 'bg-border' : 'bg-border/50')} style={{ bottom: `${(t / top) * 100}%` }} />
              ))}

              <div className="absolute inset-0 flex items-end gap-[2px]" role="list" aria-label="Revenue per day">
                {days.map((d, i) => (
                  // The whole column is the hit target, not just the painted bar.
                  <button
                    key={d.date}
                    type="button"
                    role="listitem"
                    aria-label={`${fullDay(d.date)}: ${formatTaka(d.revenue)}, ${d.orders} ${d.orders === 1 ? 'order' : 'orders'}`}
                    onPointerEnter={() => setActive(i)}
                    onFocus={() => setActive(i)}
                    onBlur={() => setActive(null)}
                    className="group relative flex h-full min-w-0 flex-1 items-end outline-none"
                  >
                    <span
                      className={cn(
                        'w-full rounded-t-[4px] bg-primary transition-opacity',
                        active !== null && active !== i && 'opacity-50',
                        'group-focus-visible:ring-2 group-focus-visible:ring-ring group-focus-visible:ring-offset-1',
                      )}
                      style={{ height: d.revenue ? `max(2px, ${(d.revenue / top) * 100}%)` : 0 }}
                    />
                  </button>
                ))}
              </div>

              {active !== null && (
                <div
                  role="status"
                  className="pointer-events-none absolute top-0 z-10 flex -translate-x-1/2 flex-col rounded-md border bg-popover px-2.5 py-1.5 text-xs whitespace-nowrap text-popover-foreground"
                  style={{ left: `clamp(60px, ${((active + 0.5) / days.length) * 100}%, calc(100% - 60px))` }}
                >
                  <span className="text-sm font-semibold tabular-nums">{formatTaka(days[active]!.revenue)}</span>
                  <span className="text-muted-foreground">
                    {fullDay(days[active]!.date)} · {days[active]!.orders} {days[active]!.orders === 1 ? 'order' : 'orders'}
                  </span>
                </div>
              )}
            </div>

            {/* X axis: a few dates, so labels never collide */}
            <div className="relative h-4 text-[11px] text-muted-foreground">
              {days.map((d, i) =>
                (days.length - 1 - i) % labelEvery === 0 ? (
                  <span
                    key={d.date}
                    className="absolute -translate-x-1/2 whitespace-nowrap"
                    style={{ left: `${((i + 0.5) / days.length) * 100}%` }}
                  >
                    {i === days.length - 1 ? 'Today' : dayLabel(d.date)}
                  </span>
                ) : null,
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
