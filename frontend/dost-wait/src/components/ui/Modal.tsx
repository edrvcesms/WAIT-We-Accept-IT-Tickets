import type { ReactNode } from 'react'

export default function Modal({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 px-5" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
        <h2 id="modal-title" className="text-xl font-bold text-slate-900">{title}</h2>
        {children}
      </div>
    </div>
  )
}
