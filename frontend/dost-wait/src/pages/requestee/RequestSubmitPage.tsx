import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Field from '../../components/forms/Field'
import LoadingSpinner from '../../components/ui/LoadingSpinner'
import Modal from '../../components/ui/Modal'
import useAuth from '../../hooks/useAuth'
import { ApiError } from '../../services/apiClient'
import { getCatalog } from '../../services/catalogService'
import { submitRequest } from '../../services/requestService'
import type { Catalog } from '../../types/catalog'
import type { RequestDraft } from '../../types/request'

const EMPTY_DRAFT: RequestDraft = {
  division_id: '',
  section_id: '',
  request_type_id: '',
  request_subtype_id: '',
  severity_id: '',
  description: '',
}
const DEFAULT_ATTACHMENT_SETTINGS = { max_file_size_mb: 10, max_files_per_request: 5, allowed_file_types: ['docx', 'pdf', 'txt', 'jpg', 'jpeg', 'png'] }
const controlClass = 'h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100'
type FormErrors = Partial<Record<'division_id' | 'section_id' | 'request_type_id' | 'severity_id' | 'description' | 'attachments', string>>

function readDraft(): RequestDraft {
  try {
    const saved = JSON.parse(sessionStorage.getItem('wait-request-draft') ?? '{}') as Partial<RequestDraft>
    return { ...EMPTY_DRAFT, ...saved }
  } catch {
    return EMPTY_DRAFT
  }
}

function readInitialStep(): 'form' | 'review' {
  return sessionStorage.getItem('wait-request-step') === 'review' ? 'review' : 'form'
}

function getFileExtension(fileName: string): string {
  return fileName.split('.').pop()?.toLowerCase() ?? ''
}

function getFileSize(size: number): string {
  return size < 1024 * 1024 ? `${(size / 1024).toFixed(0)} KB` : `${(size / (1024 * 1024)).toFixed(1)} MB`
}

export default function RequestSubmitPage() {
  const { session } = useAuth()
  const navigate = useNavigate()
  const [catalog, setCatalog] = useState<Catalog | null>(null)
  const [draft, setDraft] = useState<RequestDraft>(readDraft)
  const [attachments, setAttachments] = useState<File[]>([])
  const [step, setStep] = useState<'form' | 'review'>(readInitialStep)
  const [errors, setErrors] = useState<FormErrors>({})
  const [error, setError] = useState('')
  const [catalogError, setCatalogError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [successOpen, setSuccessOpen] = useState(false)
  const [requestedAtPreview, setRequestedAtPreview] = useState(() => new Date())
  const [submittedRequest, setSubmittedRequest] = useState<{ id: number; job_order_number: string; submitted_at: string } | null>(null)
  const [mustReselectAttachments, setMustReselectAttachments] = useState(
    () => sessionStorage.getItem('wait-request-reselect-attachments') === 'true',
  )

  useEffect(() => {
    if (Object.values(draft).some(Boolean)) sessionStorage.setItem('wait-request-draft', JSON.stringify(draft))
    else sessionStorage.removeItem('wait-request-draft')
  }, [draft])

  useEffect(() => {
    let cancelled = false
    void getCatalog()
      .then((response) => {
        if (cancelled) return
        setCatalog(response.data)
        setDraft((current) => ({
          ...current,
          request_type_id: current.request_type_id || String(response.data.application_settings.default_request_type_id ?? ''),
          severity_id: current.severity_id || String(response.data.application_settings.default_severity_id ?? ''),
        }))
      })
      .catch((reason: Error) => { if (!cancelled) setCatalogError(reason.message) })
    return () => { cancelled = true }
  }, [])

  function clearFieldError(key: keyof FormErrors) {
    setErrors((current) => ({ ...current, [key]: undefined }))
  }

  function update(key: keyof RequestDraft, value: string) {
    setDraft((current) => ({ ...current, [key]: value }))
    const errorKey = key === 'description' || key === 'division_id' || key === 'section_id'
      ? key
      : key === 'request_type_id' || key === 'severity_id'
        ? key
        : null
    if (errorKey) clearFieldError(errorKey)
  }

  const selectedType = catalog?.request_types.find((item) => String(item.id) === draft.request_type_id)
  const selectedDivision = catalog?.divisions.find((item) => String(item.id) === draft.division_id)
  const selectedSection = catalog?.sections.find((item) => String(item.id) === draft.section_id)

  function selectAttachments(fileList: FileList | null, append = false) {
    const selected = Array.from(fileList ?? [])
    const nextFiles = append ? [...attachments, ...selected] : selected
    const attachmentSettings = catalog?.attachment_settings ?? DEFAULT_ATTACHMENT_SETTINGS
    if (nextFiles.length > attachmentSettings.max_files_per_request) {
      const message = `Choose no more than ${attachmentSettings.max_files_per_request} files.`
      setErrors((current) => ({ ...current, attachments: message }))
      return
    }

    const allowedExtensions = new Set(attachmentSettings.allowed_file_types)
    const invalidFile = nextFiles.find((file) => !allowedExtensions.has(getFileExtension(file.name)))
    if (invalidFile) {
      const message = `Allowed file types: ${attachmentSettings.allowed_file_types.join(', ').toUpperCase()}.`
      setErrors((current) => ({ ...current, attachments: message }))
      return
    }

    const oversizedFile = nextFiles.find((file) => file.size > attachmentSettings.max_file_size_mb * 1024 * 1024)
    if (oversizedFile) {
      const message = `Each file must be ${attachmentSettings.max_file_size_mb} MB or smaller.`
      setErrors((current) => ({ ...current, attachments: message }))
      return
    }

    setAttachments(nextFiles)
    clearFieldError('attachments')
    setMustReselectAttachments(false)
    sessionStorage.removeItem('wait-request-reselect-attachments')
  }

  function reviewRequest(event: FormEvent) {
    event.preventDefault()
    const nextErrors: FormErrors = {}
    if (!draft.division_id) nextErrors.division_id = 'This field is required'
    if (!draft.section_id) nextErrors.section_id = 'This field is required'
    if (!draft.request_type_id) nextErrors.request_type_id = 'This field is required'
    if (!draft.severity_id) nextErrors.severity_id = 'This field is required'
    if (!draft.description.trim()) nextErrors.description = 'This field is required'
    setErrors(nextErrors)

    if (Object.keys(nextErrors).length) return

    setRequestedAtPreview(new Date())
    setError('')
    setStep('review')
    sessionStorage.setItem('wait-request-step', 'review')
  }

  async function submitRequestForm(event: FormEvent) {
    event.preventDefault()
    if (!session) {
      sessionStorage.setItem('wait-request-step', 'review')
      if (attachments.length) {
        sessionStorage.setItem('wait-request-reselect-attachments', 'true')
        setMustReselectAttachments(true)
      }
      navigate('/login', { state: { from: '/requestee' } })
      return
    }

    setSubmitting(true)
    setError('')
    try {
      const response = await submitRequest(draft, attachments, session.token)
      setSubmittedRequest(response.data)
      setSuccessOpen(true)
      setDraft(EMPTY_DRAFT)
      setAttachments([])
      setStep('form')
      sessionStorage.removeItem('wait-request-draft')
      sessionStorage.removeItem('wait-request-step')
      sessionStorage.removeItem('wait-request-reselect-attachments')
      setMustReselectAttachments(false)
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) {
        sessionStorage.setItem('wait-request-step', 'review')
        if (attachments.length) {
          sessionStorage.setItem('wait-request-reselect-attachments', 'true')
          setMustReselectAttachments(true)
        }
        navigate('/login', { state: { from: '/requestee' } })
      } else {
        const message = reason instanceof Error ? reason.message : 'Unable to submit request.'
        setError(message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  function editRequest() {
    setStep('form')
    setErrors({})
    sessionStorage.removeItem('wait-request-step')
  }

  function changeFilesAfterRemoving(index: number) {
    setAttachments((current) => current.filter((_, fileIndex) => fileIndex !== index))
    clearFieldError('attachments')
  }

  return (
    <section className="mx-auto max-w-4xl">
      <header className="mb-6">
        <p className="text-xs font-bold uppercase tracking-[.16em] text-blue-600">Requestee workspace</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">{step === 'form' ? 'New request' : 'Review your request'}</h1>
        <p className="mt-2 text-sm text-slate-500">
          {step === 'form' ? 'Complete the required details, then review them before submitting.' : 'Check the information below. You can edit it before submitting.'}
        </p>
      </header>

      {catalogError && <p role="alert" className="mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">{catalogError}</p>}
      {error && <p role="alert" aria-live="polite" className="mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {step === 'form' ? (
        <form onSubmit={reviewRequest} noValidate className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Division">
                <>
                  <select required value={draft.division_id} onChange={(event) => update('division_id', event.target.value)} className={`${controlClass} ${errors.division_id ? 'border-red-500' : ''}`}>
                    <option value="">Choose a division</option>
                    {catalog?.divisions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                  {errors.division_id && <span className="mt-1 block text-xs font-medium text-red-600">{errors.division_id}</span>}
                </>
              </Field>
              <Field label="Section">
                <>
                  <select required value={draft.section_id} onChange={(event) => update('section_id', event.target.value)} className={`${controlClass} ${errors.section_id ? 'border-red-500' : ''}`}>
                    <option value="">Choose a section</option>
                    {catalog?.sections.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                  {errors.section_id && <span className="mt-1 block text-xs font-medium text-red-600">{errors.section_id}</span>}
                </>
              </Field>
            </div>

            <Field label="Type of request">
              <>
                <select required value={draft.request_type_id} onChange={(event) => {
                  update('request_type_id', event.target.value)
                  update('request_subtype_id', '')
                }} className={`${controlClass} ${errors.request_type_id ? 'border-red-500' : ''}`}>
                  <option value="">Choose a request type</option>
                  {catalog?.request_types.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
                {errors.request_type_id && <span className="mt-1 block text-xs font-medium text-red-600">{errors.request_type_id}</span>}
              </>
            </Field>

            {selectedType?.subtypes?.length ? (
              <Field label="Suggested request (optional)">
                <select value={draft.request_subtype_id} onChange={(event) => update('request_subtype_id', event.target.value)} className={controlClass}>
                  <option value="">Other / not listed</option>
                  {selectedType.subtypes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </Field>
            ) : null}

            <Field label="Severity">
              <>
                <select required value={draft.severity_id} onChange={(event) => update('severity_id', event.target.value)} className={`${controlClass} ${errors.severity_id ? 'border-red-500' : ''}`}>
                  <option value="">Choose severity</option>
                  {catalog?.severities.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
                {errors.severity_id && <span className="mt-1 block text-xs font-medium text-red-600">{errors.severity_id}</span>}
              </>
            </Field>

            <Field label="Request description">
              <>
                <textarea
                  required
                  value={draft.description}
                  onChange={(event) => update('description', event.target.value)}
                  rows={5}
                  placeholder="Explain why this service is needed and include any relevant details."
                  className={`w-full resize-y rounded-md border px-3 py-2 text-sm leading-6 text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 ${errors.description ? 'border-red-500' : 'border-slate-300'}`}
                />
                <span className="mt-1 block text-xs text-slate-500">If the suggested request does not fit, describe the issue in your own words.</span>
                {errors.description && <span className="mt-1 block text-xs font-medium text-red-600">{errors.description}</span>}
              </>
            </Field>

            <div>
              <label htmlFor="request-attachments" className="mb-1.5 block text-sm font-medium text-slate-700">Attachments (optional)</label>
              <div className="rounded-lg border border-dashed border-blue-300 bg-blue-50/30 p-5 text-center">
                <div className="flex justify-center">
                  <input
                    id="request-attachments"
                    type="file"
                    multiple
                    accept={(catalog?.attachment_settings ?? DEFAULT_ATTACHMENT_SETTINGS).allowed_file_types.map((extension) => `.${extension}`).join(',')}
                    onChange={(event) => {
                      selectAttachments(event.target.files, true)
                      event.currentTarget.value = ''
                    }}
                    className="block max-w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border file:border-blue-300 file:bg-white file:px-3 file:py-2 file:text-sm file:font-medium file:text-blue-700"
                  />
                </div>
                <p className="mt-3 text-center text-xs text-slate-500">{(catalog?.attachment_settings ?? DEFAULT_ATTACHMENT_SETTINGS).allowed_file_types.map((type) => type.toUpperCase()).join(', ')} · up to {(catalog?.attachment_settings ?? DEFAULT_ATTACHMENT_SETTINGS).max_files_per_request} files · {(catalog?.attachment_settings ?? DEFAULT_ATTACHMENT_SETTINGS).max_file_size_mb} MB each</p>
              </div>
              <div className="mt-3 flex flex-col items-center gap-2">
                <input
                  id="request-camera"
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(event) => {
                    selectAttachments(event.target.files, true)
                    event.currentTarget.value = ''
                  }}
                  className="sr-only"
                />
                <span className="text-xs text-slate-500">or</span>
                <label htmlFor="request-camera" className="inline-flex min-h-10 cursor-pointer items-center rounded-md border border-blue-300 bg-white px-3 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50">Take a photo</label>
              </div>
              {errors.attachments && <p role="alert" className="mt-1 text-xs font-medium text-red-600">{errors.attachments}</p>}
              {mustReselectAttachments && <p className="mt-2 text-xs text-amber-700">Your request details were saved while you signed in. Please select your attachments again.</p>}
              {attachments.length > 0 && (
                <ul className="mt-2 divide-y divide-slate-100">
                  {attachments.map((file, index) => (
                    <li key={`${file.name}-${file.lastModified}`} className="flex items-center justify-between gap-3 py-2 text-sm">
                      <span className="min-w-0 break-all text-slate-700">{file.name}</span>
                      <span className="shrink-0 text-xs text-slate-500">{getFileSize(file.size)}</span>
                      <button type="button" onClick={() => changeFilesAfterRemoving(index)} aria-label={`Remove ${file.name}`} className="shrink-0 text-xs font-semibold text-red-600 hover:text-red-800">Remove</button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <p className="text-xs text-slate-500">Your entries are kept in this browser session.</p>
              <button type="submit" className="rounded-md bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800">Review request</button>
            </div>
          </div>
        </form>
      ) : (
        <form onSubmit={submitRequestForm} aria-busy={submitting} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="grid gap-4 border-b border-slate-100 pb-5 sm:grid-cols-3">
            <div><p className="text-xs font-medium text-slate-500">Job order number</p><p className="mt-1 text-sm font-semibold text-slate-800">Generated after submission</p></div>
            <div><p className="text-xs font-medium text-slate-500">Date and time requested</p><p className="mt-1 text-sm font-semibold text-slate-800">{requestedAtPreview.toLocaleString()}</p></div>
            <div><p className="text-xs font-medium text-slate-500">Requested by</p><p className="mt-1 text-sm font-semibold text-slate-800">{session?.user.name ?? 'After sign in'}</p></div>
          </div>

          <dl className="mt-5 divide-y divide-slate-100">
            <div className="grid gap-1 py-3 sm:grid-cols-[180px_1fr]"><dt className="text-sm text-slate-500">Division</dt><dd className="text-sm font-medium text-slate-800">{selectedDivision?.name ?? '—'}</dd></div>
            <div className="grid gap-1 py-3 sm:grid-cols-[180px_1fr]"><dt className="text-sm text-slate-500">Section</dt><dd className="text-sm font-medium text-slate-800">{selectedSection?.name ?? '—'}</dd></div>
            <div className="grid gap-1 py-3 sm:grid-cols-[180px_1fr]"><dt className="text-sm text-slate-500">Type of request</dt><dd className="text-sm font-medium text-slate-800">{selectedType?.name ?? '—'}{draft.request_subtype_id ? ` · ${selectedType?.subtypes?.find((item) => String(item.id) === draft.request_subtype_id)?.name ?? ''}` : ' · Other / not listed'}</dd></div>
            <div className="grid gap-1 py-3 sm:grid-cols-[180px_1fr]"><dt className="text-sm text-slate-500">Severity</dt><dd className="text-sm font-medium text-slate-800">{catalog?.severities.find((item) => String(item.id) === draft.severity_id)?.name ?? '—'}</dd></div>
            <div className="grid gap-1 py-3 sm:grid-cols-[180px_1fr]"><dt className="text-sm text-slate-500">Request description</dt><dd className="whitespace-pre-wrap text-sm leading-6 text-slate-800">{draft.description}</dd></div>
            <div className="grid gap-1 py-3 sm:grid-cols-[180px_1fr]"><dt className="text-sm text-slate-500">Attachments</dt><dd className="text-sm text-slate-800">{attachments.length ? attachments.map((file) => file.name).join(', ') : 'None'}</dd></div>
          </dl>

          {!session && <p className="mt-4 rounded-lg bg-blue-50 p-3 text-sm text-blue-800">Sign in is required to submit. Your form details will be saved while you sign in.</p>}
          {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <div className="mt-5 flex flex-wrap justify-between gap-3 border-t border-slate-100 pt-4">
            <button type="button" onClick={editRequest} className="rounded-md border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Edit request</button>
            <button type="submit" disabled={submitting} className="min-w-40 rounded-md bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-70">
              {submitting ? <LoadingSpinner label="Submitting…" /> : session ? 'Submit request' : 'Sign in to submit'}
            </button>
          </div>
        </form>
      )}

      {successOpen && submittedRequest && (
        <Modal title="Request submitted">
          <p className="mt-3 text-sm text-slate-600">Your request was submitted successfully.</p>
          <dl className="mt-4 space-y-2 rounded-lg bg-blue-50 p-4 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-slate-500">Job order number</dt><dd className="font-semibold text-blue-900">{submittedRequest.job_order_number}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-slate-500">Date and time</dt><dd className="text-right font-medium text-slate-800">{new Date(submittedRequest.submitted_at).toLocaleString()}</dd></div>
          </dl>
          <Link to={`/requestee/track/${submittedRequest.id}`} onClick={() => setSuccessOpen(false)} className="mt-5 block rounded-md bg-blue-700 px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-blue-800">View request</Link>
          <button type="button" onClick={() => { setSuccessOpen(false); setSubmittedRequest(null) }} className="mt-2 w-full rounded-md border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Submit another request</button>
        </Modal>
      )}
    </section>
  )
}
