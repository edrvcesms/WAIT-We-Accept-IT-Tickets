import { api } from './apiClient'
import type { ManagedCatalogs } from '../types/configuration'

type DataResponse<T> = { data: T }
type DivisionPayload = { name?: string; is_active?: boolean }
type SectionPayload = DivisionPayload & { division_ids?: number[] }
type RequestTypePayload = DivisionPayload & { description?: string | null }
type RequestSubtypePayload = RequestTypePayload & { request_type_id?: number }
type ExpertisePayload = { request_type_id: number; request_subtype_id: number | null }

function send<T>(path: string, token: string, method = 'GET', payload?: object) {
  return api<T>(path, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(payload ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(payload ? { body: JSON.stringify(payload) } : {}),
  })
}

export function getManagedCatalogs(token: string) {
  return send<DataResponse<ManagedCatalogs>>('/configuration/catalogs', token)
}

export function createDivision(token: string, payload: Required<Pick<DivisionPayload, 'name'>>) {
  return send<DataResponse<unknown>>('/divisions', token, 'POST', payload)
}

export function updateDivision(token: string, id: number, payload: DivisionPayload) {
  return send<DataResponse<unknown>>(`/divisions/${id}`, token, 'PATCH', payload)
}

export function deactivateDivision(token: string, id: number) {
  return send<void>(`/divisions/${id}`, token, 'DELETE')
}

export function createSection(token: string, payload: Required<Pick<SectionPayload, 'name'>> & Pick<SectionPayload, 'division_ids'>) {
  return send<DataResponse<unknown>>('/sections', token, 'POST', payload)
}

export function updateSection(token: string, id: number, payload: SectionPayload) {
  return send<DataResponse<unknown>>(`/sections/${id}`, token, 'PATCH', payload)
}

export function deactivateSection(token: string, id: number) {
  return send<void>(`/sections/${id}`, token, 'DELETE')
}

export function createRequestType(token: string, payload: Required<Pick<RequestTypePayload, 'name' | 'description'>>) {
  return send<DataResponse<ManagedCatalogs['request_types'][number]>>('/request-types', token, 'POST', payload)
}

export function updateRequestType(token: string, id: number, payload: RequestTypePayload) {
  return send<DataResponse<ManagedCatalogs['request_types'][number]>>(`/request-types/${id}`, token, 'PATCH', payload)
}

export function deactivateRequestType(token: string, id: number) {
  return send<void>(`/request-types/${id}`, token, 'DELETE')
}

export function createRequestSubtype(token: string, payload: Required<Pick<RequestSubtypePayload, 'request_type_id' | 'name' | 'description'>>) {
  return send<DataResponse<ManagedCatalogs['request_types'][number]['subtypes'][number]>>('/request-subtypes', token, 'POST', payload)
}

export function updateRequestSubtype(token: string, id: number, payload: RequestSubtypePayload) {
  return send<DataResponse<ManagedCatalogs['request_types'][number]['subtypes'][number]>>(`/request-subtypes/${id}`, token, 'PATCH', payload)
}

export function deactivateRequestSubtype(token: string, id: number) {
  return send<void>(`/request-subtypes/${id}`, token, 'DELETE')
}

export function createPersonnelExpertise(token: string, personnelProfileId: number, payload: ExpertisePayload) {
  return send<DataResponse<unknown>>(`/personnel/${personnelProfileId}/expertise`, token, 'POST', payload)
}

export function deletePersonnelExpertise(token: string, personnelProfileId: number, expertiseId: number) {
  return send<void>(`/personnel/${personnelProfileId}/expertise/${expertiseId}`, token, 'DELETE')
}
