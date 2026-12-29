import { useEffect, useState } from 'react'
import ActionButton from '../../ui/ActionButton'
import LoadingSpinner from '../../ui/LoadingSpinner'
import useToast from '../../../hooks/useToast'
import useAuth from '../../../hooks/useAuth'
import { getWorkflowStatuses, updateWorkflowStatusColor } from '../../../services/systemConfigurationService'
import type { ConfigurableStatus } from '../../../types/systemConfiguration'

const STATUS_ORDER: ConfigurableStatus['code'][] = ['pending', 'in_progress', 'accomplished']
const STATUS_LABELS: Record<ConfigurableStatus['code'], string> = {
  pending: 'Pending',
  in_progress: 'In Progress',
  accomplished: 'Accomplished',
}
const inputClass = 'h-10 rounded-lg border border-slate-300 bg-white px-2 focus:border-[#083d66] focus:outline-none focus:ring-2 focus:ring-blue-100'
function getErrorMessage(reason: unknown): string {
  return reason instanceof Error ? reason.message : 'Ticket statuses could not be loaded.'
}

export default function TicketStatusTab() {
  const { session } = useAuth()
  const showToast = useToast()
  const [statuses, setStatuses] = useState<ConfigurableStatus[]>([])
  const [colors, setColors] = useState<Record<number, string>>({})
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState<number | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const token = session?.token
    if (!token) return
    const controller = new AbortController()

    void getWorkflowStatuses(token, controller.signal)
      .then(({ data }) => {
        setStatuses(data)
        setColors(Object.fromEntries(data.map((status) => [status.id, status.color])))
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(getErrorMessage(reason))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [session?.token])

  async function saveColor(status: ConfigurableStatus) {
    if (!session) return
    setSavingId(status.id)
    setError('')
    try {
      const { data } = await updateWorkflowStatusColor(session.token, status.id, {
        color: colors[status.id] ?? status.color,
      })
      setStatuses((current) => current.map((item) => item.id === status.id ? data : item))
      showToast('success', `${STATUS_LABELS[status.code]} color saved.`)
    } catch (reason) {
      const message = getErrorMessage(reason)
      setError(message)
      showToast('error', message)
    } finally {
      setSavingId(null)
    }
  }

  const orderedStatuses = [...statuses].sort((a, b) => STATUS_ORDER.indexOf(a.code) - STATUS_ORDER.indexOf(b.code))

  return (
    <section className="space-y-4">
      <div>
        <h3 className="text-lg font-bold text-slate-900">Ticket status</h3>
        <p className="mt-1 text-sm text-slate-600">WAIT uses a fixed workflow: Pending, In Progress, and Accomplished. Status names and workflow steps cannot be added, removed, or renamed.</p>
      </div>
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      <div className="overflow-hidden rounded-xl border border-blue-100 bg-white shadow-sm">
        {loading ? <LoadingSpinner centered label="Loading ticket statuses..." /> : (
          <div className="divide-y divide-slate-100">
            {orderedStatuses.map((status) => (
              <div key={status.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                <div className="flex items-center gap-3">
                  <span aria-hidden="true" className="size-4 rounded-full border border-slate-200" style={{ backgroundColor: colors[status.id] ?? status.color }} />
                  <div>
                    <p className="font-semibold text-slate-900">{STATUS_LABELS[status.code]}</p>
                    <p className="text-xs text-slate-500">{status.tickets_count} requests</p>
                  </div>
                </div>
                <form onSubmit={(event) => { event.preventDefault(); void saveColor(status) }} className="flex items-center gap-3">
                  <label className="text-sm text-slate-600">Display color
                    <input
                      aria-label={`${STATUS_LABELS[status.code]} display color`}
                      type="color"
                      value={colors[status.id] ?? status.color}
                      onChange={(event) => setColors((current) => ({ ...current, [status.id]: event.target.value }))}
                      className={`ml-2 ${inputClass}`}
                    />
                  </label>
                  <ActionButton type="submit" icon="save" variant="primary" disabled={savingId === status.id || (colors[status.id] ?? status.color) === status.color}>
                    {savingId === status.id ? 'Saving...' : 'Save color'}
                  </ActionButton>
                </form>
              </div>
            ))}
            {!orderedStatuses.length && <p className="p-8 text-center text-sm text-slate-500">The workflow statuses are not available. Run the WAIT workflow seeder to restore them.</p>}
          </div>
        )}
      </div>
    </section>
  )
}
