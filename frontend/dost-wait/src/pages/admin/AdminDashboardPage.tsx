import { useEffect, useState } from 'react'
import LoadingSpinner from '../../components/ui/LoadingSpinner'
import PriorityBadge from '../../components/ui/PriorityBadge'
import useAuth from '../../hooks/useAuth'
import { api } from '../../services/apiClient'

type Summary = { requests: { pending: number; in_progress: number; accomplished: number; total: number }; personnel: { active: number; available: number; assigned: number }; priority_reviews_pending: number; waiting_queue: number }
type QueueItem = { id: number; queue_position?: number; reason?: string; request?: { job_order_number?: string; selected_priority?: { name?: string; color?: string }; effective_priority?: { name?: string; color?: string } } }

export default function AdminDashboardPage() {
  const { session } = useAuth()
  const [summary, setSummary] = useState<Summary | null>(null)
  const [queue, setQueue] = useState<QueueItem[]>([])
  const [queueLoading, setQueueLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!session) return
    void api<{ data: Summary }>('/dashboard/summary', { headers: { Authorization: `Bearer ${session.token}` } })
      .then((response) => setSummary(response.data))
      .catch((reason: Error) => setError(reason.message))
    void api<{ data: QueueItem[] }>('/dashboard/queue', { headers: { Authorization: `Bearer ${session.token}` } })
      .then((response) => setQueue(response.data))
      .catch((reason: Error) => setError(reason.message))
      .finally(() => setQueueLoading(false))
  }, [session])

  const cards = summary ? [
    ['Total requests', summary.requests.total],
    ['Pending', summary.requests.pending],
    ['In progress', summary.requests.in_progress],
    ['Accomplished', summary.requests.accomplished],
    ['Available personnel', summary.personnel.available],
    ['Priority reviews', summary.priority_reviews_pending],
    ['Waiting queue', summary.waiting_queue],
  ] : []

  return (
    <section>
      <div className="mb-6"><p className="text-xs font-bold uppercase tracking-[.16em] text-blue-600">Administration</p><h2 className="mt-1 text-2xl font-bold text-slate-900">Operations dashboard</h2></div>
      {error && <p role="alert" className="mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(([label, value]) => <article key={String(label)} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">{label}</p><strong className="mt-2 block text-3xl text-slate-900 tabular-nums">{String(value)}</strong></article>)}
        {!summary && !error && <div className="sm:col-span-2 lg:col-span-3"><LoadingSpinner label="Loading dashboard…" centered /></div>}
      </div>
      <section className="mt-8">
        <h3 className="mb-3 text-lg font-bold text-slate-900">Request queue</h3>
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {queueLoading ? <LoadingSpinner label="Loading request queue…" centered /> : queue.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-4 last:border-b-0">
              <div><p className="text-xs font-semibold text-blue-700">{item.request?.job_order_number ?? '—'}</p><div className="mt-1 flex flex-wrap items-center gap-2"><p className="text-xs text-slate-500">{item.reason} · Priority:</p><PriorityBadge priority={item.request?.effective_priority?.name ?? item.request?.selected_priority?.name} color={item.request?.effective_priority?.color ?? item.request?.selected_priority?.color} /></div></div>
              <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">Queue {item.queue_position ?? '—'}</span>
            </div>
          ))}
          {!queueLoading && !queue.length && <p className="p-6 text-center text-sm text-slate-500">No requests waiting.</p>}
        </div>
      </section>
    </section>
  )
}
