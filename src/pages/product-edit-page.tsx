import { useMemo } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Controller, useFieldArray, useForm, type FieldPath } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ArrowLeft, Copy, Loader2, Plus, Trash2, X } from 'lucide-react'
import { useAuth } from '@/lib/auth-context'
import { categoryOptions } from '@/lib/category-options'
import { brandsApi, categoriesApi, productsApi, reportsApi, type ProductInput } from '@/lib/endpoints'
import { errorMessage, fieldErrors, formatTaka } from '@/lib/format'
import type { Product } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { StockMovementsTable } from '@/components/stock-movements-table'
import { ProductImages } from './product-images'
import { ProductStatusBadge } from './products-page'

// ---- Form schema: mirrors the API rules; the API stays the source of truth and its field errors are shown too.
// Money and stock are kept as text while editing (no NaN from empty number inputs) and converted on submit.

const wholeNumber = (field: string) => z.string().trim().regex(/^\d+$/, `${field}: whole number`)

const variantSchema = z.object({
  id: z.string().optional(), // existing variant: keeps its id (carts and orders point at it)
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .min(1, 'Required')
    .max(64, 'Max 64')
    .regex(/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/, 'Letters, digits, hyphens'),
  weight: z.string().trim().min(1, 'Required').max(30, 'Max 30'),
  flavour: z.string().trim().min(1, 'Required').max(60, 'Max 60'),
  price: wholeNumber('Price'),
  compareAtPrice: z.string().trim().regex(/^\d*$/, 'Whole number'),
  stock: wholeNumber('Stock'),
  // The stock when the editor was opened (existing variants). The API applies the change against the
  // current stock, so orders placed while the page was open aren't undone by saving.
  stockWas: z.number().optional(),
  isActive: z.boolean(),
})

const schema = z
  .object({
    title: z.string().trim().min(1, 'Title is required').max(150, 'At most 150 characters'),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .max(100, 'At most 100 characters')
      .regex(/^$|^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Lowercase letters, digits and single hyphens'),
    brand: z.string().min(1, 'Choose a brand'),
    category: z.string().min(1, 'Choose a category'),
    description: z.string().trim().max(5000, 'At most 5000 characters'),
    keyFeatures: z.array(z.object({ value: z.string().trim().max(150, 'At most 150 characters') })).max(10, 'At most 10'),
    status: z.enum(['active', 'inactive']),
    isFeatured: z.boolean(),
    variants: z.array(variantSchema).min(1, 'Add at least one variant').max(100, 'At most 100 variants'),
  })
  .superRefine((v, ctx) => {
    const skus = new Set<string>()
    const combos = new Set<string>()
    v.variants.forEach((variant, i) => {
      const price = Number(variant.price)
      if (variant.compareAtPrice && Number(variant.compareAtPrice) <= price) {
        ctx.addIssue({ code: 'custom', path: ['variants', i, 'compareAtPrice'], message: 'Must be above price' })
      }
      if (variant.sku && skus.has(variant.sku)) ctx.addIssue({ code: 'custom', path: ['variants', i, 'sku'], message: 'Used twice' })
      skus.add(variant.sku)
      const combo = `${variant.weight.toLowerCase()}|${variant.flavour.toLowerCase()}`
      if (variant.weight && variant.flavour && combos.has(combo)) {
        ctx.addIssue({ code: 'custom', path: ['variants', i, 'flavour'], message: 'Weight + flavour twice' })
      }
      combos.add(combo)
    })
    if (v.status === 'active' && !v.variants.some((x) => x.isActive)) {
      ctx.addIssue({ code: 'custom', path: ['status'], message: 'An active product needs at least one active variant' })
    }
  })
type FormValues = z.infer<typeof schema>
type VariantValues = FormValues['variants'][number]

const emptyVariant = (from?: VariantValues): VariantValues => ({
  sku: '',
  weight: from?.weight ?? '',
  flavour: '',
  price: from?.price ?? '',
  compareAtPrice: from?.compareAtPrice ?? '',
  stock: '0',
  isActive: true,
})

const toFormValues = (p?: Product): FormValues => ({
  title: p?.title ?? '',
  slug: p?.slug ?? '',
  brand: p?.brand?.id ?? '',
  category: p?.category?.id ?? '',
  description: p?.description ?? '',
  keyFeatures: (p?.keyFeatures ?? []).map((value) => ({ value })),
  status: p?.status ?? 'inactive',
  isFeatured: p?.isFeatured ?? false,
  variants: p
    ? p.variants.map((v) => ({
        id: v.id,
        sku: v.sku,
        weight: v.weight,
        flavour: v.flavour,
        price: String(v.price),
        compareAtPrice: v.compareAtPrice === null ? '' : String(v.compareAtPrice),
        stock: String(v.stock),
        stockWas: v.stock,
        isActive: v.isActive,
      }))
    : [emptyVariant()],
})

const toInput = (v: FormValues, editing: boolean): ProductInput => ({
  title: v.title,
  ...(v.slug && { slug: v.slug }),
  brand: v.brand,
  category: v.category,
  ...(v.description ? { description: v.description } : editing ? { description: null } : {}),
  keyFeatures: v.keyFeatures.map((f) => f.value).filter(Boolean),
  status: v.status,
  isFeatured: v.isFeatured,
  variants: v.variants.map((x) => ({
    ...(x.id && { id: x.id }),
    sku: x.sku,
    weight: x.weight,
    flavour: x.flavour,
    price: Number(x.price),
    compareAtPrice: x.compareAtPrice ? Number(x.compareAtPrice) : null,
    stock: Number(x.stock),
    ...(x.id && x.stockWas !== undefined && { stockWas: x.stockWas }),
    isActive: x.isActive,
  })),
})

const ROOT_FIELDS = ['title', 'slug', 'brand', 'category', 'description', 'keyFeatures', 'status', 'isFeatured', 'variants']

/** /products/new and /products/:id */
export function ProductEditPage() {
  const { id = 'new' } = useParams()
  const creating = id === 'new'
  const { data, isPending, isError, error } = useQuery({
    queryKey: ['products', 'detail', id],
    queryFn: () => productsApi.get(id),
    enabled: !creating,
  })

  if (!creating && isPending) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }
  if (!creating && isError) {
    return (
      <div className="flex flex-col items-start gap-3 py-12">
        <p className="text-destructive">{errorMessage(error)}</p>
        <Button variant="outline" asChild>
          <Link to="/products">
            <ArrowLeft /> Back to products
          </Link>
        </Button>
      </div>
    )
  }
  // Keyed by id: a fresh form for each product. Saving resets it from what the API returned.
  return <ProductForm key={id} product={creating ? undefined : data?.product} />
}

function FieldError({ message }: { message?: string }) {
  return message ? <p className="text-sm text-destructive">{message}</p> : null
}

function ProductForm({ product }: { product?: Product }) {
  const editing = !!product
  const { can } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const canSave = can(editing ? 'products:update' : 'products:create')

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    getValues,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: toFormValues(product) })
  const features = useFieldArray({ control, name: 'keyFeatures' })
  const variants = useFieldArray({ control, name: 'variants', keyName: 'key' })

  const { data: tree } = useQuery({ queryKey: ['categories', 'tree'], queryFn: () => categoriesApi.tree() })
  const { data: brandList } = useQuery({ queryKey: ['brands', 'list', ''], queryFn: () => brandsApi.list() })
  const catOptions = useMemo(() => categoryOptions(tree?.categories ?? []), [tree])

  const setProduct = (p: Product) => {
    queryClient.setQueryData(['products', 'detail', p.id], { product: p })
    void queryClient.invalidateQueries({ queryKey: ['products', 'list'] })
    void queryClient.invalidateQueries({ queryKey: ['stock-movements'] })
    void queryClient.invalidateQueries({ queryKey: ['reports'] })
  }

  const onSubmit = async (values: FormValues) => {
    try {
      if (product) {
        const { product: saved } = await productsApi.update(product.id, toInput(values, true))
        setProduct(saved)
        reset(toFormValues(saved))
        toast.success(`${saved.title} saved`)
      } else {
        const { product: saved } = await productsApi.create(toInput(values, false))
        setProduct(saved)
        toast.success(`${saved.title} created. Now add its images.`)
        navigate(`/products/${saved.id}`, { replace: true })
      }
    } catch (err) {
      // API field errors look like "title" or "variants.2.sku" — the same paths as the form.
      const details = fieldErrors(err).filter((d) => ROOT_FIELDS.includes(d.field.split('.')[0]!))
      details.forEach((d) => setError(d.field as FieldPath<FormValues>, { message: d.message }))
      if (!details.length) setError('root', { message: errorMessage(err) })
      toast.error(details.length ? 'Please fix the highlighted fields' : errorMessage(err))
    }
  }

  const variantError = (i: number, field: keyof VariantValues) => errors.variants?.[i]?.[field]?.message

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="icon" asChild>
          <Link to="/products" aria-label="Back to products">
            <ArrowLeft />
          </Link>
        </Button>
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 className="truncate text-lg font-semibold">{product?.title ?? 'New product'}</h2>
          {product && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <ProductStatusBadge status={product.status} />
              <span>/{product.slug}</span>
            </div>
          )}
        </div>
        {canSave && (
          <Button type="submit" disabled={isSubmitting || (editing && !isDirty)}>
            {isSubmitting && <Loader2 className="animate-spin" />}
            {editing ? 'Save changes' : 'Create product'}
          </Button>
        )}
      </div>
      {errors.root && <p className="text-sm text-destructive">{errors.root.message}</p>}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* Main column */}
        <div className="flex min-w-0 flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="title">Title</Label>
                <Input
                  id="title"
                  autoComplete="off"
                  placeholder="Optimum Nutrition Gold Standard 100% Whey Protein"
                  aria-invalid={!!errors.title}
                  {...register('title')}
                />
                <FieldError message={errors.title?.message} />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="description">Description (optional)</Label>
                <Textarea id="description" rows={5} aria-invalid={!!errors.description} {...register('description')} />
                <FieldError message={errors.description?.message} />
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
                  <FieldError message={errors.slug.message} />
                ) : (
                  <p className="text-xs text-muted-foreground">Used in the product's storefront URL.</p>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Key features</CardTitle>
              <CardDescription>Short selling points and nutrition facts, e.g. "24g of protein per serving". Up to 10.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {features.fields.map((f, i) => (
                <div key={f.id} className="flex flex-col gap-1">
                  <div className="flex gap-2">
                    <Input
                      placeholder={`Feature ${i + 1}`}
                      maxLength={150}
                      aria-invalid={!!errors.keyFeatures?.[i]?.value}
                      {...register(`keyFeatures.${i}.value`)}
                    />
                    <Button type="button" variant="ghost" size="icon" onClick={() => features.remove(i)} aria-label="Remove feature">
                      <X />
                    </Button>
                  </div>
                  <FieldError message={errors.keyFeatures?.[i]?.value?.message} />
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="self-start"
                disabled={features.fields.length >= 10}
                onClick={() => features.append({ value: '' })}
              >
                <Plus /> Add feature
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Variants</CardTitle>
              <CardDescription>
                One row per weight + flavour you sell, each with its own SKU, price (whole taka) and stock. Inactive rows are hidden
                from the storefront.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted-foreground">
                      <th className="pb-2 font-medium">SKU</th>
                      <th className="pb-2 font-medium">Weight</th>
                      <th className="pb-2 font-medium">Flavour</th>
                      <th className="pb-2 font-medium">Price ৳</th>
                      <th className="pb-2 font-medium">Compare at ৳</th>
                      <th className="pb-2 font-medium">Stock</th>
                      <th className="pb-2 text-center font-medium">Active</th>
                      <th className="w-16" />
                    </tr>
                  </thead>
                  <tbody>
                    {variants.fields.map((field, i) => (
                      <tr key={field.key} className="align-top">
                        <td className="py-1 pr-2">
                          <Input
                            className="w-36 uppercase"
                            placeholder="ON-GSW-5LB-RR"
                            aria-label={`SKU, row ${i + 1}`}
                            aria-invalid={!!variantError(i, 'sku')}
                            {...register(`variants.${i}.sku`)}
                          />
                          <FieldError message={variantError(i, 'sku')} />
                        </td>
                        <td className="py-1 pr-2">
                          <Input
                            className="w-20"
                            placeholder="5lb"
                            aria-label={`Weight, row ${i + 1}`}
                            aria-invalid={!!variantError(i, 'weight')}
                            {...register(`variants.${i}.weight`)}
                          />
                          <FieldError message={variantError(i, 'weight')} />
                        </td>
                        <td className="py-1 pr-2">
                          <Input
                            className="w-40"
                            placeholder="Double Rich Chocolate"
                            aria-label={`Flavour, row ${i + 1}`}
                            aria-invalid={!!variantError(i, 'flavour')}
                            {...register(`variants.${i}.flavour`)}
                          />
                          <FieldError message={variantError(i, 'flavour')} />
                        </td>
                        <td className="py-1 pr-2">
                          <Input
                            className="w-24 tabular-nums"
                            inputMode="numeric"
                            placeholder="21990"
                            aria-label={`Price, row ${i + 1}`}
                            aria-invalid={!!variantError(i, 'price')}
                            {...register(`variants.${i}.price`)}
                          />
                          <FieldError message={variantError(i, 'price')} />
                        </td>
                        <td className="py-1 pr-2">
                          <Input
                            className="w-24 tabular-nums"
                            inputMode="numeric"
                            placeholder="—"
                            aria-label={`Compare-at price, row ${i + 1}`}
                            aria-invalid={!!variantError(i, 'compareAtPrice')}
                            {...register(`variants.${i}.compareAtPrice`)}
                          />
                          <FieldError message={variantError(i, 'compareAtPrice')} />
                        </td>
                        <td className="py-1 pr-2">
                          <Input
                            className="w-20 tabular-nums"
                            inputMode="numeric"
                            aria-label={`Stock, row ${i + 1}`}
                            aria-invalid={!!variantError(i, 'stock')}
                            {...register(`variants.${i}.stock`)}
                          />
                          <FieldError message={variantError(i, 'stock')} />
                        </td>
                        <td className="py-1 pr-2 text-center">
                          <input
                            type="checkbox"
                            className="mt-2 size-4 accent-primary"
                            aria-label={`Active, row ${i + 1}`}
                            {...register(`variants.${i}.isActive`)}
                          />
                        </td>
                        <td className="py-1">
                          <div className="flex">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => variants.insert(i + 1, emptyVariant(getValues(`variants.${i}`)))}
                              aria-label={`Duplicate row ${i + 1}`}
                              title="Add a row below with the same weight and price"
                            >
                              <Copy />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              disabled={variants.fields.length <= 1}
                              onClick={() => variants.remove(i)}
                              aria-label={`Remove row ${i + 1}`}
                            >
                              <Trash2 />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <FieldError message={errors.variants?.message ?? errors.variants?.root?.message} />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={variants.fields.length >= 100}
                  onClick={() => variants.append(emptyVariant())}
                >
                  <Plus /> Add variant
                </Button>
                {product && product.variants.length > 0 && (
                  <span className="text-xs text-muted-foreground">
                    Saved: {product.options.weights.length} {product.options.weights.length === 1 ? 'weight' : 'weights'},{' '}
                    {product.options.flavours.length} {product.options.flavours.length === 1 ? 'flavour' : 'flavours'}, from{' '}
                    {formatTaka(Math.min(...product.variants.map((v) => v.price)))}
                  </span>
                )}
              </div>
            </CardContent>
          </Card>

          {product && <RecentStock productId={product.id} />}
        </div>

        {/* Side column */}
        <div className="flex min-w-0 flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Visibility</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label>Status</Label>
                <Controller
                  control={control}
                  name="status"
                  render={({ field: { value, onChange } }) => (
                    <Select value={value} onValueChange={onChange}>
                      <SelectTrigger className="w-full" aria-invalid={!!errors.status}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="active">Active (shown on the storefront)</SelectItem>
                        <SelectItem value="inactive">Inactive (hidden)</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
                <FieldError message={errors.status?.message} />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="size-4 accent-primary" {...register('isFeatured')} />
                Featured on the homepage
              </label>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Organization</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label>Brand</Label>
                <Controller
                  control={control}
                  name="brand"
                  render={({ field: { value, onChange } }) => (
                    <Select value={value || undefined} onValueChange={onChange}>
                      <SelectTrigger className="w-full" aria-invalid={!!errors.brand}>
                        <SelectValue placeholder="Choose a brand" />
                      </SelectTrigger>
                      <SelectContent>
                        {brandList?.brands.map((b) => (
                          <SelectItem key={b.id} value={b.id}>
                            {b.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <FieldError message={errors.brand?.message} />
                {brandList && brandList.brands.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    No brands yet.{' '}
                    <Link to="/brands" className="underline">
                      Create one first
                    </Link>
                    .
                  </p>
                )}
              </div>
              <div className="flex flex-col gap-2">
                <Label>Category</Label>
                <Controller
                  control={control}
                  name="category"
                  render={({ field: { value, onChange } }) => (
                    <Select value={value || undefined} onValueChange={onChange}>
                      <SelectTrigger className="w-full" aria-invalid={!!errors.category}>
                        <SelectValue placeholder="Choose a category" />
                      </SelectTrigger>
                      <SelectContent>
                        {catOptions.map((o) => (
                          <SelectItem key={o.id} value={o.id}>
                            <span style={{ paddingLeft: `${o.depth * 12}px` }}>{o.title}</span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <FieldError message={errors.category?.message} />
                <p className="text-xs text-muted-foreground">
                  The product is listed only in this category, not in its parent or subcategories.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Images</CardTitle>
              {!product && <CardDescription>Create the product first, then add its images here.</CardDescription>}
            </CardHeader>
            {product && (
              <CardContent>
                <ProductImages product={product} onChange={setProduct} canEdit={can('products:update')} />
              </CardContent>
            )}
          </Card>
        </div>
      </div>
    </form>
  )
}

/** The product's latest stock changes, with a link to its full history. */
function RecentStock({ productId }: { productId: string }) {
  const { data, isPending } = useQuery({
    queryKey: ['stock-movements', { product: productId, limit: 8 }],
    queryFn: () => reportsApi.movements({ product: productId, limit: 8 }),
  })
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-1.5">
          <CardTitle>Recent stock changes</CardTitle>
          <CardDescription>Orders, cancellations, returns and edits</CardDescription>
        </div>
        {!!data?.total && (
          <Button asChild variant="outline" size="sm">
            <Link to={`/stock-history?product=${productId}`}>View all {data.total}</Link>
          </Button>
        )}
      </CardHeader>
      <CardContent className="px-0">
        {isPending ? (
          <Skeleton className="mx-6 h-24" />
        ) : !data?.data.length ? (
          <p className="px-6 text-sm text-muted-foreground">No stock changes recorded yet.</p>
        ) : (
          <StockMovementsTable rows={data.data} showProduct={false} />
        )}
      </CardContent>
    </Card>
  )
}
