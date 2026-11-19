import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { session } from '@/lib/api'
import { useAuth } from '@/lib/auth-context'
import { authApi } from '@/lib/endpoints'
import { errorMessage, fieldErrors, roleLabel } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const schema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: z
      .string()
      .min(8, 'At least 8 characters')
      .max(72)
      .regex(/[A-Za-z]/, 'Include a letter')
      .regex(/\d/, 'Include a digit'),
    confirm: z.string(),
  })
  .refine((v) => v.newPassword === v.confirm, { path: ['confirm'], message: 'Passwords do not match' })
type FormValues = z.infer<typeof schema>

export function SettingsPage() {
  const { admin } = useAuth()
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  const onSubmit = async ({ currentPassword, newPassword }: FormValues) => {
    try {
      // The API ends every other session and returns a new token pair for this one.
      session.save(await authApi.changePassword({ currentPassword, newPassword }))
      reset({ currentPassword: '', newPassword: '', confirm: '' })
      toast.success('Password changed. Other sessions were signed out.')
    } catch (err) {
      const details = fieldErrors(err).filter((d) => d.field === 'currentPassword' || d.field === 'newPassword')
      details.forEach((d) => setError(d.field as 'currentPassword' | 'newPassword', { message: d.message }))
      if (!details.length) setError('root', { message: errorMessage(err) })
    }
  }

  if (!admin) return null

  return (
    <div className="grid max-w-3xl gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
          <CardDescription>Your admin profile.</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-[8rem_1fr] gap-y-2 text-sm">
            <dt className="text-muted-foreground">Name</dt>
            <dd>{admin.name}</dd>
            <dt className="text-muted-foreground">Email</dt>
            <dd>{admin.email}</dd>
            <dt className="text-muted-foreground">Phone</dt>
            <dd>{admin.phone ?? '—'}</dd>
            <dt className="text-muted-foreground">Role</dt>
            <dd>{roleLabel(admin.role)}</dd>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Change password</CardTitle>
          <CardDescription>You stay signed in here; every other session is signed out.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="flex max-w-sm flex-col gap-4" noValidate>
            {(
              [
                ['currentPassword', 'Current password', 'current-password'],
                ['newPassword', 'New password', 'new-password'],
                ['confirm', 'Confirm new password', 'new-password'],
              ] as const
            ).map(([name, label, autoComplete]) => (
              <div key={name} className="flex flex-col gap-2">
                <Label htmlFor={name}>{label}</Label>
                <Input id={name} type="password" autoComplete={autoComplete} aria-invalid={!!errors[name]} {...register(name)} />
                {errors[name] && <p className="text-sm text-destructive">{errors[name]?.message}</p>}
              </div>
            ))}
            {errors.root && <p className="text-sm text-destructive">{errors.root.message}</p>}
            <Button type="submit" className="self-start" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="animate-spin" />}
              Change password
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
