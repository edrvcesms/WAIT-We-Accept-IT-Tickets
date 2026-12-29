import { api } from './apiClient'
import type {
  ConfigurableStatus,
  ConfigurationRecordResponse,
  StatusColorPayload,
  SystemSettingValues,
  SystemSettingsGroup,
  SystemSettingsResponse,
} from '../types/systemConfiguration'

function authHeaders(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` }
}

export function getSystemSettings(
  token: string,
  group: SystemSettingsGroup,
  signal?: AbortSignal,
) {
  return api<SystemSettingsResponse>(`/admin/configuration/${group}`, {
    headers: authHeaders(token),
    signal,
  })
}

export function saveSystemSettings(
  token: string,
  group: SystemSettingsGroup,
  values: SystemSettingValues,
) {
  return api<SystemSettingsResponse>(`/admin/configuration/${group}`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(values),
  })
}

export function getWorkflowStatuses(token: string, signal?: AbortSignal) {
  return api<ConfigurationRecordResponse>('/admin/configuration-records/statuses?per_page=100', {
    headers: authHeaders(token),
    signal,
  })
}

export function updateWorkflowStatusColor(token: string, id: number, payload: StatusColorPayload) {
  return api<{ data: ConfigurableStatus }>(`/admin/configuration-records/statuses/${id}`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  })
}
