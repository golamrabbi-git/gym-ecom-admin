import { Fragment, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ChevronRight, FolderPlus, ImageIcon, MoreHorizontal, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { useAuth } from '@/lib/auth-context'
import { categoriesApi } from '@/lib/endpoints'
import { errorMessage, formatDate } from '@/lib/format'
import type { Category, CategoryNode } from '@/lib/types'
import { cn } from '@/lib/utils'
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
import { CategoryDialog } from './category-dialog'

type DialogState = { mode: 'create'; parent: string | null } | { mode: 'edit'; category: Category } | null

/** Keeps nodes that match the search, plus their ancestors so the match stays in context. */
const filterTree = (nodes: CategoryNode[], q: string): CategoryNode[] =>
  nodes.flatMap((n) => {
    const children = filterTree(n.children, q)
    const matches = n.title.toLowerCase().includes(q) || n.slug.includes(q)
    return matches || children.length ? [{ ...n, children: matches && !children.length ? n.children : children }] : []
  })

const countAll = (nodes: CategoryNode[]): number => nodes.reduce((sum, n) => sum + 1 + countAll(n.children), 0)

export function CategoriesPage() {
  const { can } = useAuth()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const [dialog, setDialog] = useState<DialogState>(null)
  const [toDelete, setToDelete] = useState<CategoryNode | null>(null)

  const { data, isPending, isError, error } = useQuery({
    queryKey: ['categories', 'tree'],
    queryFn: () => categoriesApi.tree(),
  })
  const tree = useMemo(() => data?.categories ?? [], [data])

  const q = search.trim().toLowerCase()
  const visible = useMemo(() => (q ? filterTree(tree, q) : tree), [tree, q])
  const total = useMemo(() => countAll(tree), [tree])

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['categories'] })

  const remove = useMutation({
    mutationFn: (id: string) => categoriesApi.remove(id),
    onSuccess: () => {
      toast.success('Category deleted')
      invalidate()
    },
    onError: (err) => toast.error(errorMessage(err)),
  })

  const canCreate = can('categories:create')
  const canUpdate = can('categories:update')
  const canDelete = can('categories:delete')

  const toggle = (id: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  // While searching every match is shown expanded.
  const isOpen = (id: string) => !!q || !collapsed.has(id)

  const renderRows = (nodes: CategoryNode[], depth: number) =>
    nodes.map((node) => {
      const hasChildren = node.children.length > 0
      return (
        <Fragment key={node.id}>
          <TableRow>
            <TableCell className="pl-4">
              <div className="flex items-center gap-2" style={{ paddingLeft: `${depth * 24}px` }}>
                {hasChildren ? (
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => toggle(node.id)}
                    aria-label={`${isOpen(node.id) ? 'Collapse' : 'Expand'} ${node.title}`}
                    aria-expanded={isOpen(node.id)}
                  >
                    <ChevronRight className={cn('transition-transform', isOpen(node.id) && 'rotate-90')} />
                  </Button>
                ) : (
                  <span className="size-6 shrink-0" />
                )}
                <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted">
                  {node.image ? (
                    <img src={node.image} alt="" className="size-full object-cover" />
                  ) : (
                    <ImageIcon className="size-4 text-muted-foreground" />
                  )}
                </div>
                <div className="flex min-w-0 flex-col">
                  <span className="truncate font-medium">{node.title}</span>
                  <span className="truncate text-xs text-muted-foreground">/{node.slug}</span>
                </div>
              </div>
            </TableCell>
            <TableCell className="hidden max-w-xs md:table-cell">
              <span className="line-clamp-2 text-muted-foreground">{node.description ?? '—'}</span>
            </TableCell>
            <TableCell className="tabular-nums text-muted-foreground">{node.children.length || '—'}</TableCell>
            <TableCell className="hidden text-muted-foreground lg:table-cell">{formatDate(node.createdAt)}</TableCell>
            <TableCell>
              {(canCreate || canUpdate || canDelete) && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${node.title}`}>
                      <MoreHorizontal />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {canCreate && (
                      <DropdownMenuItem onClick={() => setDialog({ mode: 'create', parent: node.id })}>
                        <FolderPlus /> Add subcategory
                      </DropdownMenuItem>
                    )}
                    {canUpdate && (
                      <DropdownMenuItem onClick={() => setDialog({ mode: 'edit', category: node })}>
                        <Pencil /> Edit
                      </DropdownMenuItem>
                    )}
                    {canDelete && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          variant="destructive"
                          disabled={hasChildren}
                          onClick={() => setToDelete(node)}
                        >
                          <Trash2 /> {hasChildren ? 'Delete (remove subcategories first)' : 'Delete'}
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </TableCell>
          </TableRow>
          {hasChildren && isOpen(node.id) && renderRows(node.children, depth + 1)}
        </Fragment>
      )
    })

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title or slug"
            className="pl-8"
          />
        </div>
        {canCreate && (
          <Button onClick={() => setDialog({ mode: 'create', parent: null })}>
            <Plus /> New category
          </Button>
        )}
      </div>

      <Card className="py-0">
        <CardContent className="px-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Category</TableHead>
                <TableHead className="hidden md:table-cell">Description</TableHead>
                <TableHead>Subcategories</TableHead>
                <TableHead className="hidden lg:table-cell">Created</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {isPending &&
                Array.from({ length: 3 }, (_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={5} className="pl-4">
                      <Skeleton className="h-9 w-full" />
                    </TableCell>
                  </TableRow>
                ))}
              {isError && (
                <TableRow>
                  <TableCell colSpan={5} className="py-10 text-center text-destructive">
                    {errorMessage(error)}
                  </TableCell>
                </TableRow>
              )}
              {data && visible.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                    {q ? 'No categories match your search.' : 'No categories yet. Create the first one.'}
                  </TableCell>
                </TableRow>
              )}
              {renderRows(visible, 0)}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {data && (
        <p className="text-sm text-muted-foreground">
          {total} {total === 1 ? 'category' : 'categories'} in total
        </p>
      )}

      <CategoryDialog
        open={!!dialog}
        onOpenChange={(open) => !open && setDialog(null)}
        category={dialog?.mode === 'edit' ? dialog.category : null}
        defaultParent={dialog?.mode === 'create' ? dialog.parent : null}
        tree={tree}
        onSaved={invalidate}
      />
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={`Delete ${toDelete?.title}?`}
        description="This permanently deletes the category and its image. It cannot be undone."
        onConfirm={() => toDelete && remove.mutate(toDelete.id)}
      />
    </div>
  )
}
