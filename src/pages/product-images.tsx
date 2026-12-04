import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, Trash2 } from 'lucide-react'
import { productsApi } from '@/lib/endpoints'
import { errorMessage } from '@/lib/format'
import type { Product, ProductImage } from '@/lib/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ConfirmDialog } from '@/components/confirm-dialog'

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_IMAGE_MB = 5
const MAX_IMAGES = 8

interface Props {
  product: Product
  /** Called with the product as the API returned it after every change. */
  onChange: (product: Product) => void
  canEdit: boolean
}

/** Upload, reorder, caption and delete a product's images. Every change is saved right away. */
export function ProductImages({ product, onChange, canEdit }: Props) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(0)
  const [busy, setBusy] = useState(false)
  const [toDelete, setToDelete] = useState<number | null>(null)
  const images = product.images
  const room = MAX_IMAGES - images.length

  const run = async (action: () => Promise<{ product: Product }>, success?: string) => {
    setBusy(true)
    try {
      onChange((await action()).product)
      if (success) toast.success(success)
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const upload = async (files: File[]) => {
    const valid = files.filter((f) => {
      if (!IMAGE_TYPES.includes(f.type)) {
        toast.error(`${f.name}: choose a JPG, PNG or WebP image`)
        return false
      }
      if (f.size > MAX_IMAGE_MB * 1024 * 1024) {
        toast.error(`${f.name}: must be ${MAX_IMAGE_MB} MB or smaller`)
        return false
      }
      return true
    })
    if (valid.length > room) toast.error(`Only ${room} more ${room === 1 ? 'image fits' : 'images fit'} (max ${MAX_IMAGES})`)
    const batch = valid.slice(0, room)
    // One at a time: each upload appends to the list the previous one returned.
    for (const [i, file] of batch.entries()) {
      setUploading(batch.length - i)
      try {
        onChange((await productsApi.addImage(product.id, file)).product)
      } catch (err) {
        toast.error(`${file.name}: ${errorMessage(err)}`)
      }
    }
    setUploading(0)
  }

  const reorder = (from: number, to: number) => {
    const next = [...images]
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved!)
    void run(() => productsApi.updateImages(product.id, next))
  }

  const saveAlt = (index: number, alt: string) => {
    if (alt.trim() === images[index]!.alt) return
    const next: ProductImage[] = images.map((img, i) => (i === index ? { ...img, alt: alt.trim() } : img))
    void run(() => productsApi.updateImages(product.id, next), 'Alt text saved')
  }

  return (
    <div className="flex flex-col gap-3">
      {images.length === 0 && !uploading && (
        <p className="text-sm text-muted-foreground">No images yet. The first image is the main one on the storefront.</p>
      )}

      <ul className="grid grid-cols-2 gap-3">
        {images.map((img, i) => (
          <li key={img.url} className="flex flex-col gap-2 rounded-md border p-2">
            <div className="relative aspect-square overflow-hidden rounded bg-muted">
              <img src={img.url} alt={img.alt} className="size-full object-cover" />
              {i === 0 && <Badge className="absolute top-1.5 left-1.5">Main</Badge>}
            </div>
            {canEdit && (
              <>
                <Input
                  defaultValue={img.alt}
                  placeholder="Alt text"
                  maxLength={150}
                  aria-label={`Alt text for image ${i + 1}`}
                  className="h-7 text-xs"
                  onBlur={(e) => saveAlt(i, e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
                />
                <div className="flex items-center justify-between">
                  <div className="flex gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      disabled={busy || i === 0}
                      onClick={() => reorder(i, i - 1)}
                      aria-label="Move left"
                    >
                      <ArrowLeft />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      disabled={busy || i === images.length - 1}
                      onClick={() => reorder(i, i + 1)}
                      aria-label="Move right"
                    >
                      <ArrowRight />
                    </Button>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    disabled={busy}
                    onClick={() => setToDelete(i)}
                    aria-label={`Delete image ${i + 1}`}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </>
            )}
          </li>
        ))}
        {Array.from({ length: uploading }, (_, i) => (
          <li key={`up-${i}`} className="flex aspect-square items-center justify-center rounded-md border bg-muted">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </li>
        ))}
      </ul>

      {canEdit && (
        <>
          <Button
            type="button"
            variant="outline"
            disabled={room <= 0 || uploading > 0}
            onClick={() => fileInput.current?.click()}
          >
            <ImagePlus /> {room <= 0 ? `Maximum ${MAX_IMAGES} images` : 'Add images'}
          </Button>
          <input
            ref={fileInput}
            type="file"
            multiple
            accept={IMAGE_TYPES.join(',')}
            className="hidden"
            onChange={(e) => {
              void upload(Array.from(e.target.files ?? []))
              e.target.value = '' // allow picking the same files again
            }}
          />
          <p className="text-xs text-muted-foreground">
            JPG, PNG or WebP, up to {MAX_IMAGE_MB} MB each, {MAX_IMAGES} at most. Changes save immediately.
          </p>
        </>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        title="Delete this image?"
        description="The image file is deleted from storage. It cannot be undone."
        onConfirm={() => toDelete !== null && run(() => productsApi.removeImage(product.id, toDelete), 'Image deleted')}
      />
    </div>
  )
}
