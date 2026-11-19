import { Badge } from '@/components/ui/badge'
import type { AccountStatus } from '@/lib/types'

export function StatusBadge({ status }: { status: AccountStatus }) {
  return status === 'active' ? <Badge variant="secondary">Active</Badge> : <Badge variant="destructive">Suspended</Badge>
}
