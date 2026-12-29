import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import ActionButton from '../../components/ui/ActionButton'
import LoadingSpinner from '../../components/ui/LoadingSpinner'
import StatusBadge from '../../components/ui/StatusBadge'
import useToast from '../../hooks/useToast'
import useAuth from '../../hooks/useAuth'
import {
  createDivision,
  createPersonnelExpertise,
  createRequestSubtype,
  createRequestType,
  createSection,
  deactivateDivision,
  deletePersonnelExpertise,
  deactivateRequestSubtype,
  deactivateRequestType,
  deactivateSection,
  getManagedCatalogs,
  updateDivision,
  updateRequestSubtype,
  updateRequestType,
  updateSection,
} from '../../services/configurationService'
import type { ManagedCatalogs, ManagedDivision, ManagedRequestSubtype, ManagedRequestType, ManagedSection } from '../../types/configuration'

type CatalogTab = 'divisions' | 'sections' | 'request-types' | 'sub-requests' | 'personnel-expertise'
type BaseForm = { id: number | null; name: string; is_active: boolean }
type DivisionForm = BaseForm
type SectionForm = BaseForm & { division_ids: number[] }
type RequestTypeForm = BaseForm & { description: string }
type SubRequestForm = BaseForm & { request_type_id: string; description: string }
type ExpertiseForm = { personnel_profile_id: string; request_type_id: string; request_subtype_id: string }

const emptyBaseForm: BaseForm = { id: null, name: '', is_active: true }
const emptyDivisionForm: DivisionForm = { ...emptyBaseForm }
const emptySectionForm: SectionForm = { ...emptyBaseForm, division_ids: [] }
const emptyRequestTypeForm: RequestTypeForm = { ...emptyBaseForm, description: '' }
const emptySubRequestForm: SubRequestForm = { ...emptyBaseForm, request_type_id: '', description: '' }
const emptyExpertiseForm: ExpertiseForm = { personnel_profile_id: '', request_type_id: '', request_subtype_id: '' }
const inputClass = 'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100'
const tabLabels: Array<{ id: CatalogTab; label: string }> = [
  { id: 'divisions', label: 'Divisions' },
  { id: 'sections', label: 'Sections' },
  { id: 'request-types', label: 'Request types' },
  { id: 'sub-requests', label: 'Sub-type requests' },
  { id: 'personnel-expertise', label: 'Personnel expertise' },
]

function getErrorMessage(reason: unknown): string {
  return reason instanceof Error ? reason.message : 'The catalog could not be updated.'
}

function CatalogActions({
  label,
  active,
  saving,
  onEdit,
  onDelete,
  onActivate,
}: {
  label: string
  active: boolean
  saving: boolean
  onEdit: () => void
  onDelete: () => void
  onActivate: () => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <ActionButton icon="edit" className="px-2 py-1 text-xs" aria-label={`Edit ${label}`} onClick={onEdit}>Edit</ActionButton>
      {active ? (
        <ActionButton icon="delete" variant="danger" className="px-2 py-1 text-xs" disabled={saving} aria-label={`Delete ${label}`} onClick={onDelete}>Delete</ActionButton>
      ) : (
        <ActionButton icon="activate" className="px-2 py-1 text-xs" disabled={saving} aria-label={`Activate ${label}`} onClick={onActivate}>Activate</ActionButton>
      )}
    </div>
  )
}

export default function AdminConfigurationPage() {
  const { session } = useAuth()
  const showToast = useToast()
  const [catalogs, setCatalogs] = useState<ManagedCatalogs | null>(null)
  const [activeTab, setActiveTab] = useState<CatalogTab>('divisions')
  const [divisionForm, setDivisionForm] = useState<DivisionForm>(emptyDivisionForm)
  const [sectionForm, setSectionForm] = useState<SectionForm>(emptySectionForm)
  const [requestTypeForm, setRequestTypeForm] = useState<RequestTypeForm>(emptyRequestTypeForm)
  const [subRequestForm, setSubRequestForm] = useState<SubRequestForm>(emptySubRequestForm)
  const [expertiseForm, setExpertiseForm] = useState<ExpertiseForm>(emptyExpertiseForm)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const token = session?.token
    if (!token) return

    let cancelled = false
    void getManagedCatalogs(token)
      .then((response) => { if (!cancelled) setCatalogs(response.data) })
      .catch((reason: unknown) => { if (!cancelled) setError(getErrorMessage(reason)) })
      .finally(() => { if (!cancelled) setLoading(false) })

    return () => { cancelled = true }
  }, [session?.token])

  async function refreshCatalogs() {
    if (!session) return
    const response = await getManagedCatalogs(session.token)
    setCatalogs(response.data)
  }

  async function perform(action: (token: string) => Promise<unknown>, successMessage: string): Promise<boolean> {
    if (!session) return false
    setSaving(true)
    setError('')
    try {
      await action(session.token)
      showToast('success', successMessage)
      try {
        await refreshCatalogs()
      } catch (reason) {
        const message = `Changes saved, but the catalog could not be refreshed: ${getErrorMessage(reason)}`
        setError(message)
        showToast('error', message)
      }
      return true
    } catch (reason) {
      const message = getErrorMessage(reason)
      setError(message)
      showToast('error', message)
      return false
    } finally {
      setSaving(false)
    }
  }

  async function submitForm(
    event: FormEvent<HTMLFormElement>,
    action: (token: string) => Promise<unknown>,
    reset: () => void,
    successMessage: string,
  ) {
    event.preventDefault()
    if (await perform(action, successMessage)) reset()
  }

  function editDivision(division: ManagedDivision) {
    setDivisionForm({ id: division.id, name: division.name, is_active: division.is_active })
    setActiveTab('divisions')
  }

  function editSection(section: ManagedSection) {
    setSectionForm({
      id: section.id,
      name: section.name,
      is_active: section.is_active,
      division_ids: section.divisions.map((division) => division.id),
    })
    setActiveTab('sections')
  }

  function editRequestType(requestType: ManagedRequestType) {
    setRequestTypeForm({
      id: requestType.id,
      name: requestType.name,
      description: requestType.description ?? '',
      is_active: requestType.is_active,
    })
    setActiveTab('request-types')
  }

  function editSubRequest(subRequest: ManagedRequestSubtype) {
    setSubRequestForm({
      id: subRequest.id,
      request_type_id: String(subRequest.request_type_id),
      name: subRequest.name,
      description: subRequest.description ?? '',
      is_active: subRequest.is_active,
    })
    setActiveTab('sub-requests')
  }

  function deactivate(
    label: string,
    action: (token: string) => Promise<unknown>,
  ) {
    if (!window.confirm(`Delete ${label}? It will be deactivated so existing requests and records remain intact.`)) return
    void perform(action, `${label} deleted.`)
  }

  function setActive(
    label: string,
    action: (token: string) => Promise<unknown>,
  ) {
    void perform(action, `${label} activated.`)
  }

  function removeExpertise(profileId: number, expertiseId: number, personnelName: string, expertiseName: string) {
    if (!window.confirm(`Remove ${expertiseName} expertise from ${personnelName}?`)) return
    void perform(
      (token) => deletePersonnelExpertise(token, profileId, expertiseId),
      'Personnel expertise removed.',
    )
  }

  const sections = catalogs?.sections ?? []
  const divisions = catalogs?.divisions ?? []
  const requestTypes = catalogs?.request_types ?? []
  const personnelProfiles = catalogs?.personnel_profiles ?? []
  const activePersonnel = personnelProfiles.filter((profile) => profile.is_active)
  const activeRequestTypes = requestTypes.filter((requestType) => requestType.is_active)
  const selectedExpertiseType = requestTypes.find((requestType) => String(requestType.id) === expertiseForm.request_type_id)
  const availableSubRequests = selectedExpertiseType?.subtypes.filter((subRequest) => subRequest.is_active) ?? []
  const subRequests = requestTypes.flatMap((requestType) =>
    requestType.subtypes.map((subRequest) => ({ ...subRequest, request_type_name: requestType.name })),
  )

  return (
    <section>
      <header className="mb-6">
        <p className="text-xs font-bold uppercase tracking-[.16em] text-blue-600">Super Admin</p>
        <h2 className="mt-1 text-2xl font-bold text-slate-900">Catalog management</h2>
        <p className="mt-2 text-sm text-slate-500">Manage divisions, sections, request types, and request suggestions. Codes are generated automatically from names.</p>
      </header>

      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <div className="mb-5 flex flex-wrap gap-2 border-b border-slate-200">
        {tabLabels.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => { setActiveTab(tab.id); setError('') }}
            className={`border-b-2 px-3 py-2.5 text-sm font-semibold ${activeTab === tab.id ? 'border-blue-700 text-blue-800' : 'border-transparent text-slate-500 hover:text-blue-700'}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading && <LoadingSpinner label="Loading catalogs…" centered />}
      {!loading && catalogs && (
        <>
          {activeTab === 'divisions' && (
            <>
              <form onSubmit={(event) => void submitForm(
                event,
                (token) => divisionForm.id
                  ? updateDivision(token, divisionForm.id, { name: divisionForm.name.trim(), is_active: divisionForm.is_active })
                  : createDivision(token, { name: divisionForm.name.trim() }),
                () => setDivisionForm(emptyDivisionForm),
                divisionForm.id ? 'Division updated.' : 'Division created.',
              )} className="mb-5 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
                <h3 className="sm:col-span-2 text-lg font-semibold text-slate-900">{divisionForm.id ? 'Edit division' : 'Add division'}</h3>
                <label className="text-sm font-medium text-slate-700">Name<input required maxLength={150} value={divisionForm.name} onChange={(event) => setDivisionForm((form) => ({ ...form, name: event.target.value }))} className={`${inputClass} mt-1`} /></label>
                {divisionForm.id !== null && <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={divisionForm.is_active} onChange={(event) => setDivisionForm((form) => ({ ...form, is_active: event.target.checked }))} />Active</label>}
                <div className="flex items-center gap-2 sm:col-span-2">
                  <ActionButton type="submit" icon={divisionForm.id ? 'save' : 'plus'} variant="primary" disabled={saving}>{divisionForm.id ? 'Save changes' : 'Add division'}</ActionButton>
                  {divisionForm.id !== null && <ActionButton icon="cancel" onClick={() => setDivisionForm(emptyDivisionForm)}>Cancel</ActionButton>}
                </div>
              </form>

              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="overflow-x-auto"><table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Division</th><th className="px-4 py-3">Sections</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Actions</th></tr></thead>
                  <tbody>{divisions.map((division) => <tr key={division.id} className="border-t border-slate-100"><td className="px-4 py-3 font-medium text-slate-800">{division.name}</td><td className="px-4 py-3">{division.sections_count}</td><td className="px-4 py-3"><StatusBadge status={division.is_active ? 'active' : 'inactive'} label={division.is_active ? 'Active' : 'Inactive'} /></td><td className="px-4 py-3"><CatalogActions label={division.name} active={division.is_active} saving={saving} onEdit={() => editDivision(division)} onDelete={() => deactivate(division.name, (token) => deactivateDivision(token, division.id))} onActivate={() => setActive(division.name, (token) => updateDivision(token, division.id, { is_active: true }))} /></td></tr>)}</tbody>
                </table></div>
                {divisions.length === 0 && <p className="p-6 text-center text-sm text-slate-500">No divisions yet.</p>}
              </div>
            </>
          )}

          {activeTab === 'sections' && (
            <>
              <form onSubmit={(event) => void submitForm(
                event,
                (token) => {
                  const payload = { name: sectionForm.name.trim(), division_ids: sectionForm.division_ids }
                  return sectionForm.id
                    ? updateSection(token, sectionForm.id, { ...payload, is_active: sectionForm.is_active })
                    : createSection(token, payload)
                },
                () => setSectionForm(emptySectionForm),
                sectionForm.id ? 'Section updated.' : 'Section created.',
              )} className="mb-5 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
                <h3 className="sm:col-span-2 text-lg font-semibold text-slate-900">{sectionForm.id ? 'Edit section' : 'Add section'}</h3>
                <label className="text-sm font-medium text-slate-700">Name<input required maxLength={150} value={sectionForm.name} onChange={(event) => setSectionForm((form) => ({ ...form, name: event.target.value }))} className={`${inputClass} mt-1`} /></label>
                <fieldset className="sm:col-span-2">
                  <legend className="mb-2 text-sm font-medium text-slate-700">Associated divisions</legend>
                  <div className="flex flex-wrap gap-x-5 gap-y-2">{divisions.map((division) => <label key={division.id} className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={sectionForm.division_ids.includes(division.id)} onChange={(event) => setSectionForm((form) => ({ ...form, division_ids: event.target.checked ? [...form.division_ids, division.id] : form.division_ids.filter((id) => id !== division.id) }))} />{division.name}</label>)}</div>
                </fieldset>
                {sectionForm.id !== null && <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={sectionForm.is_active} onChange={(event) => setSectionForm((form) => ({ ...form, is_active: event.target.checked }))} />Active</label>}
                <div className="flex items-center gap-2 sm:col-span-2">
                  <ActionButton type="submit" icon={sectionForm.id ? 'save' : 'plus'} variant="primary" disabled={saving}>{sectionForm.id ? 'Save changes' : 'Add section'}</ActionButton>
                  {sectionForm.id !== null && <ActionButton icon="cancel" onClick={() => setSectionForm(emptySectionForm)}>Cancel</ActionButton>}
                </div>
              </form>

              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="overflow-x-auto"><table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Section</th><th className="px-4 py-3">Divisions</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Actions</th></tr></thead>
                  <tbody>{sections.map((section) => <tr key={section.id} className="border-t border-slate-100"><td className="px-4 py-3 font-medium text-slate-800">{section.name}</td><td className="px-4 py-3">{section.divisions.map((division) => division.name).join(', ') || '—'}</td><td className="px-4 py-3"><StatusBadge status={section.is_active ? 'active' : 'inactive'} label={section.is_active ? 'Active' : 'Inactive'} /></td><td className="px-4 py-3"><CatalogActions label={section.name} active={section.is_active} saving={saving} onEdit={() => editSection(section)} onDelete={() => deactivate(section.name, (token) => deactivateSection(token, section.id))} onActivate={() => setActive(section.name, (token) => updateSection(token, section.id, { is_active: true }))} /></td></tr>)}</tbody>
                </table></div>
                {sections.length === 0 && <p className="p-6 text-center text-sm text-slate-500">No sections yet.</p>}
              </div>
            </>
          )}

          {activeTab === 'request-types' && (
            <>
              <form onSubmit={(event) => void submitForm(
                event,
                (token) => {
                  const payload = { name: requestTypeForm.name.trim(), description: requestTypeForm.description.trim() || null }
                  return requestTypeForm.id
                    ? updateRequestType(token, requestTypeForm.id, { ...payload, is_active: requestTypeForm.is_active })
                    : createRequestType(token, payload)
                },
                () => setRequestTypeForm(emptyRequestTypeForm),
                requestTypeForm.id ? 'Request type updated.' : 'Request type created.',
              )} className="mb-5 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
                <h3 className="sm:col-span-2 text-lg font-semibold text-slate-900">{requestTypeForm.id ? 'Edit request type' : 'Add request type'}</h3>
                <label className="text-sm font-medium text-slate-700">Name<input required maxLength={150} value={requestTypeForm.name} onChange={(event) => setRequestTypeForm((form) => ({ ...form, name: event.target.value }))} className={`${inputClass} mt-1`} /></label>
                <label className="text-sm font-medium text-slate-700 sm:col-span-2">Description<textarea rows={2} value={requestTypeForm.description} onChange={(event) => setRequestTypeForm((form) => ({ ...form, description: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" /></label>
                {requestTypeForm.id !== null && <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={requestTypeForm.is_active} onChange={(event) => setRequestTypeForm((form) => ({ ...form, is_active: event.target.checked }))} />Active</label>}
                <div className="flex items-center gap-2 sm:col-span-2">
                  <ActionButton type="submit" icon={requestTypeForm.id ? 'save' : 'plus'} variant="primary" disabled={saving}>{requestTypeForm.id ? 'Save changes' : 'Add request type'}</ActionButton>
                  {requestTypeForm.id !== null && <ActionButton icon="cancel" onClick={() => setRequestTypeForm(emptyRequestTypeForm)}>Cancel</ActionButton>}
                </div>
              </form>

              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="overflow-x-auto"><table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Request type</th><th className="px-4 py-3">Sub-type requests</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Actions</th></tr></thead>
                  <tbody>{requestTypes.map((requestType) => <tr key={requestType.id} className="border-t border-slate-100"><td className="px-4 py-3 font-medium text-slate-800">{requestType.name}<span className="mt-1 block max-w-sm text-xs font-normal text-slate-500">{requestType.description}</span></td><td className="px-4 py-3">{requestType.subtypes.length}</td><td className="px-4 py-3"><StatusBadge status={requestType.is_active ? 'active' : 'inactive'} label={requestType.is_active ? 'Active' : 'Inactive'} /></td><td className="px-4 py-3"><CatalogActions label={requestType.name} active={requestType.is_active} saving={saving} onEdit={() => editRequestType(requestType)} onDelete={() => deactivate(requestType.name, (token) => deactivateRequestType(token, requestType.id))} onActivate={() => setActive(requestType.name, (token) => updateRequestType(token, requestType.id, { is_active: true }))} /></td></tr>)}</tbody>
                </table></div>
                {requestTypes.length === 0 && <p className="p-6 text-center text-sm text-slate-500">No request types yet.</p>}
              </div>
            </>
          )}

          {activeTab === 'sub-requests' && (
            <>
              <form onSubmit={(event) => void submitForm(
                event,
                (token) => {
                  const payload = { request_type_id: Number(subRequestForm.request_type_id), name: subRequestForm.name.trim(), description: subRequestForm.description.trim() || null }
                  return subRequestForm.id
                    ? updateRequestSubtype(token, subRequestForm.id, { ...payload, is_active: subRequestForm.is_active })
                    : createRequestSubtype(token, payload)
                },
                () => setSubRequestForm(emptySubRequestForm),
                subRequestForm.id ? 'Sub-type request updated.' : 'Sub-type request created.',
              )} className="mb-5 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
                <h3 className="sm:col-span-2 text-lg font-semibold text-slate-900">{subRequestForm.id ? 'Edit sub-type request' : 'Add sub-type request'}</h3>
                <label className="text-sm font-medium text-slate-700">Request type<select required value={subRequestForm.request_type_id} onChange={(event) => setSubRequestForm((form) => ({ ...form, request_type_id: event.target.value }))} className={`${inputClass} mt-1`}><option value="">{requestTypes.length ? 'Choose a request type' : 'N/A'}</option>{requestTypes.map((requestType) => <option key={requestType.id} value={requestType.id}>{requestType.name}</option>)}</select></label>
                <label className="text-sm font-medium text-slate-700">Name<input required maxLength={150} value={subRequestForm.name} onChange={(event) => setSubRequestForm((form) => ({ ...form, name: event.target.value }))} className={`${inputClass} mt-1`} /></label>
                <label className="text-sm font-medium text-slate-700">Description<textarea rows={2} value={subRequestForm.description} onChange={(event) => setSubRequestForm((form) => ({ ...form, description: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" /></label>
                {subRequestForm.id !== null && <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={subRequestForm.is_active} onChange={(event) => setSubRequestForm((form) => ({ ...form, is_active: event.target.checked }))} />Active</label>}
                <div className="flex items-center gap-2 sm:col-span-2">
                  <ActionButton type="submit" icon={subRequestForm.id ? 'save' : 'plus'} variant="primary" disabled={saving}>{subRequestForm.id ? 'Save changes' : 'Add sub-type request'}</ActionButton>
                  {subRequestForm.id !== null && <ActionButton icon="cancel" onClick={() => setSubRequestForm(emptySubRequestForm)}>Cancel</ActionButton>}
                </div>
              </form>

              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="overflow-x-auto"><table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Sub-type request</th><th className="px-4 py-3">Request type</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Actions</th></tr></thead>
                  <tbody>{subRequests.map((subRequest) => <tr key={subRequest.id} className="border-t border-slate-100"><td className="px-4 py-3 font-medium text-slate-800">{subRequest.name}<span className="mt-1 block max-w-sm text-xs font-normal text-slate-500">{subRequest.description}</span></td><td className="px-4 py-3">{subRequest.request_type_name}</td><td className="px-4 py-3"><StatusBadge status={subRequest.is_active ? 'active' : 'inactive'} label={subRequest.is_active ? 'Active' : 'Inactive'} /></td><td className="px-4 py-3"><CatalogActions label={subRequest.name} active={subRequest.is_active} saving={saving} onEdit={() => editSubRequest(subRequest)} onDelete={() => deactivate(subRequest.name, (token) => deactivateRequestSubtype(token, subRequest.id))} onActivate={() => setActive(subRequest.name, (token) => updateRequestSubtype(token, subRequest.id, { is_active: true }))} /></td></tr>)}</tbody>
                </table></div>
                {subRequests.length === 0 && <p className="p-6 text-center text-sm text-slate-500">No sub-type requests yet.</p>}
              </div>
            </>
          )}

          {activeTab === 'personnel-expertise' && (
            <>
              <form onSubmit={(event) => void submitForm(
                event,
                (token) => createPersonnelExpertise(token, Number(expertiseForm.personnel_profile_id), {
                  request_type_id: Number(expertiseForm.request_type_id),
                  request_subtype_id: expertiseForm.request_subtype_id ? Number(expertiseForm.request_subtype_id) : null,
                }),
                () => setExpertiseForm(emptyExpertiseForm),
                'Personnel expertise added.',
              )} className="mb-5 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
                <h3 className="sm:col-span-3 text-lg font-semibold text-slate-900">Add personnel expertise</h3>
                <label className="text-sm font-medium text-slate-700">Personnel<select required value={expertiseForm.personnel_profile_id} onChange={(event) => setExpertiseForm((form) => ({ ...form, personnel_profile_id: event.target.value }))} className={`${inputClass} mt-1`}><option value="">{activePersonnel.length ? 'Choose personnel' : 'N/A'}</option>{activePersonnel.map((profile) => <option key={profile.id} value={profile.id}>{profile.user.name}</option>)}</select></label>
                <label className="text-sm font-medium text-slate-700">Request type<select required value={expertiseForm.request_type_id} onChange={(event) => setExpertiseForm((form) => ({ ...form, request_type_id: event.target.value, request_subtype_id: '' }))} className={`${inputClass} mt-1`}><option value="">{activeRequestTypes.length ? 'Choose a request type' : 'N/A'}</option>{activeRequestTypes.map((requestType) => <option key={requestType.id} value={requestType.id}>{requestType.name}</option>)}</select></label>
                <label className="text-sm font-medium text-slate-700">Sub-type request<select value={expertiseForm.request_subtype_id} onChange={(event) => setExpertiseForm((form) => ({ ...form, request_subtype_id: event.target.value }))} className={`${inputClass} mt-1`} disabled={!expertiseForm.request_type_id || availableSubRequests.length === 0}><option value="">N/A</option>{availableSubRequests.map((subRequest) => <option key={subRequest.id} value={subRequest.id}>{subRequest.name}</option>)}</select></label>
                <p className="text-xs text-slate-500 sm:col-span-3">N/A means the personnel can handle all sub-type requests under the selected request type.</p>
                <div className="sm:col-span-3"><ActionButton type="submit" icon="plus" variant="primary" disabled={saving || !activePersonnel.length || !activeRequestTypes.length}>Add expertise</ActionButton></div>
              </form>

              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="overflow-x-auto"><table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Personnel</th><th className="px-4 py-3">Request type</th><th className="px-4 py-3">Sub-type request</th><th className="px-4 py-3">Actions</th></tr></thead>
                  <tbody>{personnelProfiles.flatMap((profile) => profile.expertise.map((expertise) => <tr key={expertise.id} className="border-t border-slate-100"><td className="px-4 py-3 font-medium text-slate-800">{profile.user.name}{!profile.is_active && <span className="ml-2 text-xs font-normal text-slate-500">(inactive)</span>}</td><td className="px-4 py-3">{expertise.request_type.name}</td><td className="px-4 py-3">{expertise.request_subtype?.name ?? 'N/A'}</td><td className="px-4 py-3"><ActionButton icon="delete" variant="danger" className="px-2 py-1 text-xs" disabled={saving} aria-label={`Remove ${expertise.request_type.name} expertise from ${profile.user.name}`} onClick={() => removeExpertise(profile.id, expertise.id, profile.user.name, expertise.request_subtype?.name ?? expertise.request_type.name)}>Remove</ActionButton></td></tr>))}</tbody>
                </table></div>
                {!personnelProfiles.some((profile) => profile.expertise.length > 0) && <p className="p-6 text-center text-sm text-slate-500">No personnel expertise has been assigned.</p>}
              </div>
            </>
          )}
        </>
      )}
    </section>
  )
}
