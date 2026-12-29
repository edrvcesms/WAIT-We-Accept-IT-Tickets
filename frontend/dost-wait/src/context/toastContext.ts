import { createContext } from 'react'

export type ToastType = 'success' | 'error' | 'info'
export type Toast = { id: number; type: ToastType; message: string }
export type ShowToast = (type: ToastType, message: string) => void

export const ToastContext = createContext<ShowToast | null>(null)
