import type { MovementReason, StockMovement } from './types'

export const MOVEMENT_REASONS: MovementReason[] = ['order', 'order_cancelled', 'order_returned', 'adjustment', 'variant_removed']

export const REASON_LABELS: Record<MovementReason, string> = {
  order: 'Order',
  order_cancelled: 'Order cancelled',
  order_returned: 'Order returned',
  adjustment: 'Staff edit',
  variant_removed: 'Variant removed',
}

/** "+5" / "-2" */
export const signed = (n: number) => (n > 0 ? `+${n}` : String(n))

/** Who made the change, in words. */
export const byLabel = (m: StockMovement) =>
  m.by.kind === 'customer' ? `Customer${m.by.name ? ` · ${m.by.name}` : ''}` : m.by.kind === 'admin' ? (m.by.name ?? 'Staff') : 'System'
