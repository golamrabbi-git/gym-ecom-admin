import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ArrowLeft, Banknote, FileText, ImageIcon, Loader2, MapPin, MessageSquare, PackageCheck, Phone, Truck, User } from 'lucide-react'
import { ApiError, showFile } from '@/lib/api'
import { useAuth } from '@/lib/auth-context'
import { ordersApi, type OrderUpdate } from '@/lib/endpoints'
import { errorMessage, formatTaka } from '@/lib/format'
import {
  displayPhone,
  formatDateTime,
  PAYMENT_ACTIONS,
  PAYMENT_LABELS,
  STATUS_ACTIONS,
  STATUS_HINTS,
  STATUS_LABELS,
} from '@/lib/orders'
import type { Order, OrderEvent, OrderStatus, PaymentStatus } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { OrderStatusBadge, PaymentBadge } from '@/components/order-badges'

type Action = { kind: 'status'; to: OrderStatus } | { kind: 'payment'; to: PaymentStatus }

export function OrderDetailPage() {
  const { number = '' } = useParams()
  const { data, isPending, error } = useQuery({
    queryKey: ['orders', 'one', number],
    queryFn: async () => (await ordersApi.get(number)).order,
  })

  if (isPending) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }
  if (error || !data) {
    return (
      <div className="flex flex-col items-start gap-3">
        <BackLink />
        <p className="text-sm text-destructive">
          {error instanceof ApiError && error.status === 404 ? `Order ${number} was not found.` : errorMessage(error)}
        </p>
      </div>
    )
  }
  return <OrderDetail order={data} />
}

function BackLink() {
  return (
    <Button asChild variant="ghost" size="sm" className="-ml-2">
      <Link to="/orders">
        <ArrowLeft /> Orders
      </Link>
    </Button>
  )
}

function OrderDetail({ order }: { order: Order }) {
  const { can } = useAuth()
  const canUpdate = can('orders:update')
  const [action, setAction] = useState<Action | null>(null)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <BackLink />
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-2xl font-semibold tracking-tight tabular-nums">{order.number}</h2>
          <OrderStatusBadge status={order.status} />
          <PaymentBadge status={order.paymentStatus} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">
            Placed {formatDateTime(order.createdAt)} · Cash on delivery · {order.itemCount} {order.itemCount === 1 ? 'item' : 'items'}
          </p>
          <div className="flex gap-2">
            <PdfButton number={order.number} kind="invoice" />
            <PdfButton number={order.number} kind="packing-slip" />
          </div>
        </div>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex flex-col gap-4">
          {canUpdate && (order.nextStatuses.length > 0 || order.nextPaymentStatuses.length > 0) && (
            <Card>
              <CardHeader>
                <CardTitle>Next step</CardTitle>
                <CardDescription>{nextStepHint(order)}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {order.nextStatuses.map((s) => (
                  <Button key={s} variant={s === 'cancelled' || s === 'returned' ? 'outline' : 'default'} onClick={() => setAction({ kind: 'status', to: s })}>
                    {STATUS_ACTIONS[s]}
                  </Button>
                ))}
                {order.nextPaymentStatuses.map((p) => (
                  <Button key={p} variant="outline" onClick={() => setAction({ kind: 'payment', to: p })}>
                    <Banknote /> {PAYMENT_ACTIONS[p]}
                  </Button>
                ))}
              </CardContent>
            </Card>
          )}

          <Card className="py-0">
            <CardContent className="px-0">
              <ul className="divide-y">
                {order.items.map((item) => (
                  <li key={item.variantId} className="flex items-center gap-3 px-4 py-3">
                    <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted">
                      {item.image ? <img src={item.image} alt="" className="size-full object-cover" /> : <ImageIcon className="size-4 text-muted-foreground" />}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <Link to={`/products/${item.productId}`} className="line-clamp-1 font-medium hover:underline">
                        {item.title}
                      </Link>
                      <span className="text-xs text-muted-foreground">
                        {item.weight} · {item.flavour} · <span className="font-mono">{item.sku}</span>
                      </span>
                    </div>
                    <span className="text-sm text-muted-foreground tabular-nums whitespace-nowrap">
                      {item.quantity} × {formatTaka(item.unitPrice)}
                    </span>
                    <span className="w-20 text-right font-medium tabular-nums">{formatTaka(item.lineTotal)}</span>
                  </li>
                ))}
              </ul>
              <dl className="flex flex-col gap-1.5 border-t px-4 py-3 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Subtotal</dt>
                  <dd className="tabular-nums">{formatTaka(order.subtotal)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Delivery</dt>
                  <dd className="tabular-nums">{order.deliveryCharge === 0 ? 'Free' : formatTaka(order.deliveryCharge)}</dd>
                </div>
                {order.discount > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">
                      Discount{order.coupon && <span className="ml-1 font-mono text-xs">({order.coupon.code})</span>}
                    </dt>
                    <dd className="tabular-nums">−{formatTaka(order.discount)}</dd>
                  </div>
                )}
                <div className="flex justify-between pt-1 text-base font-semibold">
                  <dt>Total {order.paymentStatus === 'unpaid' && <span className="text-sm font-normal text-muted-foreground">(to collect)</span>}</dt>
                  <dd className="tabular-nums">{formatTaka(order.total)}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <History order={order} canUpdate={canUpdate} />
        </div>

        <div className="flex flex-col gap-4 lg:sticky lg:top-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <MapPin className="size-4" /> Deliver to
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-0.5 text-sm">
              <span className="font-medium">{order.address.name}</span>
              <a href={`tel:${order.address.phone}`} className="flex w-fit items-center gap-1.5 tabular-nums hover:underline">
                <Phone className="size-3.5" /> {displayPhone(order.address.phone)}
              </a>
              <span className="pt-1">{order.address.street}</span>
              <span>
                {order.address.area}, {order.address.district}
              </span>
              <span className="text-muted-foreground">{order.address.division} division</span>
              {order.address.note && <p className="mt-2 rounded-md bg-muted p-2 text-muted-foreground">“{order.address.note}”</p>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <User className="size-4" /> Customer
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-0.5 text-sm">
              <span className="font-medium">{order.customer.name}</span>
              <a href={`tel:${order.customer.phone}`} className="w-fit tabular-nums hover:underline">
                {displayPhone(order.customer.phone)}
              </a>
              {order.customer.email && <span className="text-muted-foreground">{order.customer.email}</span>}
            </CardContent>
          </Card>

          <Tracking order={order} canUpdate={canUpdate} />
        </div>
      </div>

      {action && <ActionDialog order={order} action={action} onClose={() => setAction(null)} />}
    </div>
  )
}

const nextStepHint = (order: Order) => {
  switch (order.status) {
    case 'pending':
      return 'Call the customer to confirm the order, or cancel it.'
    case 'confirmed':
      return 'Pack the order when you are ready.'
    case 'processing':
      return 'Add the tracking number and hand it to the courier.'
    case 'shipped':
      return 'Mark it delivered when the courier confirms delivery.'
    case 'delivered':
      return order.paymentStatus === 'paid' ? 'Done. Record a return or refund if needed.' : 'Delivered. Record the payment.'
    default:
      return 'This order is closed.'
  }
}

/** Shared mutation: saves a change and puts the updated order in the cache. */
function useUpdateOrder(order: Order) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: OrderUpdate) => ordersApi.update(order.number, body),
    onSuccess: ({ order: updated }) => {
      queryClient.setQueryData(['orders', 'one', order.number], updated)
      void queryClient.invalidateQueries({ queryKey: ['orders', 'list'] })
      void queryClient.invalidateQueries({ queryKey: ['products'] }) // stock may have changed
      void queryClient.invalidateQueries({ queryKey: ['stock-movements'] })
      void queryClient.invalidateQueries({ queryKey: ['reports'] })
    },
  })
}

function ActionDialog({ order, action, onClose }: { order: Order; action: Action; onClose: () => void }) {
  const update = useUpdateOrder(order)
  const [note, setNote] = useState('')
  const [tracking, setTracking] = useState(order.trackingNumber ?? '')
  const [restock, setRestock] = useState(true)
  const needsTracking = action.kind === 'status' && action.to === 'shipped'
  const isReturn = action.kind === 'status' && action.to === 'returned'
  const title = action.kind === 'status' ? STATUS_ACTIONS[action.to] : PAYMENT_ACTIONS[action.to]
  const hint = action.kind === 'status' ? STATUS_HINTS[action.to] : undefined

  const submit = () => {
    const body: OrderUpdate =
      action.kind === 'status'
        ? {
            status: action.to,
            ...(needsTracking && { trackingNumber: tracking.trim() || null }),
            ...(isReturn && { restock }),
          }
        : { paymentStatus: action.to }
    if (note.trim()) body.note = note.trim()
    update.mutate(body, {
      onSuccess: () => {
        toast.success(
          action.kind === 'status' ? `${order.number} is now ${STATUS_LABELS[action.to].toLowerCase()}` : `Payment marked ${PAYMENT_LABELS[action.to].toLowerCase()}`,
        )
        onClose()
      },
      onError: (err) => toast.error(errorMessage(err)),
    })
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !update.isPending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {title} · {order.number}
          </DialogTitle>
          {hint && <DialogDescription>{hint}</DialogDescription>}
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
        >
          {needsTracking && (
            <div className="flex flex-col gap-2">
              <Label htmlFor="tracking">Tracking number</Label>
              <Input id="tracking" value={tracking} onChange={(e) => setTracking(e.target.value)} maxLength={80} autoFocus placeholder="From the courier" />
            </div>
          )}
          {isReturn && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} className="size-4 accent-primary" />
              Put the items back in stock
            </label>
          )}
          <div className="flex flex-col gap-2">
            <Label htmlFor="note">
              Note <span className="font-normal text-muted-foreground">(optional, staff only)</span>
            </Label>
            <Textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} placeholder="e.g. Customer confirmed by phone" />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={update.isPending}>
              Back
            </Button>
            <Button
              type="submit"
              variant={action.kind === 'status' && action.to === 'cancelled' ? 'destructive' : 'default'}
              disabled={update.isPending || (needsTracking && !tracking.trim())}
            >
              {update.isPending && <Loader2 className="animate-spin" />}
              {title}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function Tracking({ order, canUpdate }: { order: Order; canUpdate: boolean }) {
  const update = useUpdateOrder(order)
  const [value, setValue] = useState(order.trackingNumber ?? '')
  const editable = canUpdate && order.status !== 'cancelled' && order.status !== 'returned'
  if (!editable && !order.trackingNumber) return null
  const dirty = value.trim() !== (order.trackingNumber ?? '')

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Truck className="size-4" /> Tracking number
        </CardTitle>
      </CardHeader>
      <CardContent>
        {editable ? (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              update.mutate(
                { trackingNumber: value.trim() || null },
                { onSuccess: () => toast.success('Tracking number saved'), onError: (err) => toast.error(errorMessage(err)) },
              )
            }}
          >
            <Input value={value} onChange={(e) => setValue(e.target.value)} maxLength={80} placeholder="Not added yet" aria-label="Tracking number" />
            <Button type="submit" variant="outline" disabled={!dirty || update.isPending}>
              Save
            </Button>
          </form>
        ) : (
          <span className="font-medium tabular-nums">{order.trackingNumber}</span>
        )}
      </CardContent>
    </Card>
  )
}

const eventText = (e: OrderEvent) => {
  switch (e.type) {
    case 'placed':
      return 'Order placed'
    case 'status':
      return `Marked ${STATUS_LABELS[e.status!].toLowerCase()}`
    case 'payment':
      return `Payment marked ${PAYMENT_LABELS[e.paymentStatus!].toLowerCase()}`
    case 'tracking':
      return e.trackingNumber ? `Tracking number set to ${e.trackingNumber}` : 'Tracking number removed'
    case 'note':
      return 'Note added'
  }
}

const byText = (e: OrderEvent) => (e.by.kind === 'customer' ? `${e.by.name ?? 'Customer'} (customer)` : e.by.kind === 'system' ? 'System' : (e.by.name ?? 'Staff'))

function History({ order, canUpdate }: { order: Order; canUpdate: boolean }) {
  const update = useUpdateOrder(order)
  const [note, setNote] = useState('')

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">History</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ol className="flex flex-col">
          {[...order.history].reverse().map((e, i) => (
            <li key={i} className="relative flex gap-3 pb-4 last:pb-0">
              <span className="relative flex flex-col items-center">
                <span className="mt-1.5 size-2 rounded-full bg-primary" />
                {i < order.history.length - 1 && <span className="mt-1 w-px flex-1 bg-border" />}
              </span>
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="text-sm font-medium">{eventText(e)}</span>
                <span className="text-xs text-muted-foreground">
                  {byText(e)} · {formatDateTime(e.at)}
                </span>
                {e.note && (
                  <p className="mt-1 flex items-start gap-1.5 rounded-md bg-muted px-2 py-1.5 text-sm">
                    <MessageSquare className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" /> {e.note}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ol>
        {canUpdate && (
          <form
            className="flex flex-col gap-2 border-t pt-4"
            onSubmit={(e) => {
              e.preventDefault()
              update.mutate(
                { note: note.trim() },
                {
                  onSuccess: () => {
                    setNote('')
                    toast.success('Note added')
                  },
                  onError: (err) => toast.error(errorMessage(err)),
                },
              )
            }}
          >
            <Label htmlFor="new-note">Add a note</Label>
            <Textarea id="new-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} placeholder="Only staff see notes" />
            <Button type="submit" variant="outline" className="self-end" disabled={!note.trim() || update.isPending}>
              Add note
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  )
}

/** Opens the order's invoice or packing slip (a PDF) in a new tab, ready to print. */
function PdfButton({ number, kind }: { number: string; kind: 'invoice' | 'packing-slip' }) {
  const [loading, setLoading] = useState(false)
  const open = async () => {
    // Opened now, inside the click: a window opened after the download would be blocked.
    const tab = window.open('', '_blank')
    setLoading(true)
    try {
      showFile(await ordersApi.document(number, kind), `${kind}-${number}.pdf`, tab)
    } catch (err) {
      tab?.close()
      toast.error(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }
  return (
    <Button variant="outline" size="sm" onClick={() => void open()} disabled={loading}>
      {loading ? <Loader2 className="animate-spin" /> : kind === 'invoice' ? <FileText /> : <PackageCheck />}
      {kind === 'invoice' ? 'Invoice' : 'Packing slip'}
    </Button>
  )
}
