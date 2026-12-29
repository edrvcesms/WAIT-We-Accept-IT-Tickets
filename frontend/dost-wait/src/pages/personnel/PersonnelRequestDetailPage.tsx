import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import RequestSummaryCard from '../../components/request/RequestSummaryCard'
import LoadingSpinner from '../../components/ui/LoadingSpinner'
import useAuth from '../../hooks/useAuth'
import { api } from '../../services/apiClient'
import { downloadRequestAttachment } from '../../services/requestService'
import type { TrackedRequestDetail } from '../../types/request'

function formatDateTime(value?: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString()
}

function formatFileSize(bytes?: number): string {
  if (bytes === undefined) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export default function PersonnelRequestDetailPage() {
  const { id } = useParams()
  const { session } = useAuth()
  const [request, setRequest] = useState<TrackedRequestDetail | null>(null)
  const [loadedRequestKey, setLoadedRequestKey] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [resolution, setResolution] = useState('')
  const [recommendation, setRecommendation] = useState('')
  const [attachments, setAttachments] = useState<File[]>([])
  const [downloadingId, setDownloadingId] = useState<number | null>(null)

  useEffect(() => {
    const token = session?.token
    if (!token || !id) return

    let cancelled = false
    const requestKey = `${id}:${token}`
    void api<{ data: TrackedRequestDetail }>(`/requests/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((response) => {
        if (!cancelled) {
          setRequest(response.data)
          setError('')
          setLoadedRequestKey(requestKey)
        }
      })
      .catch((reason: Error) => {
        if (!cancelled) {
          setError(reason.message)
          setLoadedRequestKey(requestKey)
        }
      })

    return () => { cancelled = true }
  }, [id, session?.token])

  async function refreshRequest(token: string, requestId: string) {
    const response = await api<{ data: TrackedRequestDetail }>(`/requests/${requestId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    setRequest(response.data)
  }

  async function complete(event: FormEvent) {
    event.preventDefault()
    if (!session || !id) return

    setSaving(true)
    setActionError('')

    try {
      const form = new FormData()
      form.append('resolution_details', resolution)
      form.append('recommendation', recommendation)
      attachments.forEach((file) => form.append('attachments[]', file))

      await api(`/requests/${id}/complete`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.token}` },
        body: form,
      })

      setResolution('')
      setRecommendation('')
      setAttachments([])

      try {
        await refreshRequest(session.token, id)
      } catch (reason) {
        const message = reason instanceof Error ? reason.message : 'Unknown error.'
        setActionError(`Request completed, but its details could not be refreshed: ${message}`)
      }
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : 'Unable to complete request.')
    } finally {
      setSaving(false)
    }
  }

  async function downloadAttachment(attachmentId: number, filename: string) {
    if (!session || !id) return

    setDownloadingId(attachmentId)
    setActionError('')
    try {
      await downloadRequestAttachment(Number(id), attachmentId, filename, session.token)
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : 'Unable to download attachment.')
    } finally {
      setDownloadingId(null)
    }
  }

  if (loadedRequestKey !== `${id}:${session?.token ?? ''}`) return <LoadingSpinner label="Loading request…" centered />
  if (error) return <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
  if (!request) return <p className="text-sm text-slate-500">Request not found.</p>

  const canComplete = request.status?.code === 'in_progress'
  const assignedPersonnel = request.assignments?.[request.assignments.length - 1]?.personnel_profile?.user?.name
  const statusSteps = [
    { label: 'Request sent', timestamp: request.submitted_at, complete: true },
    { label: assignedPersonnel ? `Assigned to ${assignedPersonnel}` : 'Awaiting personnel assignment', timestamp: request.assigned_at, complete: Boolean(request.assigned_at) },
    { label: 'In progress', timestamp: request.started_at, complete: Boolean(request.started_at) },
    { label: 'Accomplished', timestamp: request.accomplished_at, complete: Boolean(request.accomplished_at) },
  ]

  return (
    <article className="mx-auto max-w-[1080px]">
      <Link to="/personnel" className="text-sm font-semibold text-blue-700 hover:text-blue-900">← Back to requests</Link>
      <header className="mb-5 mt-5">
        <p className="text-xs font-bold uppercase tracking-wide text-blue-700">{request.job_order_number}</p>
        <h1 className="mt-1 break-words text-2xl font-bold text-slate-900">
          {request.request_type?.name ?? 'Service request'}{request.subtype?.name ? ` · ${request.subtype.name}` : ''}
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Submitted {formatDateTime(request.submitted_at)}.
          {request.started_at ? ' Service is in progress.' : ' Work has not started yet.'}
        </p>
      </header>

      <RequestSummaryCard request={request} />

      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">Request description</h2>
        <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">{request.description || 'No description provided.'}</p>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(280px,.8fr)]">
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Progress</h2>
          <ol className="mt-4 space-y-0">
            {statusSteps.map((step, index) => (
              <li key={step.label} className="relative flex gap-3 pb-5 last:pb-0">
                {index < statusSteps.length - 1 && <span aria-hidden="true" className="absolute left-[5px] top-3 h-full w-px bg-slate-200" />}
                <span aria-hidden="true" className={`relative mt-1 h-3 w-3 shrink-0 rounded-full border-2 ${step.complete ? 'border-blue-700 bg-blue-700' : 'border-slate-300 bg-white'}`} />
                <div>
                  <p className={`text-sm font-semibold ${step.complete ? 'text-slate-800' : 'text-slate-500'}`}>{step.label}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{formatDateTime(step.timestamp)}</p>
                </div>
              </li>
            ))}
          </ol>
          <dl className="mt-5 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs text-slate-500">Started at</dt>
              <dd className="mt-1 text-xs font-medium text-slate-800">{formatDateTime(request.started_at)}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Accomplished at</dt>
              <dd className="mt-1 text-xs font-medium text-slate-800">{formatDateTime(request.accomplished_at)}</dd>
            </div>
          </dl>
        </section>

        {canComplete && (
          <form onSubmit={complete} className="h-fit rounded-lg border border-blue-100 bg-blue-50/50 p-5">
            <h2 className="text-base font-bold text-slate-900">Complete this request</h2>
            <p className="mt-2 text-sm text-slate-600">Record the work performed and attach supporting evidence before marking it accomplished.</p>
            <div className="mt-4 grid gap-4">
              <label className="block text-sm font-medium text-slate-700">
                Actions taken / resolution
                <textarea
                  name="resolution"
                  value={resolution}
                  onChange={(event) => setResolution(event.target.value)}
                  required
                  rows={5}
                  className="mt-1.5 w-full rounded-md border border-blue-200 bg-white px-3 py-2 text-sm leading-6 text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </label>
              <label className="block text-sm font-medium text-slate-700">
                Recommendation
                <textarea
                  name="recommendation"
                  value={recommendation}
                  onChange={(event) => setRecommendation(event.target.value)}
                  rows={3}
                  className="mt-1.5 w-full rounded-md border border-blue-200 bg-white px-3 py-2 text-sm leading-6 text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </label>
              <label className="block text-sm font-medium text-slate-700">
                Supporting evidence
                <input
                  name="attachments"
                  type="file"
                  multiple
                  accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
                  required
                  onChange={(event) => setAttachments(Array.from(event.target.files ?? []))}
                  className="mt-1.5 block w-full rounded-md border border-blue-200 bg-white px-3 py-2 text-sm text-slate-700"
                />
              </label>
              {attachments.length > 0 && (
                <ul className="text-xs text-slate-600">
                  {attachments.map((file) => <li key={`${file.name}-${file.lastModified}`}>{file.name}</li>)}
                </ul>
              )}
            </div>
            {actionError && <p role="alert" className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-700">{actionError}</p>}
            <div className="mt-5 flex justify-end border-t border-blue-100 pt-4">
              <button
                type="submit"
                disabled={saving || !attachments.length}
                className="rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? 'Completing…' : 'Mark as accomplished'}
              </button>
            </div>
          </form>
        )}
      </div>

      {actionError && !canComplete && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{actionError}</p>}

      {request.resolution && (
        <section className="mt-6 rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-900">Actions taken and resolution</h2>
            {request.resolution.completed_at && <p className="text-xs text-slate-500">Completed {formatDateTime(request.resolution.completed_at)}</p>}
          </div>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">{request.resolution.resolution_details}</p>
          {request.resolution.recommendation && (
            <div className="mt-4 border-t border-slate-100 pt-4">
              <h3 className="text-xs font-semibold text-slate-600">Recommendation</h3>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-700">{request.resolution.recommendation}</p>
            </div>
          )}
        </section>
      )}

      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-900">Attachments</h2>
          <span className="text-xs text-slate-500">{request.attachments?.length ?? 0} files</span>
        </div>
        {request.attachments?.length ? (
          <ul className="mt-3 divide-y divide-slate-100">
            {request.attachments.map((attachment) => (
              <li key={attachment.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="break-all text-sm font-medium text-slate-800">{attachment.original_name ?? `Attachment ${attachment.id}`}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {attachment.category ?? 'File'} · {formatFileSize(attachment.size)}
                    {attachment.created_at ? ` · ${formatDateTime(attachment.created_at)}` : ''}
                    {attachment.uploader?.name ? ` · Uploaded by ${attachment.uploader.name}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={downloadingId !== null}
                  onClick={() => void downloadAttachment(attachment.id, attachment.original_name ?? `attachment-${attachment.id}`)}
                  className="rounded-md border border-blue-200 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {downloadingId === attachment.id ? 'Downloading…' : 'Download'}
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="mt-3 text-sm text-slate-500">No attachments have been added to this request.</p>}
      </section>
    </article>
  )
}
