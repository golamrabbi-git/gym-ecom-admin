import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { adminsApi } from '@/lib/endpoints'
import { errorMessage, fieldErrors } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

// Mirrors the API rules; the API stays the source of truth and its field errors are shown too.
const schema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(50),
  email: z.email('Enter a valid email'),
  phone: z.string().trim().optional(),
  password: z
    .string()
    .min(8, 'At least 8 characters')
    .max(72)
    .regex(/[A-Za-z]/, 'Include a letter')
    .regex(/\d/, 'Include a digit'),
  role: z.enum(['admin', 'support']),
})
type FormValues = z.infer<typeof schema>
const FIELDS = ['name', 'email', 'phone', 'password', 'role'] as const

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: () => void
}

export function CreateAdminDialog({ open, onOpenChange, onCreated }: Props) {
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { role: 'admin' } })

  useEffect(() => {
    if (open) reset({ name: '', email: '', phone: '', password: '', role: 'admin' })
  }, [open, reset])

  const onSubmit = async ({ phone, ...values }: FormValues) => {
    try {
      const { admin } = await adminsApi.create({ ...values, ...(phone && { phone }) })
      toast.success(`${admin.name} can now sign in`)
      onCreated()
      onOpenChange(false)
    } catch (err) {
      const details = fieldErrors(err)
      const known = details.filter((d): d is { field: (typeof FIELDS)[number]; message: string } =>
        (FIELDS as readonly string[]).includes(d.field),
      )
      known.forEach((d) => setError(d.field, { message: d.message }))
      if (!known.length) setError('root', { message: errorMessage(err) })
    }
  }

  const field = (id: (typeof FIELDS)[number], label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} aria-invalid={!!errors[id]} {...props} {...register(id)} />
      {errors[id] && <p className="text-sm text-destructive">{errors[id]?.message}</p>}
    </div>
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New admin</DialogTitle>
          <DialogDescription>They start with the default permissions of their role.</DialogDescription>
        </DialogHeader>
        <form id="create-admin" onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
          {field('name', 'Name', { autoComplete: 'off' })}
          {field('email', 'Email', { type: 'email', autoComplete: 'off' })}
          {field('phone', 'Phone (optional)', { placeholder: '01712345678', inputMode: 'tel' })}
          {field('password', 'Password', { type: 'password', autoComplete: 'new-password' })}
          <div className="flex flex-col gap-2">
            <Label>Role</Label>
            <Controller
              control={control}
              name="role"
              render={({ field: { value, onChange } }) => (
                <Select value={value} onValueChange={onChange}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="support">Support</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
          </div>
          {errors.root && <p className="text-sm text-destructive">{errors.root.message}</p>}
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="create-admin" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="animate-spin" />}
            Create admin
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
