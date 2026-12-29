export type RequestDraft = {
  division_id: string
  section_id: string
  request_type_id: string
  request_subtype_id: string
  severity_id: string
  description: string
}

export type RequestFilters = {
  search?: string
  division_id?: string
  section_id?: string
  request_type_id?: string
  severity_id?: string
  period?: string
}

type RequestStatusLabel = { code?: string; name?: string; color?: string }
type RequestPriorityLabel = { name?: string; color?: string }

export type TrackedRequest = {
  id: number
  job_order_number?: string
  description?: string
  submitted_at?: string
  requester?: { id?: number; name?: string; email?: string }
  division?: { name?: string } | null
  section?: { name?: string } | null
  status?: RequestStatusLabel
  request_type?: { name?: string }
  subtype?: { name?: string }
  severity?: { name?: string; code?: string }
}

export type TrackedRequestDetail = TrackedRequest & {
  requester_name?: string
  requester_email?: string
  requester?: { id?: number; name?: string; email?: string }
  assigned_at?: string | null
  started_at?: string | null
  accomplished_at?: string | null
  division?: { name?: string } | null
  section?: { name?: string } | null
  status?: RequestStatusLabel
  selected_priority?: RequestPriorityLabel
  effective_priority?: RequestPriorityLabel | null
  assignments?: Array<{
    assigned_at?: string
    is_current?: boolean
    personnel_profile?: { user?: { name?: string; email?: string } }
  }>
  resolution?: {
    resolution_details?: string
    recommendation?: string | null
    completed_at?: string
    personnel_profile?: { user?: { name?: string; email?: string } }
  } | null
  attachments?: Array<{
    id: number
    original_name?: string
    mime_type?: string
    size?: number
    category?: string
    created_at?: string
    uploader?: { id?: number; name?: string } | null
  }>
  feedback?: { rating?: number; comment?: string | null; submitted_at?: string } | null
  followups?: Array<{ id: number; message?: string; notified_at?: string }>
}
