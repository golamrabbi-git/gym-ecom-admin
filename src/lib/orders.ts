import type { OrderStatus, PaymentStatus } from './types'

export const ORDER_STATUSES: OrderStatus[] = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'returned']

export const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  processing: 'Processing',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  returned: 'Returned',
}

export const PAYMENT_LABELS: Record<PaymentStatus, string> = {
  unpaid: 'Unpaid',
  paid: 'Paid',
  refunded: 'Refunded',
}

/** Button text for moving an order to a status. */
export const STATUS_ACTIONS: Record<OrderStatus, string> = {
  pending: 'Mark pending',
  confirmed: 'Confirm order',
  processing: 'Start packing',
  shipped: 'Mark shipped',
  delivered: 'Mark delivered',
  cancelled: 'Cancel order',
  returned: 'Mark returned',
}

export const PAYMENT_ACTIONS: Record<PaymentStatus, string> = {
  unpaid: 'Mark unpaid',
  paid: 'Mark paid',
  refunded: 'Mark refunded',
}

/** What happens when staff take an action, shown in the confirm dialog. */
export const STATUS_HINTS: Partial<Record<OrderStatus, string>> = {
  confirmed: 'You have checked the order with the customer, usually by phone.',
  shipped: 'The parcel is with the courier. A tracking number is required.',
  delivered: 'The customer received it. A cash on delivery order is marked paid at the same time.',
  cancelled: 'The order stops here and its items go back into stock. This cannot be undone.',
  returned: 'The customer sent it back. Choose whether the items go back into stock.',
}

/** Badge colours per status. */
export const STATUS_CLASSES: Record<OrderStatus, string> = {
  pending: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
  confirmed: 'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300',
  processing: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-300',
  shipped: 'bg-violet-100 text-violet-800 dark:bg-violet-500/20 dark:text-violet-300',
  delivered: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300',
  cancelled: 'bg-muted text-muted-foreground',
  returned: 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300',
}

export const PAYMENT_CLASSES: Record<PaymentStatus, string> = {
  unpaid: 'border-border text-muted-foreground',
  paid: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300',
  refunded: 'bg-muted text-muted-foreground',
}

/** "+8801712345678" -> "01712345678" for display. */
export const displayPhone = (phone: string) => (phone.startsWith('+880') ? `0${phone.slice(4)}` : phone)

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
