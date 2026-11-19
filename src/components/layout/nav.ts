import { LayoutDashboard, Settings, ShieldCheck, Users, type LucideIcon } from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  /** Hidden unless the admin has this permission. */
  permission?: string
}

// Add new sections here; the sidebar and route guards read the same permissions.
export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/users', label: 'Users', icon: Users, permission: 'users:read' },
  { to: '/admins', label: 'Admins', icon: ShieldCheck, permission: 'admins:read' },
  { to: '/settings', label: 'Settings', icon: Settings },
]
