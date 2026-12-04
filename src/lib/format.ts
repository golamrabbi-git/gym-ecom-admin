import { ApiError } from './api'
import type { FieldError } from './types'

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('')

export const roleLabel = (role: string) =>
  role
    .split('_')
    .map((w) => w[0]!.toUpperCase() + w.slice(1))
    .join(' ')

/** A readable message for any error thrown by the API client. */
export const errorMessage = (err: unknown) => {
  if (err instanceof ApiError) return err.details[0]?.message ?? err.message
  if (err instanceof TypeError) return 'Cannot reach the API. Is the server running?'
  return err instanceof Error ? err.message : 'Something went wrong'
}

/** Field-level errors from a 400 response, for react-hook-form's setError. */
export const fieldErrors = (err: unknown): FieldError[] => (err instanceof ApiError ? err.details : [])

const taka = new Intl.NumberFormat('en-BD', { maximumFractionDigits: 0 })
/** 21990 -> "৳21,990" */
export const formatTaka = (amount: number) => `৳${taka.format(amount)}`
