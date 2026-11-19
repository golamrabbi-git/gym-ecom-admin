import { useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { MoreHorizontal, Plus, Search, ShieldBan, ShieldCheck, Trash2 } from 'lucide-react'
import { useAuth } from '@/lib/auth-context'
import { adminsApi } from '@/lib/endpoints'
import { errorMessage, formatDate, roleLabel } from '@/lib/format'
import type { Admin } from '@/lib/types'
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
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Pagination } from '@/components/pagination'
import { StatusBadge } from '@/components/status-badge'
import { CreateAdminDialog } from './create-admin-dialog'

const PAGE_SIZE = 20

export function AdminsPage() {
  const { admin: me, can } = useAuth()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [creating, setCreating] = useState(false)
  const [toDelete, setToDelete] = useState<Admin | null>(null)
  const q = useDebounce(search.trim())

  const params = { page, limit: PAGE_SIZE, q }
  const { data, isPending, isError, error } = useQuery({
    queryKey: ['admins', 'list', params],
    queryFn: () => adminsApi.list(params),
    placeholderData: keepPreviousData,
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admins'] })

  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Parameters<typeof adminsApi.update>[1] }) => adminsApi.update(id, body),
    onSuccess: () => {
      toast.success('Admin updated')
      invalidate()
    },
    onError: (err) => toast.error(errorMessage(err)),
  })

  const remove = useMutation({
    mutationFn: (id: string) => adminsApi.remove(id),
    onSuccess: () => {
      toast.success('Admin deleted')
      invalidate()
    },
    onError: (err) => toast.error(errorMessage(err)),
  })

  const canUpdate = can('admins:update')
  const canDelete = can('admins:delete')
  // The super admin and your own account can't be suspended or deleted (the API enforces this too).
  const isProtected = (a: Admin) => a.role === 'super_admin' || a.id === me?.id

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            placeholder="Search name, email or phone"
            className="pl-8"
          />
        </div>
        {can('admins:create') && (
          <Button onClick={() => setCreating(true)}>
            <Plus /> New admin
          </Button>
        )}
      </div>

      <Card className="py-0">
        <CardContent className="px-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Admin</TableHead>
                <TableHead>Role</TableHead>
                <TableHead className="hidden md:table-cell">Phone</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden lg:table-cell">Created</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {isPending &&
                Array.from({ length: 3 }, (_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={6} className="pl-4">
                      <Skeleton className="h-6 w-full" />
                    </TableCell>
                  </TableRow>
                ))}
              {isError && (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-destructive">
                    {errorMessage(error)}
                  </TableCell>
                </TableRow>
              )}
              {data?.data.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                    No admins found.
                  </TableCell>
                </TableRow>
              )}
              {data?.data.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="pl-4">
                    <div className="flex flex-col">
                      <span className="font-medium">
                        {a.name}
                        {a.id === me?.id && <span className="ml-1 text-xs text-muted-foreground">(you)</span>}
                      </span>
                      <span className="text-xs text-muted-foreground">{a.email}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={a.role === 'super_admin' ? 'default' : 'outline'}>{roleLabel(a.role)}</Badge>
                  </TableCell>
                  <TableCell className="hidden tabular-nums text-muted-foreground md:table-cell">{a.phone ?? '—'}</TableCell>
                  <TableCell>
                    <StatusBadge status={a.status} />
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground lg:table-cell">{formatDate(a.createdAt)}</TableCell>
                  <TableCell>
                    {!isProtected(a) && (canUpdate || canDelete) && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${a.name}`}>
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {canUpdate &&
                            (a.status === 'active' ? (
                              <DropdownMenuItem onClick={() => update.mutate({ id: a.id, body: { status: 'suspended' } })}>
                                <ShieldBan /> Suspend
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem onClick={() => update.mutate({ id: a.id, body: { status: 'active' } })}>
                                <ShieldCheck /> Activate
                              </DropdownMenuItem>
                            ))}
                          {canUpdate && (
                            <DropdownMenuItem
                              onClick={() =>
                                update.mutate({ id: a.id, body: { role: a.role === 'admin' ? 'support' : 'admin' } })
                              }
                            >
                              Make {a.role === 'admin' ? 'Support' : 'Admin'}
                            </DropdownMenuItem>
                          )}
                          {canDelete && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem variant="destructive" onClick={() => setToDelete(a)}>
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

      {data && <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onPageChange={setPage} />}

      <CreateAdminDialog open={creating} onOpenChange={setCreating} onCreated={invalidate} />
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={`Delete ${toDelete?.name}?`}
        description="This permanently deletes the admin account and ends its sessions."
        onConfirm={() => toDelete && remove.mutate(toDelete.id)}
      />
    </div>
  )
}
