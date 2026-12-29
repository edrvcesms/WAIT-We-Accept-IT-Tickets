export default function LoadingSpinner({ label, centered = false }: { label: string; centered?: boolean }) {
  const spinner = (
    <span
      aria-hidden="true"
      className={centered
        ? 'h-9 w-9 animate-spin rounded-full border-[3px] border-blue-100 border-t-blue-700'
        : 'h-4 w-4 animate-spin rounded-full border-2 border-white/50 border-t-white'}
    />
  )

  if (centered) {
    return (
      <div role="status" className="flex min-h-56 w-full flex-col items-center justify-center gap-3 py-8 text-center text-sm text-slate-500">
        {spinner}
        <span>{label}</span>
      </div>
    )
  }

  return (
    <span role="status" className="inline-flex items-center justify-center gap-2">
      {spinner}
      {label}
    </span>
  )
}
