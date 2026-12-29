const priorityTones: Record<string, string> = {
  low: 'border-green-200 bg-green-50 text-green-800',
  medium: 'border-yellow-200 bg-yellow-50 text-yellow-800',
  high: 'border-red-200 bg-red-50 text-red-800',
  unknown: 'border-slate-200 bg-slate-100 text-slate-700',
}

export default function PriorityBadge({ priority, color }: { priority?: string | null; color?: string | null }) {
  const label = priority?.trim() || '—'
  const normalized = label.toLowerCase()
  const tone = normalized === 'low'
    ? priorityTones.low
    : normalized === 'medium'
      ? priorityTones.medium
      : normalized === 'high' || normalized === 'critical'
        ? priorityTones.high
        : priorityTones.unknown

  const customColor = color && /^#[0-9a-f]{6}$/i.test(color) ? color : null

  return (
    <span
      style={customColor ? { color: customColor, borderColor: customColor, backgroundColor: `${customColor}1A` } : undefined}
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${customColor ? '' : tone}`}
    >
      {label}
    </span>
  )
}
