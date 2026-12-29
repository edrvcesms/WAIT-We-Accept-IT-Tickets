import { api, downloadFile } from './apiClient'
import type { BackupManagement, BackupSchedule } from '../types/backup'

function authHeaders(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` }
}

export function getBackups(token: string, signal?: AbortSignal) {
  return api<BackupManagement>('/admin/backups', { headers: authHeaders(token), signal })
}

export function createBackup(token: string) {
  return api<{ data: { name: string } }>('/admin/backups', {
    method: 'POST',
    headers: authHeaders(token),
  })
}

export function updateBackupSchedule(token: string, schedule: BackupSchedule) {
  return api<{ data: { schedule: BackupSchedule } }>('/admin/backups/schedule', {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(schedule),
  })
}

export function deleteBackup(token: string, name: string) {
  return api<{ message: string }>(`/admin/backups/${encodeURIComponent(name)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  })
}

export function downloadBackup(token: string, name: string) {
  return downloadFile(`/admin/backups/${encodeURIComponent(name)}`, token, name)
}
