import { useEffect, useState } from 'react'
import LoadingSpinner from '../../components/ui/LoadingSpinner'
import StatusBadge from '../../components/ui/StatusBadge'
import useAuth from '../../hooks/useAuth'
import { api } from '../../services/apiClient'

export default function AdminRequestsPage() {
  const { session } = useAuth()
  const [requests, setRequests] = useState<Array<Record<string, unknown>>>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!session) return
    let cancelled = false
    void api<{ data: Array<Record<string, unknown>> }>('/requests', { headers: { Authorization: `Bearer ${session.token}` } })
      .then((response) => { if (!cancelled) setRequests(response.data) })
      .catch((reason: Error) => { if (!cancelled) setError(reason.message) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [session])

  return (
    <section>
      <h2 className="mb-5 text-2xl font-bold text-slate-900">Service requests</h2>
      {error && <p role="alert" className="mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <div className="overflow-hidden border border-blue-100 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-blue-50 text-xs uppercase text-slate-500">
              <tr><th className="px-5 py-3">Job order</th><th className="px-5 py-3">Request type</th><th className="px-5 py-3">Status</th></tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={3}><LoadingSpinner label="Loading requests…" centered /></td></tr>
              ) : requests.map((request) => {
                const status = request.status as { code?: string; name?: string; color?: string } | undefined
                return (
                  <tr key={String(request.id)} className="border-t">
                    <td className="px-5 py-4 font-semibold text-blue-700">{String(request.job_order_number ?? '')}</td>
                    <td className="px-5 py-4">{String((request.request_type as { name?: string } | undefined)?.name ?? '—')}</td>
                    <td className="px-5 py-4"><StatusBadge status={status?.code ?? status?.name} label={status?.name ?? 'Unknown'} color={status?.color} /></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {!loading && !requests.length && !error && <p className="p-8 text-center text-sm text-slate-500">No requests found.</p>}
      </div>
    </section>
  )
}
