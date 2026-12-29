import type { RequestDraft, RequestFilters, TrackedRequest } from '../types/request'
import { api, downloadFile } from './apiClient'

export function submitRequest(draft: RequestDraft, attachments: File[], token: string) {
  const form = new FormData()
  form.append('request_type_id', draft.request_type_id)
  form.append('request_subtype_id', draft.request_subtype_id)
  form.append('division_id', draft.division_id)
  form.append('section_id', draft.section_id)
  form.append('severity_id', draft.severity_id)
  form.append('description', draft.description)
  attachments.forEach((file) => form.append('attachments[]', file))

  return api<{ data: { id: number; job_order_number: string; submitted_at: string } }>('/requests', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: form,
  })
}

export function getTrackedRequests(token: string, filters: RequestFilters, page: number) {
  const params = new URLSearchParams({ per_page: '25', page: String(page) })
  Object.entries(filters).forEach(([key, value]) => {
    if (value?.trim()) params.set(key, value.trim())
  })

  return api<{ data: TrackedRequest[]; meta: { current_page: number; last_page: number; per_page: number; total: number } }>(`/requests?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
}

export function downloadRequestAttachment(requestId: number, attachmentId: number, filename: string, token: string) {
  return downloadFile(`/requests/${requestId}/attachments/${attachmentId}`, token, filename)
}

export function submitRequestFeedback(requestId: number, rating: number, comment: string, token: string) {
  return api(`/requests/${requestId}/feedback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ rating, comment }),
  })
}

export function followUpRequest(requestId: number, token: string) {
  return api(`/requests/${requestId}/followups`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({}),
  })
}
