import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import LoadingSpinner from '../../components/ui/LoadingSpinner'
import StatusBadge from '../../components/ui/StatusBadge'
import useAuth from '../../hooks/useAuth'
import { getCatalog } from '../../services/catalogService'
import { getTrackedRequests } from '../../services/requestService'
import type { Catalog } from '../../types/catalog'
import type { RequestFilters, TrackedRequest } from '../../types/request'

const emptyFilters = (search = ''): RequestFilters => ({
  search,
  division_id: '',
  section_id: '',
  request_type_id: '',
  severity_id: '',
  period: '',
})

const severityTones: Record<string, string> = {
  low: 'border-green-200 bg-green-50 text-green-800',
  medium: 'border-yellow-200 bg-yellow-50 text-yellow-800',
  high: 'border-red-200 bg-red-50 text-red-800',
}

function formatDateTime(value?: string): string {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString()
}

export default function RequestTrackPage() {
  const { session } = useAuth()
  const [searchParams] = useSearchParams()
  const [catalog, setCatalog] = useState<Catalog | null>(null)
  const [requests, setRequests] = useState<TrackedRequest[]>([])
  const [filters, setFilters] = useState<RequestFilters>(() => emptyFilters(searchParams.get('search') ?? ''))
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [pageMeta, setPageMeta] = useState({ current_page: 1, last_page: 1, per_page: 25, total: 0 })

  useEffect(() => {
    let cancelled = false
    void getCatalog()
      .then((response) => { if (!cancelled) setCatalog(response.data) })
      .catch((reason: Error) => { if (!cancelled) setError(reason.message) })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    const token = session?.token
    if (!token) return

    let cancelled = false
    const timeout = window.setTimeout(() => {
      void getTrackedRequests(token, filters, page)
        .then((response) => {
          if (!cancelled) {
            setRequests(response.data)
            setPageMeta(response.meta)
            setError('')
          }
        })
        .catch((reason: Error) => { if (!cancelled) setError(reason.message) })
        .finally(() => { if (!cancelled) setLoading(false) })
    }, 250)

    return () => {
      cancelled = true
      window.clearTimeout(timeout)
    }
  }, [filters, page, session?.token])

  function updateFilter(key: keyof RequestFilters, value: string) {
    setFilters((current) => ({ ...current, [key]: value }))
    setPage(1)
    setLoading(true)
    setError('')
  }

  function clearFilters() {
    setFilters(emptyFilters())
    setPage(1)
    setLoading(true)
    setError('')
  }

  return (
    <section>
      <h1 className="text-center text-2xl font-bold text-slate-900">Request history</h1>
      <p className="mt-2 mb-7 text-center text-sm text-slate-500">Search, filter, and open your submitted requests.</p>
      <div className="mb-5 grid gap-3 sm:grid-cols-2">
        <label className="sm:col-span-2">
          <span className="sr-only">Search your requests</span>
          <input
            type="search"
            value={filters.search ?? ''}
            onChange={(event) => updateFilter('search', event.target.value)}
            maxLength={100}
            placeholder="Search job order, type, or description"
            className="h-11 w-full rounded-lg border border-slate-300 bg-white px-4 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
          />
        </label>
        {/* <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-slate-600">Division</span>
          <select value={filters.division_id} onChange={(event) => updateFilter('division_id', event.target.value)} className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800">
            <option value="">All divisions</option>
            {catalog?.divisions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-slate-600">Section</span>
          <select value={filters.section_id} onChange={(event) => updateFilter('section_id', event.target.value)} className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800">
            <option value="">All sections</option>
            {catalog?.sections.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label> */}
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-slate-600">Request type</span>
          <select value={filters.request_type_id} onChange={(event) => updateFilter('request_type_id', event.target.value)} className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800">
            <option value="">All request types</option>
            {catalog?.request_types.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-slate-600">Severity</span>
          <select value={filters.severity_id} onChange={(event) => updateFilter('severity_id', event.target.value)} className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800">
            <option value="">All severities</option>
            {catalog?.severities.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-slate-600">Submitted</span>
          <select value={filters.period} onChange={(event) => updateFilter('period', event.target.value)} className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800">
            <option value="">Any time</option>
            <option value="daily">Today</option>
            <option value="weekly">Last 7 days</option>
            <option value="monthly">This month</option>
          </select>
        </label>
        <div className="flex items-end justify-end">
          <button type="button" onClick={clearFilters} className="rounded-md border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50">Clear filters</button>
        </div>
      </div>
      {loading && <LoadingSpinner label="Loading requests…" centered />}
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {!loading && !error && requests.length === 0 && <p className="text-center text-sm text-slate-500">{Object.values(filters).some(Boolean) ? 'No matching requests found.' : 'No requests found.'}</p>}
      {!loading && !error && <div className="space-y-3">
        {requests.map((request) => (
          <article key={request.id} className="grid overflow-hidden rounded-lg border border-slate-200 bg-slate-100 shadow-sm sm:grid-cols-[210px_minmax(0,1fr)]">
            <div className="flex min-h-36 flex-col justify-between gap-6 bg-[#0b4168] px-5 py-4 text-white">
              <div>
                <p className="text-xs font-medium text-blue-100">Job order</p>
                <h2 className="mt-1 break-words text-xl font-bold leading-tight">{request.job_order_number || '—'}</h2>
              </div>
            </div>
            <dl className="grid grid-cols-1 gap-x-8 gap-y-4 p-5 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-slate-500">Status</dt>
                <dd className="mt-1">
                  <StatusBadge status={request.status?.code ?? request.status?.name} label={request.status?.name ?? 'Unknown'} color={request.status?.color} />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Date requested</dt>
                <dd className="mt-1 text-sm font-medium text-slate-900">{formatDateTime(request.submitted_at)}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Section or division</dt>
                <dd className="mt-1 text-sm font-medium text-slate-900">
                  {[request.division?.name, request.section?.name].filter(Boolean).join(' / ') || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Requested by</dt>
                <dd className="mt-1 text-sm font-medium text-slate-900">{request.requester?.name ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Type of request</dt>
                <dd className="mt-1 text-sm font-medium text-slate-900">
                  {[request.request_type?.name, request.subtype?.name].filter(Boolean).join(' · ') || 'Service request'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Severity</dt>
                <dd className="mt-1">
                  <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${severityTones[(request.severity?.code ?? request.severity?.name ?? '').toLowerCase()] ?? 'border-slate-200 bg-slate-50 text-slate-700'}`}>
                    {request.severity?.name ?? '—'}
                  </span>
                </dd>
              </div>
              <div className="flex items-end justify-start sm:justify-end">
                <Link
                  to={`/requestee/track/${request.id}?search=${encodeURIComponent(filters.search ?? '')}`}
                  className="rounded-md px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                >
                  View details
                </Link>
              </div>
            </dl>
          </article>
        ))}
        {requests.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <p className="text-xs text-slate-500">{pageMeta.total} request{pageMeta.total === 1 ? '' : 's'} · Page {pageMeta.current_page} of {pageMeta.last_page}</p>
            <div className="flex gap-2">
              <button type="button" disabled={page <= 1} onClick={() => { setPage((current) => current - 1); setLoading(true) }} className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-50">Previous</button>
              <button type="button" disabled={page >= pageMeta.last_page} onClick={() => { setPage((current) => current + 1); setLoading(true) }} className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-50">Next</button>
            </div>
          </div>
        )}
      </div>}
    </section>
  )
}
