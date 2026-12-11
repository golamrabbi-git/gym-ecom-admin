import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Eye, EyeOff, ImageIcon, MoreHorizontal, Pencil, Plus, Search, Star, Trash2 } from 'lucide-react'
import { useAuth } from '@/lib/auth-context'
import { categoryOptions } from '@/lib/category-options'
import { brandsApi, categoriesApi, productsApi, type ProductListParams } from '@/lib/endpoints'
import { errorMessage, formatTaka } from '@/lib/format'
import type { Product, ProductStatus } from '@/lib/types'
import { useDebounce } from '@/hooks/use-debounce'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Pagination } from '@/components/pagination'

const PAGE_SIZE = 20
const ALL = 'all' // Radix Select can't use an empty value

/** "৳9,990 – ৳21,990" over the active variants (all variants if none is active). */
const priceRange = (p: Product) => {
  const pool = p.variants.some((v) => v.isActive) ? p.variants.filter((v) => v.isActive) : p.variants
  if (!pool.length) return '—'
  const prices = pool.map((v) => v.price)
  const min = Math.min(...prices)
  const max = Math.max(...prices)
  return min === max ? formatTaka(min) : `${formatTaka(min)} – ${formatTaka(max)}`
}

const totalStock = (p: Product) => p.variants.reduce((sum, v) => sum + (v.isActive ? v.stock : 0), 0)

export function ProductStatusBadge({ status }: { status: ProductStatus }) {
  return status === 'active' ? <Badge variant="secondary">Active</Badge> : <Badge variant="outline">Inactive</Badge>
}

export function ProductsPage() {
  const { can } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<string>(ALL)
  const [category, setCategory] = useState<string>(ALL)
  const [brand, setBrand] = useState<string>(ALL)
  const [page, setPage] = useState(1)
  const [toDelete, setToDelete] = useState<Product | null>(null)
  const q = useDebounce(search.trim())

  const params: ProductListParams = {
    page,
    limit: PAGE_SIZE,
    q,
    ...(status !== ALL && { status: status as ProductStatus }),
    ...(category !== ALL && { category }),
    ...(brand !== ALL && { brand }),
  }
  const { data, isPending, isError, error } = useQuery({
    queryKey: ['products', 'list', params],
    queryFn: () => productsApi.list(params),
    placeholderData: keepPreviousData,
  })

  // Filter choices. Without the read permission the filter is simply not shown.
  const canReadCategories = can('categories:read')
  const canReadBrands = can('brands:read')
  const { data: tree } = useQuery({
    queryKey: ['categories', 'tree'],
    queryFn: () => categoriesApi.tree(),
    enabled: canReadCategories,
  })
  const { data: brandList } = useQuery({
    queryKey: ['brands', 'list', ''],
    queryFn: () => brandsApi.list(),
    enabled: canReadBrands,
  })
  const catOptions = useMemo(() => categoryOptions(tree?.categories ?? []), [tree])

  const invalidate = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['products'] }),
      queryClient.invalidateQueries({ queryKey: ['stock-movements'] }),
      queryClient.invalidateQueries({ queryKey: ['reports'] }),
    ])

  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Parameters<typeof productsApi.update>[1] }) => productsApi.update(id, body),
    onSuccess: ({ product }) => {
      toast.success(`${product.title} updated`)
      invalidate()
    },
    onError: (err) => toast.error(errorMessage(err)),
  })

  const remove = useMutation({
    mutationFn: (id: string) => productsApi.remove(id),
    onSuccess: () => {
      toast.success('Product deleted')
      invalidate()
    },
    onError: (err) => toast.error(errorMessage(err)),
  })

  const canUpdate = can('products:update')
  const canDelete = can('products:delete')
  const filterChange = (set: (v: string) => void) => (v: string) => {
    set(v)
    setPage(1)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 lg:flex-row">
        <div className="relative flex-1">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            placeholder="Search title, slug or SKU"
            className="pl-8"
          />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <Select value={status} onValueChange={filterChange(setStatus)}>
            <SelectTrigger className="w-full sm:w-36" aria-label="Status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All statuses</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
          {canReadCategories && (
            <Select value={category} onValueChange={filterChange(setCategory)}>
              <SelectTrigger className="w-full sm:w-44" aria-label="Category">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All categories</SelectItem>
                {catOptions.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    <span style={{ paddingLeft: `${o.depth * 12}px` }}>{o.title}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {canReadBrands && (
            <Select value={brand} onValueChange={filterChange(setBrand)}>
              <SelectTrigger className="w-full sm:w-44" aria-label="Brand">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All brands</SelectItem>
                {brandList?.brands.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {can('products:create') && (
            <Button asChild className="col-span-2">
              <Link to="/products/new">
                <Plus /> New product
              </Link>
            </Button>
          )}
        </div>
      </div>

      <Card className="py-0">
        <CardContent className="px-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Product</TableHead>
                <TableHead className="hidden md:table-cell">Brand</TableHead>
                <TableHead className="hidden xl:table-cell">Category</TableHead>
                <TableHead>Price</TableHead>
                <TableHead className="hidden sm:table-cell">Stock</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {isPending &&
                Array.from({ length: 4 }, (_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={7} className="pl-4">
                      <Skeleton className="h-10 w-full" />
                    </TableCell>
                  </TableRow>
                ))}
              {isError && (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-destructive">
                    {errorMessage(error)}
                  </TableCell>
                </TableRow>
              )}
              {data?.data.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                    {q || status !== ALL || category !== ALL || brand !== ALL
                      ? 'No products match these filters.'
                      : 'No products yet. Create the first one.'}
                  </TableCell>
                </TableRow>
              )}
              {data?.data.map((p) => {
                const stock = totalStock(p)
                return (
                  <TableRow key={p.id} className="cursor-pointer" onClick={() => navigate(`/products/${p.id}`)}>
                    <TableCell className="pl-4">
                      <div className="flex items-center gap-3">
                        <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted">
                          {p.images[0] ? (
                            <img src={p.images[0].url} alt="" className="size-full object-cover" />
                          ) : (
                            <ImageIcon className="size-4 text-muted-foreground" />
                          )}
                        </div>
                        <div className="flex min-w-0 flex-col">
                          <span className="flex items-center gap-1 font-medium">
                            <span className="line-clamp-1">{p.title}</span>
                            {p.isFeatured && <Star className="size-3.5 shrink-0 fill-current text-amber-500" aria-label="Featured" />}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {p.variants.length} {p.variants.length === 1 ? 'variant' : 'variants'}
                          </span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground md:table-cell">{p.brand?.name ?? '—'}</TableCell>
                    <TableCell className="hidden text-muted-foreground xl:table-cell">{p.category?.title ?? '—'}</TableCell>
                    <TableCell className="tabular-nums whitespace-nowrap">{priceRange(p)}</TableCell>
                    <TableCell className="hidden sm:table-cell">
                      {p.inStock ? (
                        <span className="tabular-nums text-muted-foreground">{stock}</span>
                      ) : (
                        <Badge variant="destructive">Out of stock</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <ProductStatusBadge status={p.status} />
                    </TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      {(canUpdate || canDelete) && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${p.title}`}>
                              <MoreHorizontal />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {canUpdate && (
                              <>
                                <DropdownMenuItem onClick={() => navigate(`/products/${p.id}`)}>
                                  <Pencil /> Edit
                                </DropdownMenuItem>
                                {p.status === 'active' ? (
                                  <DropdownMenuItem onClick={() => update.mutate({ id: p.id, body: { status: 'inactive' } })}>
                                    <EyeOff /> Deactivate
                                  </DropdownMenuItem>
                                ) : (
                                  <DropdownMenuItem onClick={() => update.mutate({ id: p.id, body: { status: 'active' } })}>
                                    <Eye /> Activate
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuItem onClick={() => update.mutate({ id: p.id, body: { isFeatured: !p.isFeatured } })}>
                                  <Star /> {p.isFeatured ? 'Remove from featured' : 'Mark as featured'}
                                </DropdownMenuItem>
                              </>
                            )}
                            {canDelete && (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem variant="destructive" onClick={() => setToDelete(p)}>
                                  <Trash2 /> Delete
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {data && <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onPageChange={setPage} />}

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={`Delete ${toDelete?.title}?`}
        description="This permanently deletes the product, all its variants and its images. It cannot be undone."
        onConfirm={() => toDelete && remove.mutate(toDelete.id)}
      />
    </div>
  )
}
