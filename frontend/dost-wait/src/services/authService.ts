import type { Session } from '../types/auth'
import { api } from './apiClient'

export function login(email: string, password: string) {
  return api<{ data: Session }>('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  }).then((response) => response.data)
}
