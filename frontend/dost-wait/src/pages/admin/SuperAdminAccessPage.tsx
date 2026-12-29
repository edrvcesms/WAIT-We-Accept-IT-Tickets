import { useEffect, useState, type FormEvent } from 'react'
import Field from '../../components/forms/Field'
import ActionButton from '../../components/ui/ActionButton'
import LoadingSpinner from '../../components/ui/LoadingSpinner'
import useToast from '../../hooks/useToast'
import useAuth from '../../hooks/useAuth'
import { api } from '../../services/apiClient'
import { permissionLabel } from '../../utils/permissionLabel'

type Permission = { id: number; name: string }
type Role = {
  id: number
  name: string
  description: string | null
  is_system: boolean
  users_count: number
  permissions: Permission[]
}
type AccessData = { data: { roles: Role[]; permissions: Permission[] } }
type RoleForm = { id?: number; name: string; description: string; permission_ids: number[] }
type PermissionForm = { id?: number; key?: string; name: string }

const blankRole: RoleForm = { name: '', description: '', permission_ids: [] }
const blankPermission: PermissionForm = { name: '' }
const builtInPermissionKeys = new Set([
  'requests.submit', 'requests.view-own', 'requests.view-all', 'requests.assign',
  'requests.update-assigned', 'requests.complete', 'requests.manage', 'requests.priority-review',
  'users.manage', 'roles.manage', 'permissions.manage', 'reports.view', 'dashboards.view',
  'configuration.manage', 'audit-logs.view',
])

function makePermissionKey(name: string): string | null {
  const slugify = (value: string) => value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  const key = slugify(name).slice(0, 125).replace(/-+$/g, '')
  return key || null
}

export default function SuperAdminAccessPage() {
  const { session } = useAuth()
  const showToast = useToast()
  const [data, setData] = useState<AccessData['data'] | null>(null)
  const [selectedRole, setSelectedRole] = useState<RoleForm | null>(null)
  const [permissionForm, setPermissionForm] = useState<PermissionForm | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const headers = { Authorization: `Bearer ${session?.token ?? ''}` }

  useEffect(() => {
    const controller = new AbortController()
    void api<AccessData>('/admin/access', {
      headers: { Authorization: `Bearer ${session?.token ?? ''}` },
      signal: controller.signal,
    })
      .then((response) => setData(response.data))
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Could not load roles and permissions.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [reload, session?.token])

  async function saveRole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedRole) return
    setSaving(true)
    setError('')
    try {
      const payload = {
        name: selectedRole.name,
        description: selectedRole.description || null,
        permission_ids: selectedRole.permission_ids,
      }
      if (selectedRole.id) {
        await api(`/admin/roles/${selectedRole.id}`, { method: 'PUT', headers, body: JSON.stringify(payload) })
        showToast('success', 'Role access updated.')
      } else {
        await api('/admin/roles', { method: 'POST', headers, body: JSON.stringify(payload) })
        showToast('success', 'Role created.')
      }
      setSelectedRole(null)
      setReload((value) => value + 1)
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'Could not save this role.'
      setError(message)
      showToast('error', message)
    } finally {
      setSaving(false)
    }
  }

  async function deleteRole(role: Role) {
    setError('')
    try {
      await api(`/admin/roles/${role.id}`, { method: 'DELETE', headers })
      showToast('success', `Role "${role.name}" deleted.`)
      setReload((value) => value + 1)
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'Could not delete this role.'
      setError(message)
      showToast('error', message)
    }
  }

  async function savePermission(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!permissionForm) return
    const unchangedName = permissionForm.key
      && permissionForm.name.trim() === permissionLabel(permissionForm.key)
    const name = unchangedName || (permissionForm.key && builtInPermissionKeys.has(permissionForm.key))
      ? permissionForm.key
      : makePermissionKey(permissionForm.name)
    if (!name) {
      const message = 'Enter a permission name using letters or numbers.'
      setError(message)
      showToast('error', message)
      return
    }

    setSaving(true)
    setError('')
    try {
      const payload = {
        name,
      }
      if (permissionForm.id) {
        await api(`/admin/permissions/${permissionForm.id}`, { method: 'PUT', headers, body: JSON.stringify(payload) })
        showToast('success', 'Permission updated.')
      } else {
        await api('/admin/permissions', { method: 'POST', headers, body: JSON.stringify(payload) })
        showToast('success', 'Permission created.')
      }
      setPermissionForm(null)
      setReload((value) => value + 1)
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'Could not save this permission.'
      setError(message)
      showToast('error', message)
    } finally {
      setSaving(false)
    }
  }

  async function deletePermission(permission: Permission) {
    setError('')
    try {
      await api(`/admin/permissions/${permission.id}`, { method: 'DELETE', headers })
      showToast('success', `Permission "${permissionLabel(permission.name)}" deleted.`)
      setReload((value) => value + 1)
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'Could not delete this permission.'
      setError(message)
      showToast('error', message)
    }
  }

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-semibold text-blue-700">Super Admin</p><h2 className="mt-1 text-2xl font-bold text-slate-900">Roles and permissions</h2><p className="mt-1 text-sm text-slate-600">Control access using WAIT roles and permission names.</p></div><ActionButton icon="plus" variant="primary" onClick={() => setSelectedRole({ ...blankRole, permission_ids: [] })}>Create role</ActionButton></header>
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      {loading ? <LoadingSpinner centered label="Loading access controls..." /> : data && <>
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="overflow-hidden rounded-xl border border-blue-100 bg-white shadow-sm">
            <header className="flex items-center justify-between border-b border-blue-100 bg-blue-50 px-4 py-3"><h3 className="font-bold text-slate-900">Roles</h3><span className="text-xs text-slate-500">{data.roles.length} roles</span></header>
            <div className="divide-y divide-slate-100">
              {data.roles.map((role) => <article key={role.id} className="p-4">
                <div className="flex items-start justify-between gap-3"><div><div className="flex flex-wrap items-center gap-2"><h4 className="font-semibold text-slate-900">{role.name}</h4>{role.is_system && <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-800">System</span>}</div><p className="mt-1 text-sm text-slate-600">{role.description || 'No description'}</p><p className="mt-2 text-xs text-slate-500">{role.users_count} accounts · {role.permissions.length} permissions</p></div><div className="flex shrink-0 gap-2"><ActionButton icon="edit" onClick={() => setSelectedRole({ id: role.id, name: role.name, description: role.description ?? '', permission_ids: role.permissions.map((item) => item.id) })}>Edit access</ActionButton>{!role.is_system && <ActionButton icon="delete" variant="danger" onClick={() => void deleteRole(role)}>Delete</ActionButton>}</div></div>
                {!!role.permissions.length && <div className="mt-3 flex flex-wrap gap-1.5">{role.permissions.map((item) => <span key={item.id} className="rounded bg-slate-100 px-2 py-1 text-xs text-slate-700">{permissionLabel(item.name)}</span>)}</div>}
              </article>)}
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-blue-100 bg-white shadow-sm">
            <header className="flex items-center justify-between border-b border-blue-100 bg-blue-50 px-4 py-3"><h3 className="font-bold text-slate-900">Permissions</h3><ActionButton icon="plus" onClick={() => setPermissionForm({ ...blankPermission })}>Add permission</ActionButton></header>
            <div className="divide-y divide-slate-100">
              {data.permissions.map((permission) => <article key={permission.id} className="flex items-start justify-between gap-3 p-4"><div><p className="font-semibold text-slate-900">{permissionLabel(permission.name)}</p></div><div className="flex shrink-0 gap-2"><ActionButton icon="edit" onClick={() => setPermissionForm({ id: permission.id, key: permission.name, name: permissionLabel(permission.name) })}>Edit</ActionButton>{!builtInPermissionKeys.has(permission.name) && <ActionButton icon="delete" variant="danger" onClick={() => void deletePermission(permission)}>Delete</ActionButton>}</div></article>)}
            </div>
          </section>
        </div>
      </>}

      {selectedRole && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 px-4 py-6" role="dialog" aria-modal="true" aria-labelledby="role-form-title"><form onSubmit={(event) => void saveRole(event)} className="max-h-full w-full max-w-2xl space-y-4 overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
        <h3 id="role-form-title" className="text-xl font-bold text-slate-900">{selectedRole.id ? `Edit ${selectedRole.name}` : 'Create role'}</h3>
        <Field label="Role name"><input required disabled={data?.roles.find((role) => role.id === selectedRole.id)?.is_system} value={selectedRole.name} onChange={(event) => setSelectedRole({ ...selectedRole, name: event.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 disabled:bg-slate-100" /></Field>
        <Field label="Description"><input value={selectedRole.description} onChange={(event) => setSelectedRole({ ...selectedRole, description: event.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2" /></Field>
        <fieldset><legend className="mb-2 text-sm font-semibold text-slate-700">Permissions</legend><div className="grid max-h-64 gap-2 overflow-y-auto rounded-lg border border-slate-200 p-3 sm:grid-cols-2">{data?.permissions.map((permission) => <label key={permission.id} className="flex items-start gap-2 rounded px-2 py-1.5 text-sm hover:bg-blue-50"><input type="checkbox" checked={selectedRole.permission_ids.includes(permission.id)} onChange={(event) => setSelectedRole({ ...selectedRole, permission_ids: event.target.checked ? [...selectedRole.permission_ids, permission.id] : selectedRole.permission_ids.filter((id) => id !== permission.id) })} className="mt-0.5" /><span className="font-medium text-slate-800">{permissionLabel(permission.name)}</span></label>)}</div></fieldset>
        <div className="flex justify-end gap-2"><ActionButton icon="cancel" onClick={() => setSelectedRole(null)}>Cancel</ActionButton><ActionButton type="submit" icon="save" variant="primary" disabled={saving}>{saving ? 'Saving...' : 'Save role'}</ActionButton></div>
      </form></div>}

      {permissionForm && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 px-4 py-6" role="dialog" aria-modal="true" aria-labelledby="permission-form-title"><form onSubmit={(event) => void savePermission(event)} className="w-full max-w-lg space-y-4 rounded-xl bg-white p-6 shadow-xl">
        <h3 id="permission-form-title" className="text-xl font-bold text-slate-900">{permissionForm.id ? 'Edit permission' : 'Add permission'}</h3>
        <Field label="Permission name"><input required disabled={!!permissionForm.key && builtInPermissionKeys.has(permissionForm.key)} maxLength={125} value={permissionForm.name} onChange={(event) => setPermissionForm({ ...permissionForm, name: event.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 disabled:bg-slate-100" placeholder="New Permission" /></Field>
        {!permissionForm.id && <p className="-mt-2 text-xs text-slate-500">The permission name is converted into the internal key used for access checks.</p>}
        <div className="flex justify-end gap-2"><ActionButton icon="cancel" onClick={() => setPermissionForm(null)}>Cancel</ActionButton><ActionButton type="submit" icon="save" variant="primary" disabled={saving}>{saving ? 'Saving...' : 'Save permission'}</ActionButton></div>
      </form></div>}
    </section>
  )
}
