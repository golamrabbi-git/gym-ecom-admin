import { Controller, useForm, useWatch, type FieldPath } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { couponsApi, type CouponInput } from '@/lib/endpoints'
import { couponOffer } from '@/lib/coupons'
import { errorMessage, fieldErrors } from '@/lib/format'
import type { Coupon, CouponType } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

// Numbers are kept as text while editing (empty = none) and converted on submit.
// Mirrors the API rules; the API stays the source of truth and its field errors are shown too.
const optionalWhole = (label: string) => z.string().trim().regex(/^\d*$/, `${label}: whole number`)

const schema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .min(3, '3-30 characters')
      .max(30, '3-30 characters')
      .regex(/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/, 'Letters, digits and single hyphens, e.g. EID-25'),
    description: z.string().trim().max(120, 'At most 120 characters'),
    type: z.enum(['percent', 'fixed']),
    value: z.string().trim().regex(/^[1-9]\d*$/, 'A whole number above 0'),
    maxDiscount: optionalWhole('Cap'),
    minSubtotal: optionalWhole('Minimum'),
    startsOn: z.string(),
    endsOn: z.string(),
    usageLimit: optionalWhole('Total uses'),
    perCustomerLimit: z.string().trim().regex(/^[1-9]\d*$/, 'At least 1'),
    isActive: z.boolean(),
  })
  .refine((v) => v.type !== 'percent' || Number(v.value) <= 100, { path: ['value'], message: 'At most 100%' })
  .refine((v) => !v.startsOn || !v.endsOn || v.endsOn >= v.startsOn, { path: ['endsOn'], message: 'On or after the start date' })

type FormValues = z.infer<typeof schema>
const FIELDS: string[] = [
  'code',
  'description',
  'type',
  'value',
  'maxDiscount',
  'minSubtotal',
  'startsOn',
  'endsOn',
  'usageLimit',
  'perCustomerLimit',
  'isActive',
]

const toFormValues = (c?: Coupon | null): FormValues => ({
  code: c?.code ?? '',
  description: c?.description ?? '',
  type: c?.type ?? 'percent',
  value: c ? String(c.value) : '',
  maxDiscount: c?.maxDiscount ? String(c.maxDiscount) : '',
  minSubtotal: c?.minSubtotal ? String(c.minSubtotal) : '',
  startsOn: c?.startsOn ?? '',
  endsOn: c?.endsOn ?? '',
  usageLimit: c?.usageLimit ? String(c.usageLimit) : '',
  perCustomerLimit: String(c?.perCustomerLimit ?? 1),
  isActive: c?.isActive ?? true,
})

const orNull = (v: string) => (v ? Number(v) : null)

const toInput = (v: FormValues): CouponInput => ({
  code: v.code,
  description: v.description || null,
  type: v.type,
  value: Number(v.value),
  maxDiscount: v.type === 'percent' ? orNull(v.maxDiscount) : null,
  minSubtotal: v.minSubtotal ? Number(v.minSubtotal) : 0,
  startsOn: v.startsOn || null,
  endsOn: v.endsOn || null,
  usageLimit: orNull(v.usageLimit),
  perCustomerLimit: Number(v.perCustomerLimit),
  isActive: v.isActive,
})

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Edit this coupon; omit to create one. */
  coupon?: Coupon | null
  onSaved: () => void
}

export function CouponDialog({ open, onOpenChange, ...rest }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <CouponForm {...rest} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}

function FieldError({ message }: { message?: string }) {
  return message ? <p className="text-sm text-destructive">{message}</p> : null
}

/** Mounted each time the dialog opens, so it always starts from the given coupon. */
function CouponForm({ coupon, onSaved, onClose }: Omit<Props, 'open' | 'onOpenChange'> & { onClose: () => void }) {
  const editing = !!coupon
  const used = (coupon?.usedCount ?? 0) > 0
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: toFormValues(coupon) })
  const [type, value, maxDiscount] = useWatch({ control, name: ['type', 'value', 'maxDiscount'] })

  const onSubmit = async (values: FormValues) => {
    try {
      const body = toInput(values)
      const saved = coupon ? (await couponsApi.update(coupon.id, body)).coupon : (await couponsApi.create(body)).coupon
      toast.success(`${saved.code} ${editing ? 'saved' : 'created'}`)
      onSaved()
      onClose()
    } catch (err) {
      const details = fieldErrors(err).filter((d) => FIELDS.includes(d.field))
      details.forEach((d) => setError(d.field as FieldPath<FormValues>, { message: d.message }))
      if (!details.length) setError('root', { message: errorMessage(err) })
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>{editing ? `Edit ${coupon.code}` : 'New coupon'}</DialogTitle>
        <DialogDescription>Customers type the code at checkout. It takes money off the items, not the delivery charge.</DialogDescription>
      </DialogHeader>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="code">Code</Label>
          <Input
            id="code"
            className="font-mono uppercase"
            placeholder="EID-25"
            readOnly={used}
            aria-invalid={!!errors.code}
            {...register('code')}
          />
          {used ? (
            <p className="text-xs text-muted-foreground">Already used, so the code can't change.</p>
          ) : (
            <FieldError message={errors.code?.message} />
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="description">Description (staff only)</Label>
          <Input id="description" placeholder="Eid campaign" aria-invalid={!!errors.description} {...register('description')} />
          <FieldError message={errors.description?.message} />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>Discount</Label>
          <div className="flex gap-2">
            <Controller
              control={control}
              name="type"
              render={({ field }) => (
                <Select value={field.value} onValueChange={(v) => field.onChange(v as CouponType)}>
                  <SelectTrigger className="w-32" aria-label="Discount type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percent">Percent</SelectItem>
                    <SelectItem value="fixed">Taka</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
            <Input inputMode="numeric" placeholder={type === 'percent' ? '10' : '200'} aria-label="Amount" aria-invalid={!!errors.value} {...register('value')} />
          </div>
          <FieldError message={errors.value?.message} />
        </div>
        <div className="flex flex-col gap-1.5">
          {type === 'percent' && (
            <>
              <Label htmlFor="maxDiscount">Up to (taka, optional)</Label>
              <Input id="maxDiscount" inputMode="numeric" placeholder="No cap" aria-invalid={!!errors.maxDiscount} {...register('maxDiscount')} />
              <FieldError message={errors.maxDiscount?.message} />
            </>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="minSubtotal">Minimum order (taka)</Label>
          <Input id="minSubtotal" inputMode="numeric" placeholder="Any" aria-invalid={!!errors.minSubtotal} {...register('minSubtotal')} />
          <FieldError message={errors.minSubtotal?.message} />
        </div>
        <div className="hidden sm:block" />

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="startsOn">Starts</Label>
          <Input id="startsOn" type="date" aria-invalid={!!errors.startsOn} {...register('startsOn')} />
          <FieldError message={errors.startsOn?.message} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="endsOn">Ends (last day it works)</Label>
          <Input id="endsOn" type="date" aria-invalid={!!errors.endsOn} {...register('endsOn')} />
          <FieldError message={errors.endsOn?.message} />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="usageLimit">Total uses</Label>
          <Input id="usageLimit" inputMode="numeric" placeholder="Unlimited" aria-invalid={!!errors.usageLimit} {...register('usageLimit')} />
          <FieldError message={errors.usageLimit?.message} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="perCustomerLimit">Uses per customer</Label>
          <Input id="perCustomerLimit" inputMode="numeric" aria-invalid={!!errors.perCustomerLimit} {...register('perCustomerLimit')} />
          <FieldError message={errors.perCustomerLimit?.message} />
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="size-4 accent-primary" {...register('isActive')} />
        On (customers can use it within its dates)
      </label>

      {/^[1-9]\d*$/.test(value) && (
        <p className="rounded-md bg-muted px-3 py-2 text-sm">
          Customers get <span className="font-medium">{couponOffer({ type, value: Number(value), maxDiscount: maxDiscount ? Number(maxDiscount) : null })}</span>
          {editing && coupon.usedCount > 0 && <span className="text-muted-foreground"> · used {coupon.usedCount} times</span>}
        </p>
      )}
      {errors.root && <p className="text-sm text-destructive">{errors.root.message}</p>}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="animate-spin" />}
          {editing ? 'Save' : 'Create coupon'}
        </Button>
      </DialogFooter>
    </form>
  )
}
