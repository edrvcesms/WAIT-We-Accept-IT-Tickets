import { useEffect, useState, type FormEvent } from 'react'
import ActionButton from '../../components/ui/ActionButton'
import Field from '../../components/forms/Field'
import LoadingSpinner from '../../components/ui/LoadingSpinner'
import Modal from '../../components/ui/Modal'
import useAuth from '../../hooks/useAuth'
import useToast from '../../hooks/useToast'
import { api } from '../../services/apiClient'

type Account = {
  id: number
  first_name: string | null
  middle_name: string | null
  last_name: string | null
  name: string
  email: string
  division_id: number | null
  division: string | null
  section_id: number | null
  section: string | null
  role: string | null
  is_active: boolean
  created_at: string
}
type AccountForm = {
  id?: number
  first_name: string
  middle_name: string
  last_name: string
  email: string
  division_id: string
  section_id: string
  role: string
}
type DivisionOption = { id: number; name: string }
type SectionOption = { id: number; name: string; division_ids: number[] }
type ListResponse = {
  data: Account[]
  meta: { current_page: number; last_page: number; total: number }
  stats: { total: number; active: number; inactive: number }
  roles: string[]
  divisions: DivisionOption[]
  sections: SectionOption[]
}

const emptyForm: AccountForm = {
  first_name: '',
  middle_name: '',
  last_name: '',
  email: '',
  division_id: '',
  section_id: '',
  role: '',
}

export default function SuperAdminUsersPage() {
  const { session } = useAuth()
  const showToast = useToast()
  const [results, setResults] = useState<ListResponse | null>(null)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [role, setRole] = useState('')
  const [divisionId, setDivisionId] = useState('')
  const [sectionId, setSectionId] = useState('')
  const [status, setStatus] = useState('')
  const [form, setForm] = useState<AccountForm | null>(null)
  const [temporaryPassword, setTemporaryPassword] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const headers = { Authorization: `Bearer ${session?.token ?? ''}` }

  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams({ page: String(page), per_page: '15' })
    if (search.trim()) params.set('search', search.trim())
    if (role) params.set('role', role)
    if (divisionId) params.set('division_id', divisionId)
    if (sectionId) params.set('section_id', sectionId)
    if (status) params.set('status', status)
    void api<ListResponse>(`/admin/users?${params}`, {
      headers: { Authorization: `Bearer ${session?.token ?? ''}` },
      signal: controller.signal,
    })
      .then((response) => {
        setResults(response)
        setError('')
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Could not load accounts.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [page, search, role, divisionId, sectionId, status, reload, session?.token])

  function editAccount(account: Account) {
    setTemporaryPassword('')
    setForm({
      id: account.id,
      first_name: account.first_name ?? '',
      middle_name: account.middle_name ?? '',
      last_name: account.last_name ?? '',
      email: account.email,
      division_id: String(account.division_id ?? ''),
      section_id: String(account.section_id ?? ''),
      role: account.role ?? '',
    })
  }

  async function saveAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!form) return
    setSaving(true)
    setError('')
    try {
      const payload = {
        first_name: form.first_name,
        middle_name: form.middle_name || null,
        last_name: form.last_name,
        email: form.email,
        division_id: Number(form.division_id),
        section_id: Number(form.section_id),
        role: form.role,
      }
      if (form.id) {
        await api(`/admin/users/${form.id}`, { method: 'PUT', headers, body: JSON.stringify(payload) })
        showToast('success', 'Account updated.')
      } else {
        const response = await api<{ data: { temporary_password: string } }>('/admin/users', {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        })
        setTemporaryPassword(response.data.temporary_password)
        showToast('success', 'Account created. Copy the temporary password before closing.')
      }
      setForm(null)
      setReload((value) => value + 1)
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'Could not save this account.'
      setError(message)
      showToast('error', message)
    } finally {
      setSaving(false)
    }
  }

  async function setAccountStatus(account: Account) {
    setError('')
    try {
      await api(`/admin/users/${account.id}/status`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ is_active: !account.is_active }),
      })
      showToast('success', `Account ${account.is_active ? 'deactivated' : 'activated'}.`)
      setReload((value) => value + 1)
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'Could not update account status.'
      setError(message)
      showToast('error', message)
    }
  }

  async function resetPassword(account: Account) {
    setError('')
    try {
      const response = await api<{ data: { temporary_password: string } }>(`/admin/users/${account.id}/reset-password`, {
        method: 'POST',
        headers,
      })
      setTemporaryPassword(response.data.temporary_password)
      showToast('success', `Temporary password for ${account.name} was reset. Copy it now; it will not be shown again.`)
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'Could not reset the password.'
      setError(message)
      showToast('error', message)
    }
  }

  async function copyTemporaryPassword() {
    try {
      await navigator.clipboard.writeText(temporaryPassword)
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'Could not copy the temporary password.'
      setError(message)
    }
  }

  const formSections = form
    ? results?.sections.filter((section) => section.division_ids.includes(Number(form.division_id))) ?? []
    : []
  const filterSections = results?.sections.filter((section) => !divisionId || section.division_ids.includes(Number(divisionId))) ?? []

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-sm font-semibold text-blue-700">Super Admin</p><h2 className="mt-1 text-2xl font-bold text-slate-900">Account management</h2><p className="mt-1 text-sm text-slate-600">Manage system users, their roles, and account status.</p></div>
        <ActionButton icon="plus" variant="primary" onClick={() => { setTemporaryPassword(''); setForm({ ...emptyForm, role: results?.roles[0] ?? '' }) }}>Create account</ActionButton>
      </header>

      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      {temporaryPassword && <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"><p className="font-semibold">Temporary password</p><code className="mt-1 block select-all font-mono">{temporaryPassword}</code><button type="button" onClick={() => void copyTemporaryPassword()} className="mt-2 font-semibold underline">Copy password</button></div>}

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          ['Total accounts', results?.stats.total ?? 0],
          ['Active', results?.stats.active ?? 0],
          ['Inactive', results?.stats.inactive ?? 0],
        ].map(([label, count]) => <div key={label} className="rounded-xl border border-blue-100 bg-white p-4 shadow-sm"><p className="text-sm text-slate-500">{label}</p><p className="mt-1 text-2xl font-bold text-slate-900">{count}</p></div>)}
      </div>

      <div className="flex flex-wrap gap-3 rounded-xl border border-blue-100 bg-white p-4 shadow-sm">
        <input aria-label="Search users" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} placeholder="Search name or email" className="min-w-60 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <select aria-label="Filter by role" value={role} onChange={(event) => { setRole(event.target.value); setPage(1) }} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value="">All roles</option>{results?.roles.map((item) => <option key={item}>{item}</option>)}</select>
        <select aria-label="Filter by division" value={divisionId} onChange={(event) => { setDivisionId(event.target.value); setSectionId(''); setPage(1) }} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value="">All divisions</option>{results?.divisions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
        <select aria-label="Filter by section" value={sectionId} onChange={(event) => { setSectionId(event.target.value); setPage(1) }} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value="">All sections</option>{filterSections.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
        <select aria-label="Filter by status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></select>
      </div>

      {loading ? <LoadingSpinner centered label="Loading accounts..." /> : (
        <div className="overflow-x-auto rounded-xl border border-blue-100 bg-white shadow-sm">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-blue-50 text-xs uppercase tracking-wide text-slate-600"><tr>{['Account', 'Division', 'Section', 'Role', 'Status', 'Actions'].map((item) => <th key={item} className="px-4 py-3 font-semibold">{item}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">
              {results?.data.map((account) => <tr key={account.id} className="hover:bg-blue-50/50">
                <td className="px-4 py-3"><p className="font-semibold text-slate-900">{account.name}</p><p className="text-xs text-slate-500">{account.email}</p></td>
                <td className="px-4 py-3 text-slate-600">{account.division || '—'}</td><td className="px-4 py-3 text-slate-600">{account.section || '—'}</td><td className="px-4 py-3 text-slate-600">{account.role || 'No role'}</td>
                <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${account.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>{account.is_active ? 'Active' : 'Inactive'}</span></td>
                <td className="px-4 py-3"><div className="flex flex-wrap gap-2">
                  <ActionButton icon="edit" onClick={() => editAccount(account)}>Edit</ActionButton>
                  <ActionButton icon={account.is_active ? 'deactivate' : 'activate'} onClick={() => void setAccountStatus(account)}>{account.is_active ? 'Deactivate' : 'Activate'}</ActionButton>
                  <ActionButton icon="key" onClick={() => void resetPassword(account)}>Reset password</ActionButton>
                </div></td>
              </tr>)}
              {!results?.data.length && <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">No accounts match those filters.</td></tr>}
            </tbody>
          </table>
          <footer className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm text-slate-600"><span>{results?.meta.total ?? 0} accounts</span><div className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="rounded border border-slate-300 px-3 py-1.5 hover:bg-slate-50 disabled:opacity-40">Previous</button><span className="px-2 py-1.5">{results?.meta.current_page ?? 1} / {results?.meta.last_page ?? 1}</span><button type="button" disabled={!results || page >= results.meta.last_page} onClick={() => setPage((value) => value + 1)} className="rounded border border-slate-300 px-3 py-1.5 hover:bg-slate-50 disabled:opacity-40">Next</button></div></footer>
        </div>
      )}

      {form && <Modal title={form.id ? 'Edit account' : 'Create account'}>
        <form className="mt-4 max-h-[75vh] space-y-3 overflow-y-auto" onSubmit={(event) => void saveAccount(event)}>
          <div className="grid grid-cols-2 gap-3"><Field label="First name"><input required value={form.first_name} onChange={(event) => setForm({ ...form, first_name: event.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" /></Field><Field label="Last name"><input required value={form.last_name} onChange={(event) => setForm({ ...form, last_name: event.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" /></Field></div>
          <Field label="Middle name"><input value={form.middle_name} onChange={(event) => setForm({ ...form, middle_name: event.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" /></Field>
          <Field label="Email"><input required type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" /></Field>
          <Field label="Division"><select required value={form.division_id} onChange={(event) => setForm({ ...form, division_id: event.target.value, section_id: '' })} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Select a division</option>{results?.divisions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
          <Field label="Section"><select required value={form.section_id} onChange={(event) => setForm({ ...form, section_id: event.target.value })} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2" disabled={!form.division_id}><option value="">Select a section</option>{formSections.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
          <Field label="Role"><select required value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"><option value="">Select a role</option>{results?.roles.map((item) => <option key={item}>{item}</option>)}</select></Field>
          <div className="flex justify-end gap-2 pt-2">
            <ActionButton icon="cancel" onClick={() => setForm(null)}>Cancel</ActionButton>
            <ActionButton icon="save" type="submit" variant="primary" disabled={saving}>{saving ? 'Saving...' : form.id ? 'Update account' : 'Create account'}</ActionButton>
          </div>
        </form>
      </Modal>}
    </section>
  )
}
