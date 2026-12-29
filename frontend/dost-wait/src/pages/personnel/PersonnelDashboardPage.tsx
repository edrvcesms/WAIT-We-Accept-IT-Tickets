import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import LoadingSpinner from '../../components/ui/LoadingSpinner'
import PriorityBadge from '../../components/ui/PriorityBadge'
import StatusBadge from '../../components/ui/StatusBadge'
import useAuth from '../../hooks/useAuth'
import { api } from '../../services/apiClient'

type RequestRecord = {
  id: number
  job_order_number?: string
  description?: string
  status?: { code?: string; name?: string; color?: string }
  request_type?: { name?: string }
  selected_priority?: { name?: string; color?: string }
  effective_priority?: { name?: string; color?: string }
  status_histories?: Array<{ occurred_at?: string; reason?: string; to_status?: { name?: string } }>
}

type QueueRecord = {
  id: number
  queue_position?: number
  reason?: string
  request?: { id?: number; job_order_number?: string; request_type?: { name?: string }; selected_priority?: { name?: string; color?: string }; effective_priority?: { name?: string; color?: string }; status?: { code?: string; name?: string; color?: string } }
}

export default function PersonnelDashboardPage() {
  const { session } = useAuth()
  const navigate = useNavigate()
  const [requests, setRequests] = useState<RequestRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [incomingQueue, setIncomingQueue] = useState<QueueRecord[]>([])
  const [queueLoading, setQueueLoading] = useState(true)
  const [availability, setAvailability] = useState<'available' | 'unavailable'>('available')
  const [availabilityLoading, setAvailabilityLoading] = useState<'available' | 'unavailable' | null>(null)
  const [startingQueueId, setStartingQueueId] = useState<number | null>(null)

  async function loadRequests() {
    if (!session) return
    setLoading(true)
    try {
      const response = await api<{ data: RequestRecord[] }>('/personnel/me/requests', { headers: { Authorization: `Bearer ${session.token}` } })
      setRequests(response.data)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load assigned requests.')
    } finally {
      setLoading(false)
    }
  }

  async function loadIncomingQueue() {
    if (!session) return
    setQueueLoading(true)
    try {
      const response = await api<{ data: QueueRecord[] }>('/personnel/me/queue', { headers: { Authorization: `Bearer ${session.token}` } })
      setIncomingQueue(response.data)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load incoming queue.')
    } finally {
      setQueueLoading(false)
    }
  }

  async function changeAvailability(status: 'available' | 'unavailable') {
    if (!session) return
    setAvailabilityLoading(status)
    setError('')
    try {
      await api('/personnel/me/availability', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
        body: JSON.stringify({ status }),
      })
      setAvailability(status)
      await Promise.all([loadRequests(), loadIncomingQueue()])
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'Unable to update availability.'
      setError(message)
    } finally {
      setAvailabilityLoading(null)
    }
  }

  async function startQueued(requestId: number) {
    if (!session) return
    setStartingQueueId(requestId)
    setError('')
    try {
      await api(`/requests/${requestId}/start-queued`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.token}` },
      })
      await Promise.all([loadRequests(), loadIncomingQueue()])
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'Unable to start request.'
      setError(message)
    } finally {
      setStartingQueueId(null)
    }
  }

  useEffect(() => {
    if (!session) return
    let cancelled = false
    void api<{ data: RequestRecord[] }>('/personnel/me/requests', { headers: { Authorization: `Bearer ${session.token}` } })
      .then((response) => { if (!cancelled) setRequests(response.data) })
      .catch((reason: Error) => { if (!cancelled) setError(reason.message) })
      .finally(() => { if (!cancelled) setLoading(false) })
    void api<{ data: QueueRecord[] }>('/personnel/me/queue', { headers: { Authorization: `Bearer ${session.token}` } })
      .then((response) => { if (!cancelled) setIncomingQueue(response.data) })
      .catch((reason: Error) => { if (!cancelled) setError(reason.message) })
      .finally(() => { if (!cancelled) setQueueLoading(false) })
    void api<{ data: { status?: 'available' | 'unavailable' } }>('/personnel/me', { headers: { Authorization: `Bearer ${session.token}` } })
      .then((response) => { if (!cancelled && response.data.status) setAvailability(response.data.status) })
      .catch(() => undefined)
    return () => { cancelled = true }
  }, [session])

  const hasInProgressRequest = requests.some((request) => request.status?.code === 'in_progress')

  return (
    <section>
      <div className="mb-6"><p className="text-xs font-bold uppercase tracking-[.16em] text-blue-600">Personnel workspace</p><h2 className="mt-1 text-2xl font-bold text-slate-900">Assigned requests</h2></div>
      {error && <p role="alert" className="mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <div className="mb-6 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-4">
        <div><p className="text-sm font-semibold text-slate-800">Availability</p><p className="text-xs text-slate-500">Setting available processes waiting requests.</p></div>
        <div className="flex gap-2">
          <button type="button" disabled={availabilityLoading !== null || availability === 'available'} onClick={() => void changeAvailability('available')} className="min-w-24 rounded-md bg-emerald-600 px-3 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
            {availabilityLoading === 'available' ? <span className="inline-flex items-center justify-center gap-2"><span className="h-3 w-3 animate-spin rounded-full border-2 border-white/50 border-t-white" />Saving…</span> : 'Available'}
          </button>
          <button type="button" disabled={availabilityLoading !== null || availability === 'unavailable'} onClick={() => void changeAvailability('unavailable')} className="min-w-24 rounded-md border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600 disabled:cursor-not-allowed disabled:opacity-50">
            {availabilityLoading === 'unavailable' ? <span className="inline-flex items-center justify-center gap-2"><span className="h-3 w-3 animate-spin rounded-full border-2 border-slate-400/50 border-t-slate-600" />Saving…</span> : 'Unavailable'}
          </button>
        </div>
      </div>
      {loading ? <LoadingSpinner label="Loading requests…" centered /> : (
        <div className="overflow-hidden border border-blue-100 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-blue-50 text-xs uppercase text-slate-500"><tr><th className="px-5 py-3">Job order</th><th className="px-5 py-3">Request type</th><th className="px-5 py-3">Priority</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Action</th></tr></thead>
              <tbody>{requests.filter((request) => request.status?.code !== 'accomplished').slice().sort((a, b) => {
                const rank = (request: RequestRecord) => request.status?.code === 'in_progress' ? 0 : request.status?.code === 'pending' ? 1 : 2
                return rank(a) - rank(b)
              }).map((request) => (
                <tr key={request.id} className="border-t border-slate-100">
                  <td className="px-5 py-4 font-semibold text-blue-700">{request.job_order_number}</td>
                  <td className="px-5 py-4 text-slate-700">{request.request_type?.name ?? '—'}</td>
                  <td className="px-5 py-4"><PriorityBadge priority={request.effective_priority?.name ?? request.selected_priority?.name} color={request.effective_priority?.color ?? request.selected_priority?.color} /></td>
                  <td className="px-5 py-4"><StatusBadge status={request.status?.code ?? request.status?.name} label={request.status?.name ?? 'Unknown'} color={request.status?.color} /></td>
                  <td className="px-5 py-4"><button type="button" onClick={() => navigate(`/personnel/requests/${request.id}`)} className="rounded-md border border-blue-200 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50">View</button></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          {!requests.length && <p className="p-8 text-center text-sm text-slate-500">No requests found.</p>}
        </div>
      )}
      <section className="mt-8">
        <h3 className="mb-3 text-lg font-bold text-slate-900">Incoming Requests</h3>
        <div className="overflow-hidden border border-blue-100 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-blue-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Job order</th>
                  <th className="px-5 py-3">Request Type</th>
                  <th className="px-5 py-3">Priority</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Action</th>
                </tr>
              </thead>
              <tbody>
                {queueLoading ? (
                  <tr><td colSpan={5}><LoadingSpinner label="Loading incoming requests…" centered /></td></tr>
                ) : incomingQueue.map((item) => (
                  <tr key={item.id} className="border-t border-slate-100">
                    <td className="px-5 py-4 font-semibold text-blue-700">{item.request?.job_order_number ?? '—'}</td>
                    <td className="px-5 py-4 text-slate-700">{item.request?.request_type?.name ?? '—'}</td>
                    <td className="px-5 py-4"><PriorityBadge priority={item.request?.effective_priority?.name ?? item.request?.selected_priority?.name} color={item.request?.effective_priority?.color ?? item.request?.selected_priority?.color} /></td>
                    <td className="px-5 py-4"><StatusBadge status={item.request?.status?.code ?? item.request?.status?.name ?? 'waiting'} label={item.request?.status?.name ?? 'Waiting'} color={item.request?.status?.color} /></td>
                    <td className="px-5 py-4">
                      {!hasInProgressRequest && incomingQueue
                        .slice()
                        .sort((left, right) => {
                          const leftPriority = left.request?.selected_priority?.name === 'High' || left.request?.selected_priority?.name === 'Critical' ? 1 : 0
                          const rightPriority = right.request?.selected_priority?.name === 'High' || right.request?.selected_priority?.name === 'Critical' ? 1 : 0
                          return rightPriority - leftPriority
                        })[0]?.id === item.id && (
                        <button type="button" disabled={startingQueueId !== null} onClick={() => item.request?.id && void startQueued(item.request.id)} className="min-w-20 rounded-md bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60">
                          {startingQueueId === item.request?.id ? 'Starting…' : 'Start'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!queueLoading && !incomingQueue.length && <p className="p-6 text-center text-sm text-slate-500">No matching requests waiting.</p>}
        </div>
      </section>

    </section>
  )
}
