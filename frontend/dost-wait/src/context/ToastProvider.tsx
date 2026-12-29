import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ToastContext, type ShowToast, type Toast, type ToastType } from './toastContext'

const toastDurations: Record<ToastType, number> = {
  success: 3500,
  error: 6000,
  info: 3500,
}

const toastColors: Record<ToastType, string> = {
  success: 'border-blue-600 text-blue-950',
  error: 'border-red-600 text-red-950',
  info: 'border-blue-600 text-blue-950',
}

const iconColors: Record<ToastType, string> = {
  success: 'stroke-blue-600',
  error: 'stroke-red-600',
  info: 'stroke-blue-600',
}

const toastAnimations = `
  .toast-mark circle,
  .toast-mark path {
    stroke-dasharray: 1;
  }

  @keyframes wait-toast-in {
    from { opacity: 0; transform: translateX(110%); }
  }

  @keyframes wait-toast-draw {
    from { stroke-dashoffset: 1; }
  }

  @keyframes wait-toast-pop {
    50% { transform: scale(1.18); }
  }

  @media (prefers-reduced-motion: no-preference) {
    .wait-toast { animation: wait-toast-in .35s cubic-bezier(.2,.9,.3,1.2); }
    .toast-mark { animation: wait-toast-pop .35s ease-out .65s; }
    .toast-mark circle { animation: wait-toast-draw .45s ease-out both; }
    .toast-mark path { animation: wait-toast-draw .3s ease-out .4s both; }
  }
`

function ToastItem({ toast, dismiss }: { toast: Toast; dismiss: (id: number) => void }) {
  useEffect(() => {
    const timeout = window.setTimeout(() => dismiss(toast.id), toastDurations[toast.type])
    return () => window.clearTimeout(timeout)
  }, [dismiss, toast.id, toast.type])

  return (
    <div
      role={toast.type === 'error' ? 'alert' : 'status'}
      className={`wait-toast pointer-events-auto flex max-w-sm items-center gap-3 rounded-xl border-l-4 bg-white p-4 text-slate-800 shadow-xl ${toastColors[toast.type]}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 36 36"
        fill="none"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`toast-mark size-9 shrink-0 ${iconColors[toast.type]}`}
      >
        <circle cx="18" cy="18" r="16" pathLength="1" />
        <path pathLength="1" d={toast.type === 'error' ? 'M12 12l12 12M24 12L12 24' : 'M10 18.5l5.5 5.5L26 13'} />
      </svg>
      <p className="flex-1 text-sm font-medium">{toast.message}</p>
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={() => dismiss(toast.id)}
        className="shrink-0 cursor-pointer rounded px-1 text-lg leading-5 text-slate-400 hover:text-slate-700"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-4">
          <path d="m6 6 12 12M18 6 6 18" />
        </svg>
      </button>
    </div>
  )
}

export default function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextId = useRef(0)

  const showToast = useCallback<ShowToast>((type, message) => {
    const trimmedMessage = message.trim()
    if (!trimmedMessage) return

    nextId.current += 1
    setToasts((current) => [...current, { id: nextId.current, type, message: trimmedMessage }].slice(-3))
  }, [])

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed right-4 top-4 z-[100] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-3">
        <style>{toastAnimations}</style>
        {toasts.map((toast) => <ToastItem key={toast.id} toast={toast} dismiss={dismiss} />)}
      </div>
    </ToastContext.Provider>
  )
}
