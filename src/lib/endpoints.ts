import { api } from './api'
import type {
  AccessToken,
  AccountStatus,
  Admin,
  AdminRole,
  Brand,
  Category,
  CategoryNode,
  DeliveryRates,
  Coupon,
  CouponState,
  CouponType,
  MovementReason,
  SalesReport,
  StockLevels,
  StockMovement,
  StoreProfile,
  StoreSettings,
  Order,
  OrderList,
  OrderStatus,
  PaymentStatus,
  Paginated,
  Product,
  ProductImage,
  ProductStatus,
  ProductVariant,
  User,
} from './types'

export interface ListParams {
  page?: number
  limit?: number
  q?: string
  status?: AccountStatus
}

export const authApi = {
  login: (body: { email: string; password: string }) =>
    api<AccessToken & { admin: Admin }>('/auth/login', { method: 'POST', body, auth: false }),
  /** Revokes the session and clears the refresh cookie. */
  logout: () => api<void>('/auth/logout', { method: 'POST', auth: false }),
  me: () => api<{ admin: Admin }>('/auth/me'),
  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    api<AccessToken>('/auth/me/password', { method: 'PATCH', body }),
}

export const usersApi = {
  list: (params: ListParams) => api<Paginated<User>>('/users', { query: { ...params } }),
  update: (id: string, body: Partial<Pick<User, 'name' | 'phone' | 'status'>> & { email?: string | null; avatar?: null }) =>
    api<{ user: User }>(`/users/${id}`, { method: 'PATCH', body }),
  remove: (id: string) => api<void>(`/users/${id}`, { method: 'DELETE' }),
}

export interface CreateAdminInput {
  name: string
  email: string
  phone?: string
  password: string
  role: Exclude<AdminRole, 'super_admin'>
}

export const adminsApi = {
  list: (params: ListParams & { role?: AdminRole }) => api<Paginated<Admin>>('/admins', { query: { ...params } }),
  create: (body: CreateAdminInput) => api<{ admin: Admin }>('/admins', { method: 'POST', body }),
  update: (id: string, body: { name?: string; phone?: string | null; role?: CreateAdminInput['role']; status?: AccountStatus }) =>
    api<{ admin: Admin }>(`/admins/${id}`, { method: 'PATCH', body }),
  remove: (id: string) => api<void>(`/admins/${id}`, { method: 'DELETE' }),
}

export interface CategoryInput {
  title: string
  slug?: string
  /** null removes it (update only). */
  description?: string | null
  /** null = top-level. */
  parent?: string | null
}

export const categoriesApi = {
  tree: () => api<{ categories: CategoryNode[] }>('/categories/tree'),
  create: (body: CategoryInput) => api<{ category: Category }>('/categories', { method: 'POST', body }),
  update: (id: string, body: Partial<CategoryInput>) =>
    api<{ category: Category }>(`/categories/${id}`, { method: 'PATCH', body }),
  /** Refused (409) while the category still has subcategories. */
  remove: (id: string) => api<void>(`/categories/${id}`, { method: 'DELETE' }),
  uploadImage: (id: string, file: File) => {
    const form = new FormData()
    form.append('image', file)
    return api<{ category: Category }>(`/categories/${id}/image`, { method: 'PUT', body: form })
  },
  removeImage: (id: string) => api<{ category: Category }>(`/categories/${id}/image`, { method: 'DELETE' }),
}

export interface BrandInput {
  name: string
  slug?: string
  /** null removes it (update only). */
  description?: string | null
}

export const brandsApi = {
  list: (q?: string) => api<{ brands: Brand[] }>('/brands', { query: { q } }),
  create: (body: BrandInput) => api<{ brand: Brand }>('/brands', { method: 'POST', body }),
  update: (id: string, body: Partial<BrandInput>) => api<{ brand: Brand }>(`/brands/${id}`, { method: 'PATCH', body }),
  /** Refused (409) while products use the brand. */
  remove: (id: string) => api<void>(`/brands/${id}`, { method: 'DELETE' }),
  uploadLogo: (id: string, file: File) => {
    const form = new FormData()
    form.append('logo', file)
    return api<{ brand: Brand }>(`/brands/${id}/logo`, { method: 'PUT', body: form })
  },
  removeLogo: (id: string) => api<{ brand: Brand }>(`/brands/${id}/logo`, { method: 'DELETE' }),
}

/**
 * A variant as sent to the API: `id` keeps an existing variant (omit it for a new one). `stockWas` is
 * the stock the editor loaded; the API applies (stock - stockWas) to the current stock.
 */
export type VariantInput = Omit<ProductVariant, 'id'> & { id?: string; stockWas?: number }

export interface ProductInput {
  title: string
  slug?: string
  brand: string
  category: string
  /** null removes it (update only). */
  description?: string | null
  keyFeatures?: string[]
  variants: VariantInput[]
  status?: ProductStatus
  isFeatured?: boolean
}

export interface ProductListParams {
  page?: number
  limit?: number
  q?: string
  status?: ProductStatus
  category?: string
  brand?: string
}

export const productsApi = {
  list: (params: ProductListParams) => api<Paginated<Product>>('/products', { query: { ...params } }),
  get: (id: string) => api<{ product: Product }>(`/products/${id}`),
  create: (body: ProductInput) => api<{ product: Product }>('/products', { method: 'POST', body }),
  /** `variants`, when sent, replaces the whole list. */
  update: (id: string, body: Partial<ProductInput>) =>
    api<{ product: Product }>(`/products/${id}`, { method: 'PATCH', body }),
  remove: (id: string) => api<void>(`/products/${id}`, { method: 'DELETE' }),
  addImage: (id: string, file: File, alt = '') => {
    const form = new FormData()
    form.append('image', file)
    if (alt) form.append('alt', alt)
    return api<{ product: Product }>(`/products/${id}/images`, { method: 'POST', body: form })
  },
  /** Reorder or change alt text; must list exactly the current images. */
  updateImages: (id: string, images: ProductImage[]) =>
    api<{ product: Product }>(`/products/${id}/images`, { method: 'PATCH', body: { images } }),
  removeImage: (id: string, index: number) =>
    api<{ product: Product }>(`/products/${id}/images/${index}`, { method: 'DELETE' }),
}

// ---- Orders ----

export interface OrderListParams {
  page?: number
  limit?: number
  /** Order number, customer or recipient name, or phone. */
  q?: string
  status?: OrderStatus
  paymentStatus?: PaymentStatus
  /** YYYY-MM-DD, Dhaka time; `to` is inclusive. */
  from?: string
  to?: string
}

export interface OrderUpdate {
  status?: OrderStatus
  paymentStatus?: PaymentStatus
  /** null removes it. */
  trackingNumber?: string | null
  note?: string
  /** With status "returned": put the items back in stock. */
  restock?: boolean
}

export const ordersApi = {
  list: (params: OrderListParams) => api<OrderList>('/orders', { query: { ...params } }),
  get: (number: string) => api<{ order: Order }>(`/orders/${encodeURIComponent(number)}`),
  update: (number: string, body: OrderUpdate) =>
    api<{ order: Order }>(`/orders/${encodeURIComponent(number)}`, { method: 'PATCH', body }),
  /** PDFs: the invoice, or the packing slip (what to pack and what the courier collects). */
  document: (number: string, kind: 'invoice' | 'packing-slip') =>
    api<Blob>(`/orders/${encodeURIComponent(number)}/${kind}`, { as: 'blob' }),
}

// ---- Store settings ----

export const settingsApi = {
  get: () => api<{ settings: StoreSettings }>('/settings'),
  /** Only the rates sent change. Applies to orders placed afterwards. */
  updateDelivery: (body: Partial<DeliveryRates>) => api<{ settings: StoreSettings }>('/settings/delivery', { method: 'PATCH', body }),
  /** null or '' clears a field (the name can't be cleared). */
  updateProfile: (body: Partial<Record<keyof StoreProfile, string | null>>) =>
    api<{ settings: StoreSettings }>('/settings/profile', { method: 'PATCH', body }),
}

// ---- Reports and stock history ----

export interface StockMovementParams {
  page?: number
  limit?: number
  /** SKU, product title or order number. */
  q?: string
  product?: string
  variant?: string
  reason?: MovementReason
  /** YYYY-MM-DD, Dhaka time; `to` is inclusive. */
  from?: string
  to?: string
}

export const reportsApi = {
  sales: () => api<SalesReport>('/reports/sales'),
  stock: () => api<StockLevels>('/reports/stock'),
  movements: (params: StockMovementParams) => api<Paginated<StockMovement>>('/stock-movements', { query: { ...params } }),
}

// ---- Coupons ----

export interface CouponInput {
  code: string
  description?: string | null
  type: CouponType
  value: number
  /** null removes it. */
  maxDiscount?: number | null
  minSubtotal?: number
  startsOn?: string | null
  endsOn?: string | null
  usageLimit?: number | null
  perCustomerLimit?: number
  isActive?: boolean
}

export const couponsApi = {
  list: (params: { page?: number; limit?: number; q?: string; state?: CouponState }) =>
    api<Paginated<Coupon>>('/coupons', { query: { ...params } }),
  create: (body: CouponInput) => api<{ coupon: Coupon }>('/coupons', { method: 'POST', body }),
  update: (id: string, body: Partial<CouponInput>) => api<{ coupon: Coupon }>(`/coupons/${id}`, { method: 'PATCH', body }),
  remove: (id: string) => api<void>(`/coupons/${id}`, { method: 'DELETE' }),
}
