import PriorityBadge from '../ui/PriorityBadge'
import StatusBadge from '../ui/StatusBadge'
import type { TrackedRequestDetail } from '../../types/request'

function formatDateTime(value?: string): string {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString()
}

export default function RequestSummaryCard({ request }: { request: TrackedRequestDetail }) {
  const requestedBy = request.requester_name ?? request.requester?.name ?? '—'
  const assignedPersonnel = request.assignments?.[request.assignments.length - 1]?.personnel_profile?.user?.name
  const priority = request.effective_priority?.name ?? request.selected_priority?.name ?? '—'

  return (
    <section className="grid overflow-hidden rounded-lg border border-blue-100 bg-blue-50 md:grid-cols-[210px_1fr]">
      <div className="flex flex-col justify-between bg-blue-700 p-5 text-white">
        <div>
          <p className="text-xs font-semibold text-blue-100">Job order</p>
          <p className="mt-1 break-all text-2xl font-bold leading-tight">{request.job_order_number}</p>
        </div>
        <div className="mt-5">
          <p className="text-xs text-blue-100">Severity</p>
          <p className="mt-1 inline-flex items-center gap-2 text-sm font-semibold">
            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-blue-200" />
            {request.severity?.name ?? '—'}
          </p>
        </div>
      </div>
      <dl className="grid gap-x-6 gap-y-3 p-5 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-slate-500">Status</dt>
          <dd className="mt-1">
            <StatusBadge status={request.status?.code ?? request.status?.name} label={request.status?.name ?? 'Unknown'} color={request.status?.color} />
          </dd>
        </div>
        <div>
          <dt className="text-slate-500">Date requested</dt>
          <dd className="mt-0.5 font-medium text-slate-800">{formatDateTime(request.submitted_at)}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Section or division</dt>
          <dd className="mt-0.5 font-medium text-slate-800">{[request.division?.name, request.section?.name].filter(Boolean).join(' / ') || '—'}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Requested by</dt>
          <dd className="mt-0.5 font-medium text-slate-800">{requestedBy}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Type of request</dt>
          <dd className="mt-0.5 font-medium text-slate-800">{request.request_type?.name ?? '—'}{request.subtype?.name ? ` · ${request.subtype.name}` : ''}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Assigned to</dt>
          <dd className="mt-0.5 font-medium text-slate-800">{assignedPersonnel ?? 'Not assigned yet'}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Priority</dt>
          <dd className="mt-1">
            <PriorityBadge priority={priority} color={request.effective_priority?.color ?? request.selected_priority?.color} />
          </dd>
        </div>
        <div>
          <dt className="text-slate-500">Attachments</dt>
          <dd className="mt-0.5 break-words font-medium text-slate-800">
            {request.attachments?.length ? request.attachments.map((attachment) => attachment.original_name).join(', ') : 'None'}
          </dd>
        </div>
      </dl>
    </section>
  )
}
