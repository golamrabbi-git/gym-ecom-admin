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
