import { useContext } from 'react'
import { ToastContext, type ShowToast } from '../context/toastContext'

export default function useToast(): ShowToast {
  const showToast = useContext(ToastContext)
  if (!showToast) throw new Error('useToast must be used within ToastProvider.')
  return showToast
}
