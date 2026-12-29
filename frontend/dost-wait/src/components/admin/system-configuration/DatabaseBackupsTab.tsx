import { useEffect, useState, type FormEvent } from 'react'
import ActionButton from '../../ui/ActionButton'
import LoadingSpinner from '../../ui/LoadingSpinner'
import useToast from '../../../hooks/useToast'
import useAuth from '../../../hooks/useAuth'
import {
  createBackup,
  deleteBackup,
  downloadBackup,
  getBackups,
  updateBackupSchedule,
} from '../../../services/backupService'
import type { BackupSchedule, DatabaseBackup } from '../../../types/backup'

const DEFAULT_SCHEDULE: BackupSchedule = { frequency: 'disabled', time: '02:00', day_of_week: 1 }
const INPUT_CLASS = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#083d66] focus:outline-none focus:ring-2 focus:ring-blue-100'

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function getErrorMessage(reason: unknown, fallback: string): string {
  return reason instanceof Error ? reason.message : fallback
}

export default function DatabaseBackupsTab() {
  const { session } = useAuth()
  const showToast = useToast()
  const [backups, setBackups] = useState<DatabaseBackup[]>([])
  const [schedule, setSchedule] = useState<BackupSchedule>(DEFAULT_SCHEDULE)
  const [driver, setDriver] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const token = session?.token
    if (!token) return
    const controller = new AbortController()

    void getBackups(token, controller.signal)
      .then((response) => {
        setBackups(response.data)
        setSchedule(response.schedule)
        setDriver(response.driver)
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(getErrorMessage(reason, 'Could not load backups.'))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [session?.token])

  async function refreshBackups(token: string) {
    const response = await getBackups(token)
    setBackups(response.data)
    setSchedule(response.schedule)
    setDriver(response.driver)
  }

  async function makeBackup() {
    if (!session) return
    setBusy(true)
    setError('')
    try {
      const { data } = await createBackup(session.token)
      showToast('success', `Backup created: ${data.name}`)
      try {
        await refreshBackups(session.token)
      } catch (reason) {
        const message = `Backup created, but the list could not be refreshed: ${getErrorMessage(reason, 'Unknown error.')}`
        setError(message)
        showToast('error', message)
      }
    } catch (reason) {
      const message = getErrorMessage(reason, 'Could not create the backup.')
      setError(message)
      showToast('error', message)
    } finally {
      setBusy(false)
    }
  }

  async function saveSchedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!session) return
    setBusy(true)
    setError('')
    try {
      const { data } = await updateBackupSchedule(session.token, schedule)
      setSchedule(data.schedule)
      showToast('success', 'Backup schedule saved. The Laravel scheduler must be running for scheduled backups.')
    } catch (reason) {
      const message = getErrorMessage(reason, 'Could not save the backup schedule.')
      setError(message)
      showToast('error', message)
    } finally {
      setBusy(false)
    }
  }

  async function removeBackup(backup: DatabaseBackup) {
    if (!session || !window.confirm(`Permanently delete ${backup.name}?`)) return
    setBusy(true)
    setError('')
    try {
      await deleteBackup(session.token, backup.name)
      showToast('success', 'Backup deleted.')
      try {
        await refreshBackups(session.token)
      } catch (reason) {
        const message = `Backup deleted, but the list could not be refreshed: ${getErrorMessage(reason, 'Unknown error.')}`
        setError(message)
        showToast('error', message)
      }
    } catch (reason) {
      const message = getErrorMessage(reason, 'Could not delete the backup.')
      setError(message)
      showToast('error', message)
    } finally {
      setBusy(false)
    }
  }

  async function saveDownload(backup: DatabaseBackup) {
    if (!session) return
    setError('')
    try {
      await downloadBackup(session.token, backup.name)
    } catch (reason) {
      const message = getErrorMessage(reason, 'Could not download the backup.')
      setError(message)
    }
  }

  return (
    <section className="space-y-5">
      <header>
        <h3 className="text-lg font-bold text-slate-900">Database backups</h3>
        <p className="mt-1 text-sm text-slate-600">Create and manage private backups of the MySQL database.</p>
      </header>
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      {driver !== 'mysql' && !loading && (
        <p className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">This installation uses the {driver || 'unknown'} database driver. Backup creation is supported for MySQL only.</p>
      )}
      <form onSubmit={(event) => void saveSchedule(event)} className="space-y-4 rounded-xl border border-blue-100 bg-white p-5 shadow-sm">
        <div>
          <h4 className="font-bold text-slate-900">Automated backup schedule</h4>
          <p className="mt-1 text-sm text-slate-600">Scheduled backups run through the Laravel task scheduler. Keep the scheduler process running to execute the selected schedule.</p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm font-medium text-slate-700">Frequency
            <select value={schedule.frequency} onChange={(event) => setSchedule({ ...schedule, frequency: event.target.value as BackupSchedule['frequency'] })} className={`mt-1 block ${INPUT_CLASS}`}>
              <option value="disabled">Disabled</option><option value="daily">Daily</option><option value="weekly">Weekly</option>
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">Time
            <input type="time" value={schedule.time} onChange={(event) => setSchedule({ ...schedule, time: event.target.value })} className={`mt-1 block ${INPUT_CLASS}`} />
          </label>
          {schedule.frequency === 'weekly' && (
            <label className="text-sm font-medium text-slate-700">Day
              <select value={schedule.day_of_week} onChange={(event) => setSchedule({ ...schedule, day_of_week: Number(event.target.value) })} className={`mt-1 block ${INPUT_CLASS}`}>
                {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((day, value) => <option key={day} value={value}>{day}</option>)}
              </select>
            </label>
          )}
          <ActionButton type="submit" icon="save" variant="primary" disabled={busy || loading || driver !== 'mysql'}>{busy ? 'Saving...' : 'Save schedule'}</ActionButton>
        </div>
      </form>

      <section className="overflow-hidden rounded-xl border border-blue-100 bg-white shadow-sm">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-blue-100 bg-blue-50 px-5 py-4">
          <div><h4 className="font-bold text-slate-900">Available backups</h4><p className="mt-1 text-xs text-slate-600">Stored in the private application storage directory.</p></div>
          <ActionButton icon="database" variant="primary" disabled={busy || loading || driver !== 'mysql'} onClick={() => void makeBackup()}>{busy ? 'Working...' : 'Create backup now'}</ActionButton>
        </header>
        {loading ? <LoadingSpinner centered label="Loading backups..." /> : backups.length ? (
          <div className="divide-y divide-slate-100">
            {backups.map((backup) => (
              <article key={backup.name} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div><p className="font-semibold text-slate-900">{backup.name}</p><p className="mt-1 text-xs text-slate-500">{formatSize(backup.size)} · {new Date(backup.created_at * 1000).toLocaleString()}</p></div>
                <div className="flex gap-3">
                  <ActionButton icon="download" disabled={busy} onClick={() => void saveDownload(backup)}>Download</ActionButton>
                  <ActionButton icon="delete" variant="danger" disabled={busy} onClick={() => void removeBackup(backup)}>Delete</ActionButton>
                </div>
              </article>
            ))}
          </div>
        ) : <p className="px-5 py-10 text-center text-sm text-slate-500">No backups have been created.</p>}
      </section>
    </section>
  )
}
