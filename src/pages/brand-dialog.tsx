import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { ImageIcon, Loader2, Trash2, Upload } from 'lucide-react'
import { brandsApi } from '@/lib/endpoints'
import { errorMessage, fieldErrors } from '@/lib/format'
import type { Brand } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

// Mirrors the API rules; the API stays the source of truth and its field errors are shown too.
const schema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80, 'At most 80 characters'),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .max(100, 'At most 100 characters')
    .regex(/^$|^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Lowercase letters, digits and single hyphens, e.g. optimum-nutrition'),
  description: z.string().trim().max(1000, 'At most 1000 characters'),
})
type FormValues = z.infer<typeof schema>
const FIELDS = ['name', 'slug', 'description'] as const

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_LOGO_MB = 2

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Edit this brand; omit to create one. */
  brand?: Brand | null
  onSaved: () => void
}

export function BrandDialog({ open, onOpenChange, ...rest }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto">
        <BrandForm {...rest} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}

/** Mounted each time the dialog opens, so its state always starts from the given brand. */
function BrandForm({ brand, onSaved, onClose }: Omit<Props, 'open' | 'onOpenChange'> & { onClose: () => void }) {
  const editing = !!brand
  const fileInput = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [removeLogo, setRemoveLogo] = useState(false)
  const [logoError, setLogoError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: brand?.name ?? '', slug: brand?.slug ?? '', description: brand?.description ?? '' },
  })

  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file])
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview])
  const shownLogo = preview ?? (removeLogo ? null : (brand?.logo ?? null))

  const pickFile = (picked: File | undefined) => {
    if (!picked) return
    if (!IMAGE_TYPES.includes(picked.type)) return setLogoError('Choose a JPG, PNG or WebP image')
    if (picked.size > MAX_LOGO_MB * 1024 * 1024) return setLogoError(`The logo must be ${MAX_LOGO_MB} MB or smaller`)
    setLogoError(null)
    setFile(picked)
  }

  const onSubmit = async (values: FormValues) => {
    let saved: Brand
    try {
      if (brand) {
        // Only send what changed.
        const body: Parameters<typeof brandsApi.update>[1] = {}
        if (values.name !== brand.name) body.name = values.name
        if (values.slug && values.slug !== brand.slug) body.slug = values.slug
        if (values.description !== (brand.description ?? '')) body.description = values.description || null
        saved = Object.keys(body).length ? (await brandsApi.update(brand.id, body)).brand : brand
      } else {
        saved = (
          await brandsApi.create({
            name: values.name,
            ...(values.slug && { slug: values.slug }),
            ...(values.description && { description: values.description }),
          })
        ).brand
      }
    } catch (err) {
      const known = fieldErrors(err).filter((d): d is { field: (typeof FIELDS)[number]; message: string } =>
        (FIELDS as readonly string[]).includes(d.field),
      )
      known.forEach((d) => setError(d.field, { message: d.message }))
      if (!known.length) setError('root', { message: errorMessage(err) })
      return
    }

    // The brand is saved; the logo is a separate request.
    try {
      if (file) await brandsApi.uploadLogo(saved.id, file)
      else if (removeLogo && brand?.logo) await brandsApi.removeLogo(saved.id)
      toast.success(editing ? `${saved.name} updated` : `${saved.name} created`)
    } catch (err) {
      toast.error(`${saved.name} was saved, but the logo could not be updated: ${errorMessage(err)}`)
    }
    onSaved()
    onClose()
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{editing ? `Edit ${brand.name}` : 'New brand'}</DialogTitle>
        <DialogDescription>Brands are shown on products and used as a storefront filter.</DialogDescription>
      </DialogHeader>

      <form id="brand-form" onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
        <div className="flex flex-col gap-2">
          <Label htmlFor="name">Name</Label>
          <Input id="name" autoComplete="off" placeholder="Optimum Nutrition" aria-invalid={!!errors.name} {...register('name')} />
          {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="description">Description (optional)</Label>
          <Textarea id="description" rows={3} aria-invalid={!!errors.description} {...register('description')} />
          {errors.description && <p className="text-sm text-destructive">{errors.description.message}</p>}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="slug">Slug (optional)</Label>
          <Input
            id="slug"
            autoComplete="off"
            placeholder={editing ? undefined : 'Generated from the name'}
            aria-invalid={!!errors.slug}
            {...register('slug')}
          />
          {errors.slug ? (
            <p className="text-sm text-destructive">{errors.slug.message}</p>
          ) : (
            <p className="text-xs text-muted-foreground">Used in storefront URLs, e.g. /brands/optimum-nutrition</p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <Label>Logo (optional)</Label>
          <div className="flex items-center gap-3">
            <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted">
              {shownLogo ? (
                <img src={shownLogo} alt="" className="size-full object-contain" />
              ) : (
                <ImageIcon className="size-6 text-muted-foreground" />
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => fileInput.current?.click()}>
                <Upload /> {shownLogo ? 'Replace' : 'Upload'}
              </Button>
              {shownLogo && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setFile(null)
                    setRemoveLogo(true)
                  }}
                >
                  <Trash2 /> Remove
                </Button>
              )}
            </div>
            <input
              ref={fileInput}
              type="file"
              accept={IMAGE_TYPES.join(',')}
              className="hidden"
              onChange={(e) => {
                pickFile(e.target.files?.[0])
                e.target.value = '' // allow picking the same file again
              }}
            />
          </div>
          {logoError ? (
            <p className="text-sm text-destructive">{logoError}</p>
          ) : (
            <p className="text-xs text-muted-foreground">JPG, PNG or WebP, up to {MAX_LOGO_MB} MB.</p>
          )}
        </div>

        {errors.root && <p className="text-sm text-destructive">{errors.root.message}</p>}
      </form>

      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" form="brand-form" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="animate-spin" />}
          {editing ? 'Save changes' : 'Create brand'}
        </Button>
      </DialogFooter>
    </>
  )
}
