import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { useAuth } from '@/lib/auth-context'
import { settingsApi } from '@/lib/endpoints'
import { errorMessage, fieldErrors, formatTaka } from '@/lib/format'
import { formatDateTime } from '@/lib/orders'
import type { StoreSettings } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'

const taka = z
  .string()
  .trim()
  .regex(/^\d+$/, 'Enter a whole number of taka')
  .refine((v) => Number(v) <= 1_000_000, 'At most ৳1,000,000')
const schema = z.object({ insideDhaka: taka, outsideDhaka: taka, freeOver: taka })
type FormValues = z.infer<typeof schema>
const FIELDS = ['insideDhaka', 'outsideDhaka', 'freeOver'] as const

export function StoreSettingsPage() {
  const { data, isPending, error } = useQuery({ queryKey: ['settings'], queryFn: async () => (await settingsApi.get()).settings })
  if (isPending) return <Skeleton className="h-80 max-w-3xl" />
  if (error || !data) return <p className="text-sm text-destructive">{errorMessage(error)}</p>
  // Keyed by save time: the form restarts from the saved values after each save.
  return <DeliveryForm key={data.updatedAt ?? 'defaults'} settings={data} />
}

function DeliveryForm({ settings }: { settings: StoreSettings }) {
  const { can } = useAuth()
  const queryClient = useQueryClient()
  const canEdit = can('settings:update')
  const { delivery } = settings
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      insideDhaka: String(delivery.insideDhaka),
      outsideDhaka: String(delivery.outsideDhaka),
      freeOver: String(delivery.freeOver),
    },
  })
  const {
    register,
    handleSubmit,
    setError,
    reset,
    control,
    formState: { errors, isSubmitting, isDirty },
  } = form
  const freeOver = useWatch({ control, name: 'freeOver' })

  const onSubmit = async (values: FormValues) => {
    try {
      const { settings: saved } = await settingsApi.updateDelivery({
        insideDhaka: Number(values.insideDhaka),
        outsideDhaka: Number(values.outsideDhaka),
        freeOver: Number(values.freeOver),
      })
      queryClient.setQueryData(['settings'], saved)
      toast.success('Delivery charges saved. They apply to new orders.')
    } catch (err) {
      const known = fieldErrors(err).filter((d): d is { field: (typeof FIELDS)[number]; message: string } =>
        (FIELDS as readonly string[]).includes(d.field),
      )
      known.forEach((d) => setError(d.field, { message: d.message }))
      if (!known.length) setError('root', { message: errorMessage(err) })
    }
  }

  const rateField = (name: (typeof FIELDS)[number], label: string, hint: string) => (
    <div className="flex flex-col gap-2">
      <Label htmlFor={name}>{label}</Label>
      <div className="relative">
        <span className="absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">৳</span>
        <Input id={name} inputMode="numeric" className="pl-7 tabular-nums" disabled={!canEdit} aria-invalid={!!errors[name]} {...register(name)} />
      </div>
      {errors[name] ? <p className="text-sm text-destructive">{errors[name]?.message}</p> : <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid max-w-3xl gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Delivery charges</CardTitle>
          <CardDescription>
            Charged on every order by the delivery address. Changes apply to orders placed afterwards; customers who already see the old
            total are asked to check the new one.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-3">
          {rateField('insideDhaka', 'Inside Dhaka', 'Addresses in Dhaka district')}
          {rateField('outsideDhaka', 'Outside Dhaka', 'Every other district')}
          {rateField('freeOver', 'Free delivery from', /^\d+$/.test(freeOver) && Number(freeOver) > 0 ? `Orders of ${formatTaka(Number(freeOver))} or more ship free` : '0 turns free delivery off')}
          {errors.root && <p className="text-sm text-destructive sm:col-span-3">{errors.root.message}</p>}
        </CardContent>
        <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t">
          <p className="text-xs text-muted-foreground">
            {settings.updatedBy && settings.updatedAt
              ? `Last changed by ${settings.updatedBy.name}, ${formatDateTime(settings.updatedAt)}`
              : 'Using the default rates from the server configuration.'}
          </p>
          {canEdit ? (
            <div className="flex gap-2">
              {isDirty && (
                <Button type="button" variant="ghost" onClick={() => reset()} disabled={isSubmitting}>
                  Cancel
                </Button>
              )}
              <Button type="submit" disabled={!isDirty || isSubmitting}>
                {isSubmitting && <Loader2 className="animate-spin" />}
                Save changes
              </Button>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">You can view these settings but not change them.</p>
          )}
        </CardFooter>
      </Card>
    </form>
  )
}
