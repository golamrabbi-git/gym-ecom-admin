import { formatTaka } from './format'
import type { Coupon, CouponState } from './types'

/** "10% off (up to ৳500)" / "৳200 off" */
export const couponOffer = (c: Pick<Coupon, 'type' | 'value' | 'maxDiscount'>) =>
  c.type === 'percent' ? `${c.value}% off${c.maxDiscount ? ` (up to ${formatTaka(c.maxDiscount)})` : ''}` : `${formatTaka(c.value)} off`

/** Today in Dhaka, YYYY-MM-DD (the API judges dates the same way). */
export const dhakaToday = () => new Date(Date.now() + 6 * 3600_000).toISOString().slice(0, 10)

/** Where a coupon stands today. "used_up" when the total limit is reached. */
export const couponState = (c: Coupon, today = dhakaToday()): CouponState | 'used_up' => {
  if (!c.isActive) return 'inactive'
  if (c.startsOn && today < c.startsOn) return 'scheduled'
  if (c.endsOn && today > c.endsOn) return 'expired'
  if (c.usageLimit !== null && c.usedCount >= c.usageLimit) return 'used_up'
  return 'active'
}

export const STATE_LABELS: Record<CouponState | 'used_up', string> = {
  active: 'Active',
  scheduled: 'Scheduled',
  expired: 'Expired',
  inactive: 'Off',
  used_up: 'Used up',
}

export const STATE_CLASSES: Record<CouponState | 'used_up', string> = {
  active: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300',
  scheduled: 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900 dark:bg-sky-950 dark:text-sky-300',
  expired: 'text-muted-foreground',
  inactive: 'text-muted-foreground',
  used_up: 'text-muted-foreground',
}

const day = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

/** "1 Dec 2026 – 31 Dec 2026", "From 1 Dec 2026", "Until …", "Always" */
export const couponDates = (c: Pick<Coupon, 'startsOn' | 'endsOn'>) =>
  c.startsOn && c.endsOn
    ? `${day(c.startsOn)} – ${day(c.endsOn)}`
    : c.startsOn
      ? `From ${day(c.startsOn)}`
      : c.endsOn
        ? `Until ${day(c.endsOn)}`
        : 'No end date'
