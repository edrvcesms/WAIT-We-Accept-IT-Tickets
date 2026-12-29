import { useEffect, useState, type FormEvent } from 'react'
import Field from '../../forms/Field'
import ActionButton from '../../ui/ActionButton'
import LoadingSpinner from '../../ui/LoadingSpinner'
import useToast from '../../../hooks/useToast'
import useAuth from '../../../hooks/useAuth'
import {
  createRequestSubtype,
  createRequestType,
  deactivateRequestSubtype,
  deactivateRequestType,
  getManagedCatalogs,
  updateRequestSubtype,
  updateRequestType,
} from '../../../services/configurationService'
import type { ManagedCatalogs, ManagedRequestSubtype, ManagedRequestType } from '../../../types/configuration'

type TypeDialog = {
  kind: 'type'
  id?: number
  name: string
  description: string
  is_active: boolean
}

type SubtypeDialog = {
  kind: 'subtype'
  id?: number
  request_type_id: string
  name: string
  description: string
  is_active: boolean
}

type CategoryDialog = TypeDialog | SubtypeDialog

const inputClass = 'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#083d66] focus:outline-none focus:ring-2 focus:ring-blue-100'

function getErrorMessage(reason: unknown): string {
  return reason instanceof Error ? reason.message : 'The request category could not be updated.'
}

function typeDialog(type?: ManagedRequestType): TypeDialog {
  return {
    kind: 'type',
    id: type?.id,
    name: type?.name ?? '',
    description: type?.description ?? '',
    is_active: type?.is_active ?? true,
  }
}

function subtypeDialog(subtype?: ManagedRequestSubtype, requestTypeId = ''): SubtypeDialog {
  return {
    kind: 'subtype',
    id: subtype?.id,
    request_type_id: String(subtype?.request_type_id ?? requestTypeId),
    name: subtype?.name ?? '',
    description: subtype?.description ?? '',
    is_active: subtype?.is_active ?? true,
  }
}

export default function RequestCategoriesTab() {
  const { session } = useAuth()
  const showToast = useToast()
  const [catalogs, setCatalogs] = useState<ManagedCatalogs | null>(null)
  const [dialog, setDialog] = useState<CategoryDialog | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function loadCatalogs(token: string) {
    const response = await getManagedCatalogs(token)
    setCatalogs(response.data)
  }

  useEffect(() => {
    const token = session?.token
    if (!token) return
    let cancelled = false

    void getManagedCatalogs(token)
      .then(({ data }) => { if (!cancelled) setCatalogs(data) })
      .catch((reason: unknown) => { if (!cancelled) setError(getErrorMessage(reason)) })
      .finally(() => { if (!cancelled) setLoading(false) })

    return () => { cancelled = true }
  }, [session?.token])

  async function saveCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!dialog || !session) return
    setSaving(true)
    setError('')

    try {
      try {
        if (dialog.kind === 'type') {
          const payload = {
            name: dialog.name.trim(),
            description: dialog.description.trim() || null,
            is_active: dialog.is_active,
          }
          if (dialog.id) await updateRequestType(session.token, dialog.id, payload)
          else await createRequestType(session.token, payload)
        } else {
          const payload = {
            request_type_id: Number(dialog.request_type_id),
            name: dialog.name.trim(),
            description: dialog.description.trim() || null,
            is_active: dialog.is_active,
          }
          if (dialog.id) await updateRequestSubtype(session.token, dialog.id, payload)
          else await createRequestSubtype(session.token, payload)
        }
      } catch (reason) {
        const message = getErrorMessage(reason)
        setError(message)
        showToast('error', message)
        return
      }

      setDialog(null)
      showToast('success', dialog.id ? 'Request category updated.' : 'Request category added.')
      try {
        await loadCatalogs(session.token)
      } catch (reason) {
        const message = `Request category saved, but the list could not be refreshed: ${getErrorMessage(reason)}`
        setError(message)
        showToast('error', message)
      }
    } finally {
      setSaving(false)
    }
  }

  async function toggleActive(type: ManagedRequestType | ManagedRequestSubtype, kind: 'type' | 'subtype') {
    if (!session) return
    const label = kind === 'type' ? 'request type' : 'sub-type request'
    const nextActive = !type.is_active
    if (!nextActive && !window.confirm(`Deactivate "${type.name}"? Existing requests will remain unchanged.`)) return

    setSaving(true)
    setError('')
    try {
      try {
        if (kind === 'type') {
          if (nextActive) await updateRequestType(session.token, type.id, { is_active: true })
          else await deactivateRequestType(session.token, type.id)
        } else {
          if (nextActive) await updateRequestSubtype(session.token, type.id, { is_active: true })
          else await deactivateRequestSubtype(session.token, type.id)
        }
      } catch (reason) {
        const message = getErrorMessage(reason)
        setError(message)
        showToast('error', message)
        return
      }

      showToast('success', `${label} ${nextActive ? 'activated' : 'deactivated'}.`)
      try {
        await loadCatalogs(session.token)
      } catch (reason) {
        const message = `${label} updated, but the list could not be refreshed: ${getErrorMessage(reason)}`
        setError(message)
        showToast('error', message)
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-900">Ticket categories</h3>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">Create request types and their sub-type requests. Each sub-type belongs to one request type.</p>
        </div>
        <ActionButton type="button" icon="plus" variant="primary" onClick={() => setDialog(typeDialog())}>Add request type</ActionButton>
      </div>
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      {loading ? <LoadingSpinner centered label="Loading request categories..." /> : (
        <div className="space-y-3">
          {(catalogs?.request_types ?? []).map((requestType) => (
            <article key={requestType.id} className="rounded-xl border border-blue-100 bg-white shadow-sm">
              <header className="flex flex-wrap items-start justify-between gap-3 border-b border-blue-100 p-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-bold text-slate-900">{requestType.name}</h4>
                    {!requestType.is_active && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">Inactive</span>}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{requestType.description || 'No description'} · {requestType.code}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <ActionButton icon="plus" onClick={() => setDialog(subtypeDialog(undefined, String(requestType.id)))}>Add sub-type</ActionButton>
                  <ActionButton icon="edit" onClick={() => setDialog(typeDialog(requestType))}>Edit</ActionButton>
                  <ActionButton icon={requestType.is_active ? 'deactivate' : 'activate'} disabled={saving} onClick={() => void toggleActive(requestType, 'type')}>
                    {requestType.is_active ? 'Deactivate' : 'Activate'}
                  </ActionButton>
                </div>
              </header>
              <div className="divide-y divide-slate-100">
                {requestType.subtypes.map((subtype) => (
                  <div key={subtype.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-800">{subtype.name}{!subtype.is_active && <span className="ml-2 text-xs font-normal text-slate-500">(inactive)</span>}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{subtype.description || 'No description'} · {subtype.code}</p>
                    </div>
                    <div className="flex gap-2">
                      <ActionButton icon="edit" onClick={() => setDialog(subtypeDialog(subtype))}>Edit</ActionButton>
                      <ActionButton icon={subtype.is_active ? 'deactivate' : 'activate'} disabled={saving} onClick={() => void toggleActive(subtype, 'subtype')}>
                        {subtype.is_active ? 'Deactivate' : 'Activate'}
                      </ActionButton>
                    </div>
                  </div>
                ))}
                {!requestType.subtypes.length && <p className="px-4 py-4 text-sm text-slate-500">No sub-type requests added yet.</p>}
              </div>
            </article>
          ))}
          {!catalogs?.request_types.length && <p className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">No request types yet. Add one to start defining ticket categories.</p>}
        </div>
      )}

      {dialog && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4">
          <form onSubmit={(event) => void saveCategory(event)} className="w-full max-w-lg space-y-4 rounded-xl bg-white p-6 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="category-dialog-title">
            <h3 id="category-dialog-title" className="text-lg font-bold text-slate-900">
              {dialog.id ? 'Edit' : 'Add'} {dialog.kind === 'type' ? 'request type' : 'sub-type request'}
            </h3>
            {dialog.kind === 'subtype' && (
              <Field label="Request type">
                <select required value={dialog.request_type_id} onChange={(event) => setDialog({ ...dialog, request_type_id: event.target.value })} className={inputClass}>
                  <option value="">Select request type</option>
                  {(catalogs?.request_types ?? []).filter((type) => type.is_active || type.id === Number(dialog.request_type_id)).map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
                </select>
              </Field>
            )}
            <Field label={dialog.kind === 'type' ? 'Request type name' : 'Sub-type request name'}>
              <input required maxLength={150} value={dialog.name} onChange={(event) => setDialog({ ...dialog, name: event.target.value })} className={inputClass} />
            </Field>
            <Field label="Description">
              <textarea maxLength={255} rows={3} value={dialog.description} onChange={(event) => setDialog({ ...dialog, description: event.target.value })} className={inputClass} />
            </Field>
            {dialog.id && (
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={dialog.is_active} onChange={(event) => setDialog({ ...dialog, is_active: event.target.checked })} />
                Active
              </label>
            )}
            <div className="flex justify-end gap-2">
              <ActionButton icon="cancel" disabled={saving} onClick={() => setDialog(null)}>Cancel</ActionButton>
              <ActionButton type="submit" icon="save" variant="primary" disabled={saving || (dialog.kind === 'subtype' && !dialog.request_type_id)}>{saving ? 'Saving...' : 'Save'}</ActionButton>
            </div>
          </form>
        </div>
      )}
    </section>
  )
}
