import { api } from './api'
import type { AccessToken, AccountStatus, Admin, AdminRole, Paginated, User } from './types'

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
