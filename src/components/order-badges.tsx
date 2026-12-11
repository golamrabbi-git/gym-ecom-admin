import { Badge } from '@/components/ui/badge'
import { PAYMENT_CLASSES, PAYMENT_LABELS, STATUS_CLASSES, STATUS_LABELS } from '@/lib/orders'
import type { OrderStatus, PaymentStatus } from '@/lib/types'
import { cn } from '@/lib/utils'

export function OrderStatusBadge({ status, className }: { status: OrderStatus; className?: string }) {
  return <Badge className={cn(STATUS_CLASSES[status], className)}>{STATUS_LABELS[status]}</Badge>
}

export function PaymentBadge({ status, className }: { status: PaymentStatus; className?: string }) {
  return (
    <Badge variant="outline" className={cn(PAYMENT_CLASSES[status], status !== 'unpaid' && 'border-transparent', className)}>
      {PAYMENT_LABELS[status]}
    </Badge>
  )
}
