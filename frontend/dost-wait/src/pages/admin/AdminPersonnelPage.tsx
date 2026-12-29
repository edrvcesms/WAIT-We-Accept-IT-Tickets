import { useEffect, useState } from 'react'
import LoadingSpinner from '../../components/ui/LoadingSpinner'
import StatusBadge from '../../components/ui/StatusBadge'
import useAuth from '../../hooks/useAuth'
import { api } from '../../services/apiClient'

export default function AdminPersonnelPage() {
  const { session } = useAuth()
  const [personnel, setPersonnel] = useState<Array<Record<string, unknown>>>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!session) return
    let cancelled = false
    void api<{ data: Array<Record<string, unknown>> }>('/personnel', { headers: { Authorization: `Bearer ${session.token}` } })
      .then((response) => { if (!cancelled) setPersonnel(response.data) })
      .catch((reason: Error) => { if (!cancelled) setError(reason.message) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [session])

  return (
    <section>
      <h2 className="mb-5 text-2xl font-bold text-slate-900">Personnel</h2>
      {error && <p role="alert" className="mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr><th className="px-5 py-3">Name</th><th className="px-5 py-3">Availability</th></tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={2}><LoadingSpinner label="Loading personnel…" centered /></td></tr>
              ) : personnel.map((profile) => {
                const user = profile.user as { name?: string } | undefined
                const availability = profile.availability as { status?: string } | undefined
                const status = availability?.status ?? 'unavailable'
                return (
                  <tr key={String(profile.id)} className="border-t">
                    <td className="px-5 py-4">{user?.name ?? '—'}</td>
                    <td className="px-5 py-4"><StatusBadge status={status} label={availability?.status ?? 'Unavailable'} /></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {!loading && !personnel.length && !error && <p className="p-8 text-center text-sm text-slate-500">No personnel found.</p>}
      </div>
    </section>
  )
}
