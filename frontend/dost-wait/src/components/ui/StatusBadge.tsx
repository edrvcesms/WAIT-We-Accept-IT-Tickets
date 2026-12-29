const statusTones: Record<string, string> = {
  success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  warning: 'border-yellow-200 bg-yellow-50 text-yellow-800',
  info: 'border-blue-200 bg-blue-50 text-blue-800',
  danger: 'border-red-200 bg-red-50 text-red-800',
  neutral: 'border-slate-200 bg-slate-100 text-slate-700',
}

const successStatuses = new Set(['accomplished', 'completed', 'complete', 'done', 'resolved', 'approved', 'available', 'active'])
const warningStatuses = new Set(['pending', 'waiting', 'on_hold', 'needs_review', 'awaiting_review'])
const infoStatuses = new Set(['in_progress', 'assigned', 'open', 'reviewing', 'changed'])
const dangerStatuses = new Set(['rejected', 'declined', 'cancelled', 'canceled', 'failed', 'blocked', 'error'])

function getStatusTone(status: string): string {
  const normalized = status.trim().toLowerCase().replace(/[\s-]+/g, '_')
  if (successStatuses.has(normalized)) return statusTones.success
  if (warningStatuses.has(normalized)) return statusTones.warning
  if (infoStatuses.has(normalized)) return statusTones.info
  if (dangerStatuses.has(normalized)) return statusTones.danger
  return statusTones.neutral
}

export default function StatusBadge({
  status,
  label,
  color,
}: {
  status?: string | null
  label?: string
  color?: string | null
}) {
  const value = status ?? 'unknown'
  const customColor = color && /^#[0-9a-f]{6}$/i.test(color) ? color : null

  return (
    <span
      style={customColor ? { color: customColor, borderColor: customColor, backgroundColor: `${customColor}1A` } : undefined}
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${customColor ? '' : getStatusTone(value)}`}
    >
      {label ?? status ?? 'Unknown'}
    </span>
  )
}
