import { useEffect, useState, type FormEvent } from 'react'
import Field from '../../forms/Field'
import ActionButton from '../../ui/ActionButton'
import LoadingSpinner from '../../ui/LoadingSpinner'
import useToast from '../../../hooks/useToast'
import useAuth from '../../../hooks/useAuth'
import { getSystemSettings, saveSystemSettings } from '../../../services/systemConfigurationService'
import type {
  SystemSettingValue,
  SystemSettingValues,
  SystemSettingsGroup,
  SystemSettingsResponse,
} from '../../../types/systemConfiguration'

const INPUT_CLASS = 'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#083d66] focus:outline-none focus:ring-2 focus:ring-blue-100'
const NOTIFICATION_SWITCHES = [
  ['email_enabled', 'Email notifications'],
  ['email_created', 'Email: request submitted'],
  ['email_assigned', 'Email: request assigned'],
  ['email_status', 'Email: status changed'],
  ['email_escalated', 'Email: priority review required'],
  ['email_resolved', 'Email: request completed'],
  ['app_enabled', 'In-app notifications'],
  ['app_assigned', 'In-app: request assigned'],
  ['app_status', 'In-app: status changed'],
  ['app_escalated', 'In-app: priority review required'],
] as const

const GENERAL_FIELDS: Array<{ key: string; label: string; type: 'text' | 'number' | 'time'; min?: number; max?: number }> = [
  { key: 'app_name', label: 'Application name', type: 'text' },
  { key: 'app_description', label: 'Application description', type: 'text' },
  { key: 'max_attachment_mb', label: 'Maximum attachment size (MB)', type: 'number', min: 1, max: 50 },
  { key: 'max_files_per_request', label: 'Maximum attachments per request', type: 'number', min: 1, max: 10 },
  { key: 'allowed_file_types', label: 'Allowed file types (comma separated)', type: 'text' },
  { key: 'response_hours', label: 'Default response time (hours)', type: 'number', min: 1, max: 720 },
  { key: 'closed_from', label: 'Stop accepting requests from', type: 'time' },
  { key: 'closed_to', label: 'Accept requests again at', type: 'time' },
]

function getErrorMessage(reason: unknown): string {
  return reason instanceof Error ? reason.message : 'System settings could not be saved.'
}

function updateDraft(
  current: SystemSettingValues,
  key: string,
  value: SystemSettingValue,
): SystemSettingValues {
  return { ...current, [key]: value }
}

export default function SystemSettingsTab({ group }: { group: SystemSettingsGroup }) {
  const { session } = useAuth()
  const showToast = useToast()
  const [settings, setSettings] = useState<SystemSettingsResponse | null>(null)
  const [draft, setDraft] = useState<SystemSettingValues | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const token = session?.token
    if (!token) return
    const controller = new AbortController()

    void getSystemSettings(token, group, controller.signal)
      .then((response) => {
        setSettings(response)
        setDraft(null)
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(getErrorMessage(reason))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [group, session?.token])

  const values = settings ? { ...settings.data, ...draft } : null
  const isDirty = values !== null && JSON.stringify(values) !== JSON.stringify(settings?.data)

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!session || !values || !settings) return
    setSaving(true)
    setError('')
    try {
      const response = await saveSystemSettings(session.token, group, values)
      setSettings(response)
      setDraft(null)
      showToast('success', 'Settings saved.')
    } catch (reason) {
      const message = getErrorMessage(reason)
      setError(message)
      showToast('error', message)
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingSpinner centered label={`Loading ${group} settings...`} />
  if (!settings || !values) return <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error || 'System settings are unavailable.'}</p>

  return (
    <section className="space-y-4">
      <header>
        <h3 className="text-lg font-bold text-slate-900">{group === 'general' ? 'General settings' : 'Notification settings'}</h3>
        {group === 'general' && <p className="mt-1 text-sm text-slate-600">Set application details, request defaults, attachment limits, and operating hours.</p>}
      </header>
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      <form onSubmit={(event) => void save(event)} className="mx-auto w-full max-w-3xl space-y-4 rounded-xl border border-blue-100 bg-white p-5 text-sm shadow-sm">
        {group === 'notifications' ? (
          <>
            <p className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-xs text-slate-600">In-app assignment, status, and priority-review notifications use these settings. Email choices are saved here, but WAIT does not currently dispatch email notifications.</p>
            {NOTIFICATION_SWITCHES.map(([key, label]) => (
              <label key={key} className="flex cursor-pointer items-center justify-between gap-4 border-b border-slate-100 py-2 text-sm font-medium text-slate-700 last:border-0">
                {label}
                <input
                  type="checkbox"
                  role="switch"
                  checked={Boolean(values[key])}
                  onChange={(event) => setDraft(updateDraft(values, key, event.target.checked))}
                  className="relative h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full bg-slate-300 transition after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:transition checked:bg-[#083d66] checked:after:translate-x-5"
                />
              </label>
            ))}
          </>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              {GENERAL_FIELDS.map(({ key, label, type, min, max }) => (
                <Field key={key} label={label}>
                  <input
                    type={type}
                    min={min}
                    max={max}
                    value={String(values[key] ?? '')}
                    onChange={(event) => setDraft(updateDraft(
                      values,
                      key,
                      type === 'time'
                        ? event.target.value || null
                        : type === 'number'
                          ? Number(event.target.value)
                          : event.target.value,
                    ))}
                    className={INPUT_CLASS}
                  />
                </Field>
              ))}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Default request type">
                <select
                  className={INPUT_CLASS}
                  value={String(values.default_category_id ?? '')}
                  onChange={(event) => setDraft(updateDraft(values, 'default_category_id', event.target.value ? Number(event.target.value) : null))}
                >
                  <option value="">None</option>
                  {settings.options?.categories.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
                </select>
              </Field>
              <Field label="Initial request status">
                <select disabled className={`${INPUT_CLASS} disabled:bg-slate-100`} value={String(values.default_status_id ?? '')}>
                  {settings.options?.statuses.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
                </select>
              </Field>
            </div>
            <p className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-xs text-slate-600">New requests always begin in Pending. Closed hours block submissions, and response time is saved as each request’s response deadline.</p>
          </>
        )}
        <div className="flex justify-end gap-3 pt-2">
          <ActionButton icon="cancel" disabled={!isDirty || saving} onClick={() => setDraft(null)}>Cancel changes</ActionButton>
          <ActionButton type="submit" icon="save" variant="primary" disabled={!isDirty || saving}>{saving ? 'Saving...' : 'Save changes'}</ActionButton>
        </div>
      </form>
    </section>
  )
}
