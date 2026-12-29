import type { Catalog } from '../types/catalog'
import { api } from './apiClient'

export function getCatalog() {
  return api<{ data: Catalog }>('/catalog')
}
