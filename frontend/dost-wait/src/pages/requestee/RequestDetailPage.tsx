import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import RequestSummaryCard from '../../components/request/RequestSummaryCard'
import LoadingSpinner from '../../components/ui/LoadingSpinner'
import Modal from '../../components/ui/Modal'
import useAuth from '../../hooks/useAuth'
import { api } from '../../services/apiClient'
import { downloadRequestAttachment, followUpRequest, submitRequestFeedback } from '../../services/requestService'
import type { TrackedRequestDetail } from '../../types/request'

const FOLLOWUP_WAIT_MS = 8 * 60 * 60 * 1000

function formatDateTime(value?: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString()
}

function formatDuration(startedAt?: string | null, endedAt?: string | null): string {
  if (!startedAt) return 'Not started'

  const start = new Date(startedAt).getTime()
  const end = endedAt ? new Date(endedAt).getTime() : Date.now()
  if (Number.isNaN(start) || Number.isNaN(end)) return '—'

  const totalMinutes = Math.max(0, Math.floor((end - start) / 60_000))
  const days = Math.floor(totalMinutes / 1440)
  const hours = Math.floor((totalMinutes % 1440) / 60)
  const minutes = totalMinutes % 60

  return [days ? `${days}d` : null, hours ? `${hours}h` : null, `${minutes}m`].filter(Boolean).join(' ')
}

function formatFileSize(bytes?: number): string {
  if (bytes === undefined) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function getRequestTitle(request: TrackedRequestDetail): string {
  return request.request_type?.name ?? 'Service request'
}

export default function RequestDetailPage() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const { session } = useAuth()
  const [request, setRequest] = useState<TrackedRequestDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [actionMessage, setActionMessage] = useState('')
  const [downloadingId, setDownloadingId] = useState<number | null>(null)
  const [followupSending, setFollowupSending] = useState(false)
  const [feedbackOpen, setFeedbackOpen] = useState(false)
  const [feedbackSaving, setFeedbackSaving] = useState(false)
  const [feedbackError, setFeedbackError] = useState('')
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const token = session?.token
    if (!token || !id) return

    let cancelled = false
    void api<{ data: TrackedRequestDetail }>(`/requests/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((response) => {
        if (!cancelled) {
          setRequest(response.data)
          setError('')
        }
      })
      .catch((reason: Error) => { if (!cancelled) setError(reason.message) })
      .finally(() => { if (!cancelled) setLoading(false) })

    return () => { cancelled = true }
  }, [id, session?.token])

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(interval)
  }, [])

  async function reloadRequest() {
    if (!session || !id) return
    const response = await api<{ data: TrackedRequestDetail }>(`/requests/${id}`, {
      headers: { Authorization: `Bearer ${session.token}` },
    })
    setRequest(response.data)
  }

  async function downloadAttachment(attachmentId: number, filename: string) {
    if (!session || !id) return
    setDownloadingId(attachmentId)
    setActionError('')
    try {
      await downloadRequestAttachment(Number(id), attachmentId, filename, session.token)
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'Unable to download attachment.'
      setActionError(message)
    } finally {
      setDownloadingId(null)
    }
  }

  async function sendFollowup() {
    if (!session || !id) return
    setFollowupSending(true)
    setActionError('')
    setActionMessage('')
    try {
      await followUpRequest(Number(id), session.token)
      setActionMessage('Your follow-up was sent to the assigned personnel.')
      try {
        await reloadRequest()
      } catch (reason) {
        const message = `Follow-up sent, but request details could not be refreshed: ${reason instanceof Error ? reason.message : 'Unknown error.'}`
        setActionError(message)
      }
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'Unable to send follow-up.'
      setActionError(message)
    } finally {
      setFollowupSending(false)
    }
  }

  function openFeedback() {
    setRating(request?.feedback?.rating ?? 0)
    setComment(request?.feedback?.comment ?? '')
    setFeedbackError('')
    setFeedbackOpen(true)
  }

  async function submitFeedback(event: FormEvent) {
    event.preventDefault()
    if (!session || !id || rating < 1 || rating > 5) return

    setFeedbackSaving(true)
    setFeedbackError('')
    try {
      await submitRequestFeedback(Number(id), rating, comment, session.token)
      setFeedbackOpen(false)
      try {
        await reloadRequest()
      } catch (reason) {
        const message = `Feedback saved, but request details could not be refreshed: ${reason instanceof Error ? reason.message : 'Unknown error.'}`
        setActionError(message)
      }
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'Unable to save feedback.'
      setFeedbackError(message)
    } finally {
      setFeedbackSaving(false)
    }
  }

  const search = searchParams.get('search')?.trim()
  const backToTrack = search ? `/requestee/track?search=${encodeURIComponent(search)}` : '/requestee/track'
  const isCurrentRequest = request?.id === Number(id)

  if (loading || (!isCurrentRequest && !error)) return <LoadingSpinner label="Loading request details…" centered />
  if (!isCurrentRequest && error) return <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
  if (!isCurrentRequest || !request) return <p className="text-sm text-slate-500">Request not found.</p>

  const assignedPersonnel = request.assignments?.[request.assignments.length - 1]?.personnel_profile?.user?.name
  const completedBy = request.resolution?.personnel_profile?.user?.name
  const currentAssignment = request.assignments?.find((assignment) => assignment.is_current)
  const lastFollowup = request.followups?.[request.followups.length - 1]
  const submittedTime = request.submitted_at ? new Date(request.submitted_at).getTime() : Number.NaN
  const lastFollowupTime = lastFollowup?.notified_at ? new Date(lastFollowup.notified_at).getTime() : Number.NaN
  const followupAllowedAt = Math.max(submittedTime + FOLLOWUP_WAIT_MS, lastFollowupTime + FOLLOWUP_WAIT_MS)
  const isOpen = request.status?.code !== 'accomplished'
  const canFollowUp = isOpen && Boolean(currentAssignment) && Number.isFinite(followupAllowedAt) && now >= followupAllowedAt
  const hasSubmittedForEightHours = Number.isFinite(submittedTime) && now - submittedTime >= FOLLOWUP_WAIT_MS
  const statusSteps = [
    { label: 'Request sent', timestamp: request.submitted_at, complete: true },
    { label: assignedPersonnel ? `Assigned to ${assignedPersonnel}` : 'Awaiting personnel assignment', timestamp: request.assigned_at, complete: Boolean(request.assigned_at) },
    { label: 'In progress', timestamp: request.started_at, complete: Boolean(request.started_at) },
    { label: 'Accomplished', timestamp: request.accomplished_at, complete: Boolean(request.accomplished_at) },
  ]

  return (
    <article>
      <Link to={backToTrack} className="text-sm font-semibold text-blue-700 hover:text-blue-900">← Back to request history</Link>
      <header className="mb-5 mt-5">
        <p className="text-xs font-bold uppercase tracking-wide text-blue-700">{request.job_order_number}</p>
        <h1 className="mt-1 break-words text-2xl font-bold text-slate-900">{getRequestTitle(request)}</h1>
        <p className="mt-2 text-sm text-slate-500">
          You sent this request {request.submitted_at ? `on ${formatDateTime(request.submitted_at)}` : ''}.
          {request.started_at ? ' Service has started.' : ' Work has not started yet.'}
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
                {index < statusSteps.length - 1 && <span className="absolute left-[5px] top-3 h-full w-px bg-slate-200" />}
                <span className={`relative mt-1 h-3 w-3 shrink-0 rounded-full border-2 ${step.complete ? 'border-emerald-600 bg-emerald-600' : 'border-slate-300 bg-white'}`} />
                <div>
                  <p className={`text-sm font-semibold ${step.complete ? 'text-slate-800' : 'text-slate-500'}`}>{step.label}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{formatDateTime(step.timestamp)}</p>
                </div>
              </li>
            ))}
          </ol>
          <dl className="mt-5 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3">
            <div><dt className="text-xs text-slate-500">Started at</dt><dd className="mt-1 text-xs font-medium text-slate-800">{formatDateTime(request.started_at)}</dd></div>
            <div><dt className="text-xs text-slate-500">Accomplished at</dt><dd className="mt-1 text-xs font-medium text-slate-800">{formatDateTime(request.accomplished_at)}</dd></div>
            <div><dt className="text-xs text-slate-500">{request.accomplished_at ? 'Service duration' : 'Elapsed service'}</dt><dd className="mt-1 text-xs font-semibold text-blue-800">{formatDuration(request.started_at, request.accomplished_at)}</dd></div>
          </dl>
        </section>

        <section className="h-fit rounded-lg border border-emerald-100 bg-emerald-50 p-5">
          <h2 className="text-base font-bold text-slate-900">Need to follow up?</h2>
          {!hasSubmittedForEightHours && <p className="mt-2 text-sm text-slate-600">Follow-up becomes available 8 hours after the request was submitted.</p>}
          {hasSubmittedForEightHours && !currentAssignment && isOpen && <p className="mt-2 text-sm text-slate-600">This request is waiting for personnel assignment, so there is no assignee to notify yet.</p>}
          {canFollowUp && (
            <>
              <p className="mt-2 text-sm text-slate-600">Send a notification to {assignedPersonnel ?? 'the assigned personnel'} that you are still waiting.</p>
              <button type="button" onClick={() => void sendFollowup()} disabled={followupSending} className="mt-4 rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60">
                {followupSending ? 'Sending…' : 'Follow up'}
              </button>
            </>
          )}
          {lastFollowup && <p className="mt-3 text-xs text-slate-600">Last follow-up sent {formatDateTime(lastFollowup.notified_at)}.</p>}
          {!isOpen && <p className="mt-2 text-sm text-slate-600">This request is accomplished. Follow-up is no longer available.</p>}
          {actionMessage && <p role="status" className="mt-3 text-sm font-medium text-emerald-800">{actionMessage}</p>}
          {actionError && <p role="alert" className="mt-3 text-sm text-red-700">{actionError}</p>}
        </section>
      </div>

      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-900">Actions taken and resolution</h2>
          {request.resolution && (
            <p className="text-xs text-slate-500">
              Completed by <span className="font-semibold text-slate-700">{completedBy ?? 'Personnel'}</span>
              {request.resolution.completed_at ? ` · ${formatDateTime(request.resolution.completed_at)}` : ''}
            </p>
          )}
        </div>
        <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">{request.resolution?.resolution_details ?? 'No actions have been recorded yet.'}</p>
        {request.resolution?.recommendation && (
          <div className="mt-4 border-t border-slate-100 pt-4">
            <h3 className="text-xs font-semibold text-slate-600">Recommendation</h3>
            <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-700">{request.resolution.recommendation}</p>
          </div>
        )}
      </section>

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

      {request.status?.code === 'accomplished' && (
        <section className="mt-6 rounded-lg border border-blue-100 bg-blue-50/50 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Rate this service</h2>
              {request.feedback ? (
                <p className="mt-1 text-sm text-slate-600">{'★'.repeat(request.feedback.rating ?? 0)}{'☆'.repeat(5 - (request.feedback.rating ?? 0))}{request.feedback.comment ? ` · ${request.feedback.comment}` : ''}</p>
              ) : <p className="mt-1 text-sm text-slate-600">Share feedback about the personnel who handled this request.</p>}
            </div>
            <button type="button" onClick={openFeedback} className="rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800">{request.feedback ? 'Update feedback' : 'Leave feedback'}</button>
          </div>
        </section>
      )}

      {feedbackOpen && (
        <Modal title="Rate the service">
          <form onSubmit={submitFeedback}>
            <p className="mt-2 text-sm text-slate-600">How would you rate the personnel who handled this request?</p>
            <div className="mt-4 flex justify-center gap-2" role="group" aria-label="Star rating">
              {[1, 2, 3, 4, 5].map((value) => (
                <button key={value} type="button" aria-label={`${value} star${value === 1 ? '' : 's'}`} aria-pressed={rating === value} onClick={() => setRating(value)} className={`text-3xl ${value <= rating ? 'text-amber-500' : 'text-slate-300'}`}>★</button>
              ))}
            </div>
            <label className="mt-4 block text-sm font-medium text-slate-700">
              Feedback
              <textarea value={comment} onChange={(event) => setComment(event.target.value)} rows={4} maxLength={2000} className="mt-2 w-full resize-y rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" placeholder="Add an optional comment" />
            </label>
            {feedbackError && <p role="alert" className="mt-3 text-sm text-red-700">{feedbackError}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setFeedbackOpen(false)} className="rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700">Cancel</button>
              <button type="submit" disabled={feedbackSaving || rating === 0} className="rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60">{feedbackSaving ? 'Saving…' : 'Submit rating'}</button>
            </div>
          </form>
        </Modal>
      )}
    </article>
  )
}
