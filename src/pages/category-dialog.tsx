import { useEffect, useMemo, useRef, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { ImageIcon, Loader2, Trash2, Upload } from 'lucide-react'
import { categoriesApi } from '@/lib/endpoints'
import { errorMessage, fieldErrors } from '@/lib/format'
import type { Category, CategoryNode } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

// Mirrors the API rules; the API stays the source of truth and its field errors are shown too.
const schema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(80, 'At most 80 characters'),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .max(100, 'At most 100 characters')
    .regex(/^$|^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Lowercase letters, digits and single hyphens, e.g. whey-protein'),
  description: z.string().trim().max(1000, 'At most 1000 characters'),
  parent: z.string(), // ROOT or a category id
})
type FormValues = z.infer<typeof schema>
const FIELDS = ['title', 'slug', 'description', 'parent'] as const

const ROOT = 'root' // Radix Select can't use an empty value
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_IMAGE_MB = 5

interface ParentOption {
  id: string
  title: string
  depth: number
}

/** Tree -> flat list in display order, skipping `excludeId` and everything under it. */
const flatten = (nodes: CategoryNode[], excludeId?: string, depth = 0): ParentOption[] =>
  nodes.flatMap((n) =>
    n.id === excludeId ? [] : [{ id: n.id, title: n.title, depth }, ...flatten(n.children, excludeId, depth + 1)],
  )

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Edit this category; omit to create one. */
  category?: Category | null
  /** Preselected parent when creating (e.g. "Add subcategory"). */
  defaultParent?: string | null
  tree: CategoryNode[]
  onSaved: () => void
}

export function CategoryDialog({ open, onOpenChange, ...rest }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto">
        <CategoryForm {...rest} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}

/** Mounted each time the dialog opens, so its state always starts from the given category. */
function CategoryForm({
  category,
  defaultParent,
  tree,
  onSaved,
  onClose,
}: Omit<Props, 'open' | 'onOpenChange'> & { onClose: () => void }) {
  const editing = !!category
  const fileInput = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [removeImage, setRemoveImage] = useState(false)
  const [imageError, setImageError] = useState<string | null>(null)

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: category?.title ?? '',
      slug: category?.slug ?? '',
      description: category?.description ?? '',
      parent: (category ? category.parent : defaultParent) ?? ROOT,
    },
  })

  // A category can't be moved under itself or its own subcategories, so those aren't offered.
  const parentOptions = useMemo(() => flatten(tree, category?.id), [tree, category?.id])

  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file])
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview])
  const shownImage = preview ?? (removeImage ? null : (category?.image ?? null))

  const pickFile = (picked: File | undefined) => {
    if (!picked) return
    if (!IMAGE_TYPES.includes(picked.type)) return setImageError('Choose a JPG, PNG or WebP image')
    if (picked.size > MAX_IMAGE_MB * 1024 * 1024) return setImageError(`The image must be ${MAX_IMAGE_MB} MB or smaller`)
    setImageError(null)
    setFile(picked)
  }

  const onSubmit = async (values: FormValues) => {
    const parent = values.parent === ROOT ? null : values.parent
    let saved: Category
    try {
      if (category) {
        // Only send what changed.
        const body: Parameters<typeof categoriesApi.update>[1] = {}
        if (values.title !== category.title) body.title = values.title
        if (values.slug && values.slug !== category.slug) body.slug = values.slug
        if (values.description !== (category.description ?? '')) body.description = values.description || null
        if (parent !== category.parent) body.parent = parent
        saved = Object.keys(body).length ? (await categoriesApi.update(category.id, body)).category : category
      } else {
        saved = (
          await categoriesApi.create({
            title: values.title,
            ...(values.slug && { slug: values.slug }),
            ...(values.description && { description: values.description }),
            parent,
          })
        ).category
      }
    } catch (err) {
      const details = fieldErrors(err)
      const known = details.filter((d): d is { field: (typeof FIELDS)[number]; message: string } =>
        (FIELDS as readonly string[]).includes(d.field),
      )
      known.forEach((d) => setError(d.field, { message: d.message }))
      if (!known.length) setError('root', { message: errorMessage(err) })
      return
    }

    // The category is saved; the image is a separate request.
    try {
      if (file) await categoriesApi.uploadImage(saved.id, file)
      else if (removeImage && category?.image) await categoriesApi.removeImage(saved.id)
      toast.success(editing ? `${saved.title} updated` : `${saved.title} created`)
    } catch (err) {
      toast.error(`${saved.title} was saved, but the image could not be updated: ${errorMessage(err)}`)
    }
    onSaved()
    onClose()
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{editing ? `Edit ${category.title}` : 'New category'}</DialogTitle>
        <DialogDescription>
          {editing ? 'Changes apply to the storefront right away.' : 'Pick a parent to create a subcategory.'}
        </DialogDescription>
      </DialogHeader>

      <form id="category-form" onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
        <div className="flex flex-col gap-2">
          <Label htmlFor="title">Title</Label>
          <Input id="title" autoComplete="off" aria-invalid={!!errors.title} {...register('title')} />
          {errors.title && <p className="text-sm text-destructive">{errors.title.message}</p>}
        </div>

        <div className="flex flex-col gap-2">
          <Label>Parent category</Label>
          <Controller
            control={control}
            name="parent"
            render={({ field: { value, onChange } }) => (
              <Select value={value} onValueChange={onChange}>
                <SelectTrigger className="w-full" aria-invalid={!!errors.parent}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ROOT}>None (top-level category)</SelectItem>
                  {parentOptions.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      <span style={{ paddingLeft: `${o.depth * 12}px` }}>{o.title}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          {errors.parent && <p className="text-sm text-destructive">{errors.parent.message}</p>}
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
            placeholder={editing ? undefined : 'Generated from the title'}
            aria-invalid={!!errors.slug}
            {...register('slug')}
          />
          {errors.slug ? (
            <p className="text-sm text-destructive">{errors.slug.message}</p>
          ) : (
            <p className="text-xs text-muted-foreground">Used in storefront URLs, e.g. /categories/whey-protein</p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <Label>Image (optional)</Label>
          <div className="flex items-center gap-3">
            <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted">
              {shownImage ? (
                <img src={shownImage} alt="" className="size-full object-cover" />
              ) : (
                <ImageIcon className="size-6 text-muted-foreground" />
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => fileInput.current?.click()}>
                <Upload /> {shownImage ? 'Replace' : 'Upload'}
              </Button>
              {shownImage && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setFile(null)
                    setRemoveImage(true)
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
          {imageError ? (
            <p className="text-sm text-destructive">{imageError}</p>
          ) : (
            <p className="text-xs text-muted-foreground">JPG, PNG or WebP, up to {MAX_IMAGE_MB} MB.</p>
          )}
        </div>

        {errors.root && <p className="text-sm text-destructive">{errors.root.message}</p>}
      </form>

      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" form="category-form" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="animate-spin" />}
          {editing ? 'Save changes' : 'Create category'}
        </Button>
      </DialogFooter>
    </>
  )
}
