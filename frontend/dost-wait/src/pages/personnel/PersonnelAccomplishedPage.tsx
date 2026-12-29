import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PriorityBadge from '../../components/ui/PriorityBadge'
import StatusBadge from '../../components/ui/StatusBadge'
import useAuth from '../../hooks/useAuth'
import { api } from '../../services/apiClient'

type RequestRecord = {
  id: number
  job_order_number?: string
  request_type?: { name?: string }
  selected_priority?: { name?: string; color?: string }
  effective_priority?: { name?: string; color?: string }
  status?: { code?: string; name?: string; color?: string }
}

export default function PersonnelAccomplishedPage() {
  const { session } = useAuth()
  const navigate = useNavigate()
  const [requests, setRequests] = useState<RequestRecord[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    if (!session) return
    let cancelled = false
    void api<{ data: RequestRecord[] }>('/personnel/me/requests', { headers: { Authorization: `Bearer ${session.token}` } })
      .then((response) => {
        if (!cancelled) setRequests(response.data.filter((request) => request.status?.code === 'accomplished'))
      })
      .catch((reason: Error) => { if (!cancelled) setError(reason.message) })
    return () => { cancelled = true }
  }, [session])

  return (
    <section>
      <div className="mb-6"><p className="text-xs font-bold uppercase tracking-[.16em] text-blue-600">Personnel workspace</p><h1 className="mt-1 text-2xl font-bold text-slate-900">Accomplished requests</h1></div>
      {error && <p role="alert" className="mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <div className="overflow-hidden border border-blue-100 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-blue-50 text-xs uppercase text-slate-500"><tr><th className="px-5 py-3">Job order</th><th className="px-5 py-3">Request type</th><th className="px-5 py-3">Priority</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Action</th></tr></thead>
            <tbody>{requests.map((request) => (
              <tr key={request.id} className="border-t border-slate-100">
                <td className="px-5 py-4 font-semibold text-blue-700">{request.job_order_number}</td>
                <td className="px-5 py-4 text-slate-700">{request.request_type?.name ?? '—'}</td>
                <td className="px-5 py-4"><PriorityBadge priority={request.effective_priority?.name ?? request.selected_priority?.name} color={request.effective_priority?.color ?? request.selected_priority?.color} /></td>
                <td className="px-5 py-4"><StatusBadge status={request.status?.code ?? request.status?.name ?? 'accomplished'} label={request.status?.name ?? 'Accomplished'} color={request.status?.color} /></td>
                <td className="px-5 py-4"><button type="button" onClick={() => navigate(`/personnel/requests/${request.id}`)} className="rounded-md border border-blue-200 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50">View</button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        {!requests.length && !error && <p className="p-8 text-center text-sm text-slate-500">No accomplished requests.</p>}
      </div>
    </section>
  )
}
