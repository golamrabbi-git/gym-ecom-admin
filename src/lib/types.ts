// Shapes returned by the Express API (express-app, /api/admin/*).

export type AdminRole = 'super_admin' | 'admin' | 'support'
export type AccountStatus = 'active' | 'suspended'

export interface Admin {
  id: string
  name: string
  email: string
  phone: string | null
  role: AdminRole
  /** Effective permissions (every permission for the super admin). */
  permissions: string[]
  status: AccountStatus
  createdAt: string
  updatedAt: string
}

export interface User {
  id: string
  name: string
  phone: string
  email: string | null
  avatar: string | null
  status: AccountStatus
  createdAt: string
  updatedAt: string
}

export interface Paginated<T> {
  data: T[]
  page: number
  limit: number
  total: number
  totalPages: number
}

/** Auth responses in cookie mode: the refresh token arrives as an httpOnly cookie instead. */
export interface AccessToken {
  accessToken: string
}

export interface FieldError {
  field: string
  message: string
}

/** A category. A subcategory is a category whose `parent` is set. */
export interface Category {
  id: string
  title: string
  slug: string
  description: string | null
  image: string | null
  /** Parent category id, or null for a top-level category. */
  parent: string | null
  createdAt: string
  updatedAt: string
}

/** A node of GET /categories/tree. */
export interface CategoryNode extends Category {
  children: CategoryNode[]
}

export interface Brand {
  id: string
  name: string
  slug: string
  description: string | null
  /** Public URL of the uploaded logo, or null. */
  logo: string | null
  createdAt: string
  updatedAt: string
}

export type ProductStatus = 'active' | 'inactive'

/** One weight + flavour combination. Prices are whole taka (BDT). */
export interface ProductVariant {
  id: string
  sku: string
  weight: string
  flavour: string
  price: number
  compareAtPrice: number | null
  stock: number
  isActive: boolean
}

export interface ProductImage {
  url: string
  alt: string
}

export interface Product {
  id: string
  title: string
  slug: string
  brand: { id: string; name?: string; slug?: string; logo?: string | null } | null
  category: { id: string; title?: string; slug?: string } | null
  description: string | null
  keyFeatures: string[]
  images: ProductImage[]
  /** Derived by the API from the variants. */
  options: { weights: string[]; flavours: string[] }
  variants: ProductVariant[]
  status: ProductStatus
  isFeatured: boolean
  /** Derived: any active variant has stock. */
  inStock: boolean
  createdAt: string
  updatedAt: string
}

// ---- Orders ----

export type OrderStatus = 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'returned'
export type PaymentStatus = 'unpaid' | 'paid' | 'refunded'

export interface OrderAddress {
  name: string
  phone: string
  division: string
  district: string
  area: string
  street: string
  note: string | null
}

export interface OrderItem {
  productId: string
  variantId: string
  title: string
  slug: string
  image: string | null
  sku: string
  weight: string
  flavour: string
  unitPrice: number
  compareAtPrice: number | null
  quantity: number
  lineTotal: number
}

export interface OrderEvent {
  type: 'placed' | 'status' | 'payment' | 'tracking' | 'note'
  status: OrderStatus | null
  paymentStatus: PaymentStatus | null
  trackingNumber: string | null
  note: string | null
  by: { kind: 'customer' | 'admin' | 'system'; id: string | null; name: string | null }
  at: string
}

export interface Order {
  id: string
  number: string
  userId: string
  customer: { name: string; phone: string; email: string | null }
  status: OrderStatus
  paymentStatus: PaymentStatus
  paymentMethod: 'cod'
  items: OrderItem[]
  itemCount: number
  address: OrderAddress
  subtotal: number
  deliveryCharge: number
  discount: number
  /** The coupon behind the discount, as it was when the order was placed. */
  coupon: { code: string; type: CouponType; value: number } | null
  total: number
  trackingNumber: string | null
  stockReturned: boolean
  history: OrderEvent[]
  /** Statuses staff can move it to from here. */
  nextStatuses: OrderStatus[]
  nextPaymentStatuses: PaymentStatus[]
  createdAt: string
  updatedAt: string
}

export interface OrderList extends Paginated<Order> {
  /** Orders matching the other filters, per status (for the tabs). */
  statusCounts: Record<OrderStatus, number>
}

// ---- Store settings ----

export interface DeliveryRates {
  /** Whole taka, for addresses in Dhaka district. */
  insideDhaka: number
  outsideDhaka: number
  /** Subtotal from which delivery is free; 0 = off. */
  freeOver: number
}

/** The store's details, printed on invoices and packing slips (null = not printed). */
export interface StoreProfile {
  name: string
  address: string | null
  phone: string | null
  email: string | null
  /** A line under the invoice totals, e.g. the return policy. */
  invoiceNote: string | null
}

export interface StoreSettings {
  delivery: DeliveryRates
  profile: StoreProfile
  /** null until someone saves the settings (the API's defaults apply). */
  updatedAt: string | null
  updatedBy: { id: string | null; name: string } | null
}

// ---- Reports ----

export interface SalesTotals {
  /** Orders not cancelled or returned. */
  orders: number
  revenue: number
  itemsSold: number
  averageOrder: number
  /** Paid so far (cash collected). */
  collected: number
  cancelled: number
}

export interface SalesReport {
  timezone: string
  today: SalesTotals
  last7Days: SalesTotals
  last30Days: SalesTotals
  /** One row per day (YYYY-MM-DD, Dhaka), oldest first, 30 days. */
  daily: { date: string; orders: number; revenue: number }[]
  bestSellers: { productId: string; title: string; image: string | null; quantity: number; revenue: number; orders: number }[]
  openOrders: { pending: number; confirmed: number; processing: number; shipped: number }
}

export interface StockLevels {
  /** Variants at or below this count are "low". */
  threshold: number
  lowCount: number
  outCount: number
  /** Lowest first, up to 10. */
  variants: { productId: string; variantId: string; title: string; image: string | null; sku: string; weight: string; flavour: string; stock: number }[]
}

export type MovementReason = 'order' | 'order_cancelled' | 'order_returned' | 'adjustment' | 'variant_removed'

export interface StockMovement {
  id: string
  productId: string
  variantId: string
  title: string
  sku: string
  weight: string
  flavour: string
  /** + added, - removed. */
  change: number
  stockAfter: number
  reason: MovementReason
  orderNumber: string | null
  note: string | null
  by: { kind: 'customer' | 'admin' | 'system'; id: string | null; name: string | null }
  createdAt: string
}

// ---- Coupons ----

export type CouponType = 'percent' | 'fixed'
export type CouponState = 'active' | 'scheduled' | 'expired' | 'inactive'

export interface Coupon {
  id: string
  code: string
  description: string | null
  /** percent: `value` % off the subtotal, capped at `maxDiscount`; fixed: `value` taka off. */
  type: CouponType
  value: number
  maxDiscount: number | null
  minSubtotal: number
  /** Dhaka days (YYYY-MM-DD), both inclusive; null = no limit. */
  startsOn: string | null
  endsOn: string | null
  /** null = unlimited. */
  usageLimit: number | null
  perCustomerLimit: number
  /** Orders placed with it, not counting cancelled ones. */
  usedCount: number
  isActive: boolean
  updatedBy: { id: string | null; name: string } | null
  createdAt: string
  updatedAt: string
}
