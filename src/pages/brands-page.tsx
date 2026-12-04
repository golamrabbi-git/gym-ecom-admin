import { useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ImageIcon, MoreHorizontal, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { useAuth } from '@/lib/auth-context'
import { brandsApi } from '@/lib/endpoints'
import { errorMessage, formatDate } from '@/lib/format'
import type { Brand } from '@/lib/types'
import { useDebounce } from '@/hooks/use-debounce'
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
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { BrandDialog } from './brand-dialog'

type DialogState = { mode: 'create' } | { mode: 'edit'; brand: Brand } | null

export function BrandsPage() {
  const { can } = useAuth()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [dialog, setDialog] = useState<DialogState>(null)
  const [toDelete, setToDelete] = useState<Brand | null>(null)
  const q = useDebounce(search.trim())

  const { data, isPending, isError, error } = useQuery({
    queryKey: ['brands', 'list', q],
    queryFn: () => brandsApi.list(q || undefined),
    placeholderData: keepPreviousData,
  })
  const brands = data?.brands ?? []

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['brands'] })

  const remove = useMutation({
    mutationFn: (id: string) => brandsApi.remove(id),
    onSuccess: () => {
      toast.success('Brand deleted')
      invalidate()
    },
    onError: (err) => toast.error(errorMessage(err)),
  })

  const canUpdate = can('brands:update')
  const canDelete = can('brands:delete')

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or slug" className="pl-8" />
        </div>
        {can('brands:create') && (
          <Button onClick={() => setDialog({ mode: 'create' })}>
            <Plus /> New brand
          </Button>
        )}
      </div>

      <Card className="py-0">
        <CardContent className="px-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Brand</TableHead>
                <TableHead className="hidden md:table-cell">Description</TableHead>
                <TableHead className="hidden lg:table-cell">Created</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {isPending &&
                Array.from({ length: 3 }, (_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={4} className="pl-4">
                      <Skeleton className="h-9 w-full" />
                    </TableCell>
                  </TableRow>
                ))}
              {isError && (
                <TableRow>
                  <TableCell colSpan={4} className="py-10 text-center text-destructive">
                    {errorMessage(error)}
                  </TableCell>
                </TableRow>
              )}
              {data && brands.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="py-10 text-center text-muted-foreground">
                    {q ? 'No brands match your search.' : 'No brands yet. Create the first one.'}
                  </TableCell>
                </TableRow>
              )}
              {brands.map((b) => (
                <TableRow key={b.id}>
                  <TableCell className="pl-4">
                    <div className="flex items-center gap-3">
                      <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted">
                        {b.logo ? (
                          <img src={b.logo} alt="" className="size-full object-contain" />
                        ) : (
                          <ImageIcon className="size-4 text-muted-foreground" />
                        )}
                      </div>
                      <div className="flex min-w-0 flex-col">
                        <span className="truncate font-medium">{b.name}</span>
                        <span className="truncate text-xs text-muted-foreground">/{b.slug}</span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="hidden max-w-sm md:table-cell">
                    <span className="line-clamp-2 text-muted-foreground">{b.description ?? '—'}</span>
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground lg:table-cell">{formatDate(b.createdAt)}</TableCell>
                  <TableCell>
                    {(canUpdate || canDelete) && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${b.name}`}>
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {canUpdate && (
                            <DropdownMenuItem onClick={() => setDialog({ mode: 'edit', brand: b })}>
                              <Pencil /> Edit
                            </DropdownMenuItem>
                          )}
                          {canDelete && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem variant="destructive" onClick={() => setToDelete(b)}>
                                <Trash2 /> Delete
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {data && (
        <p className="text-sm text-muted-foreground">
          {brands.length} {brands.length === 1 ? 'brand' : 'brands'}
        </p>
      )}

      <BrandDialog
        open={!!dialog}
        onOpenChange={(open) => !open && setDialog(null)}
        brand={dialog?.mode === 'edit' ? dialog.brand : null}
        onSaved={invalidate}
      />
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={`Delete ${toDelete?.name}?`}
        description="This permanently deletes the brand and its logo. A brand that products still use can't be deleted."
        onConfirm={() => toDelete && remove.mutate(toDelete.id)}
      />
    </div>
  )
}
