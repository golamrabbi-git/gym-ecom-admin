import { FolderTree, History, TicketPercent, Package, ReceiptText, Store, Tags, LayoutDashboard, Settings, ShieldCheck, Users, type LucideIcon } from 'lucide-react'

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
  { to: '/orders', label: 'Orders', icon: ReceiptText, permission: 'orders:read' },
  { to: '/coupons', label: 'Coupons', icon: TicketPercent, permission: 'coupons:read' },
  { to: '/users', label: 'Users', icon: Users, permission: 'users:read' },
  { to: '/products', label: 'Products', icon: Package, permission: 'products:read' },
  { to: '/stock-history', label: 'Stock history', icon: History, permission: 'products:read' },
  { to: '/categories', label: 'Categories', icon: FolderTree, permission: 'categories:read' },
  { to: '/brands', label: 'Brands', icon: Tags, permission: 'brands:read' },
  { to: '/admins', label: 'Admins', icon: ShieldCheck, permission: 'admins:read' },
  { to: '/store-settings', label: 'Store settings', icon: Store, permission: 'settings:read' },
  { to: '/settings', label: 'Settings', icon: Settings },
]
