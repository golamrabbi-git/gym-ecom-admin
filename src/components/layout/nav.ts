import {
  FolderTree,
  History,
  LayoutDashboard,
  Package,
  ReceiptText,
  ShieldCheck,
  Store,
  Tags,
  TicketPercent,
  UserCog,
  Users,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  /** Hidden unless the admin has this permission. */
  permission?: string
}

export interface NavGroup {
  /** Section heading; the first group has none. */
  label?: string
  items: NavItem[]
}

// Add new sections here; the sidebar and route guards read the same permissions.
// A group is hidden when the admin can see none of its items.
export const NAV_GROUPS: NavGroup[] = [
  {
    items: [{ to: '/', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'Catalog',
    items: [
      { to: '/products', label: 'Products', icon: Package, permission: 'products:read' },
      { to: '/categories', label: 'Categories', icon: FolderTree, permission: 'categories:read' },
      { to: '/brands', label: 'Brands', icon: Tags, permission: 'brands:read' },
      { to: '/stock-history', label: 'Stock history', icon: History, permission: 'products:read' },
    ],
  },
  {
    label: 'Sales',
    items: [
      { to: '/orders', label: 'Orders', icon: ReceiptText, permission: 'orders:read' },
      { to: '/coupons', label: 'Coupons', icon: TicketPercent, permission: 'coupons:read' },
    ],
  },
  {
    label: 'People',
    items: [
      { to: '/users', label: 'Customers', icon: Users, permission: 'users:read' },
      { to: '/admins', label: 'Admins', icon: ShieldCheck, permission: 'admins:read' },
    ],
  },
  {
    label: 'Settings',
    items: [{ to: '/store-settings', label: 'Store settings', icon: Store, permission: 'settings:read' }],
  },
]

/** Pinned to the bottom of the sidebar; every admin can open it. */
export const ACCOUNT_ITEM: NavItem = { to: '/settings', label: 'My account', icon: UserCog }

export const NAV_ITEMS: NavItem[] = [...NAV_GROUPS.flatMap((g) => g.items), ACCOUNT_ITEM]
