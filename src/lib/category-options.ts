import type { CategoryNode } from './types'

export interface CategoryOption {
  id: string
  title: string
  depth: number
}

/** Category tree -> flat list in display order, with each entry's depth for indenting. */
export const categoryOptions = (nodes: CategoryNode[], depth = 0): CategoryOption[] =>
  nodes.flatMap((n) => [{ id: n.id, title: n.title, depth }, ...categoryOptions(n.children, depth + 1)])
