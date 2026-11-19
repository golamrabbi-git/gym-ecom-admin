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
