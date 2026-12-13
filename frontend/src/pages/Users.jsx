import { useCallback, useEffect, useState } from 'react'
import { Search, UserPlus, Users as UsersIcon } from 'lucide-react'
import { lookupApi, userApi } from '../api/services'
import { errorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import Alert from '../components/Alert'
import Spinner from '../components/Spinner'
import { Avatar, EmptyState, Modal, PageHeader, RoleBadge, Tabs } from '../components/ui'
import { ROLE_LABELS, formatDate } from '../utils/format'

const EMPTY = { name: '', email: '', password: '', role: 'employee', department: '' }

export default function Users() {
  const { user: me } = useAuth()
  const toast = useToast()
  const [users, setUsers] = useState(null)
  const [departments, setDepartments] = useState([])
  const [role, setRole] = useState('')
  const [search, setSearch] = useState('')
  const [form, setForm] = useState(null) // null = closed
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const load = useCallback(() => {
    const params = {}
    if (search) params.search = search
    return userApi.list(params).then(setUsers).catch((e) => toast.error(errorMessage(e)))
  }, [search, toast])

  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t) }, [load])
  useEffect(() => { lookupApi.departments().then(setDepartments).catch(() => {}) }, [])

  const close = useCallback(() => setForm(null), [])

  const save = async (e) => {
    e.preventDefault()
    setFormError('')
    setSaving(true)
    const payload = { name: form.name, email: form.email, role: form.role, department: form.department || '' }
    if (form.password) payload.password = form.password
    try {
      if (form._id) {
        await userApi.update(form._id, payload)
        toast.success(`${form.name} updated`)
      } else {
        await userApi.create({ ...payload, department: payload.department || undefined })
        toast.success(`Account created for ${form.name}. Share the password with them securely.`)
      }
      setForm(null)
      load()
    } catch (err) {
      setFormError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const toggleActive = async (u) => {
    try {
      await userApi.update(u._id, { isActive: !u.isActive })
      toast.success(u.isActive ? `${u.name} disabled. They can no longer sign in.` : `${u.name} enabled`)
      load()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const shown = users ? users.filter((u) => !role || u.role === role) : []
  const count = (r) => (users ? users.filter((u) => !r || u.role === r).length : undefined)

  return (
    <>
      <PageHeader title="Users" subtitle="Create accounts and control who can do what."
        actions={<button type="button" className="btn-primary" onClick={() => { setFormError(''); setForm({ ...EMPTY }) }}><UserPlus size={17} /> Add user</button>} />

      <div className="card overflow-hidden">
        <div className="px-5">
          <Tabs value={role} onChange={setRole} tabs={[
            { value: '', label: 'Everyone', count: count('') },
            { value: 'employee', label: 'Employees', count: count('employee') },
            { value: 'agent', label: 'IT agents', count: count('agent') },
            { value: 'admin', label: 'Admins', count: count('admin') },
          ]} />
          <div className="relative max-w-sm py-4">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
            <input type="search" placeholder="Search by name or email" className="field-input py-2 pl-9"
              value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search users" />
          </div>
        </div>

        {!users ? <Spinner /> : shown.length === 0 ? (
          <EmptyState icon={UsersIcon} title="No users match" text="Try another search or role." />
        ) : (
          <div className="overflow-x-auto border-t border-line">
            <table className="w-full text-sm">
              <thead className="bg-page/60 text-left text-xs font-semibold text-muted">
                <tr>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-3 py-3">Role</th>
                  <th className="px-3 py-3">Department</th>
                  <th className="px-3 py-3">Added</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-5 py-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {shown.map((u) => (
                  <tr key={u._id} className="hover:bg-page/50">
                    <td className="px-5 py-3">
                      <div className={`flex items-center gap-3 ${u.isActive ? '' : 'opacity-55'}`}>
                        <Avatar name={u.name} size="md" />
                        <div className="min-w-0">
                          <div className="font-semibold">{u.name}{u._id === me._id && <span className="ml-2 text-xs font-normal text-muted">(you)</span>}</div>
                          <div className="text-xs text-muted">{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3"><RoleBadge role={u.role} /></td>
                    <td className="px-3 py-3 text-muted">{u.department?.name || '—'}</td>
                    <td className="px-3 py-3 text-muted">{formatDate(u.createdAt)}</td>
                    <td className="px-3 py-3">
                      <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${u.isActive ? 'text-success' : 'text-faint'}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${u.isActive ? 'bg-success' : 'bg-faint'}`} />{u.isActive ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      <button type="button" className="btn-ghost btn-sm"
                        onClick={() => { setFormError(''); setForm({ _id: u._id, name: u.name, email: u.email, password: '', role: u.role, department: u.department?._id || '' }) }}>
                        Edit
                      </button>
                      {u._id !== me._id && (
                        <button type="button" className={`btn-sm btn ${u.isActive ? 'text-p-critical hover:bg-p-critical/5' : 'text-primary hover:bg-primary-soft'}`} onClick={() => toggleActive(u)}>
                          {u.isActive ? 'Disable' : 'Enable'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={Boolean(form)} onClose={close} title={form?._id ? `Edit ${form.name}` : 'Add a user'}
        footer={<>
          <button type="button" className="btn-secondary" onClick={close}>Cancel</button>
          <button type="submit" form="user-form" className="btn-primary" disabled={saving}>{form?._id ? 'Save changes' : 'Create user'}</button>
        </>}>
        {form && (
          <form id="user-form" onSubmit={save} className="space-y-4">
            <Alert>{formError}</Alert>
            <div>
              <label htmlFor="u-name" className="field-label">Full name</label>
              <input id="u-name" className="field-input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label htmlFor="u-email" className="field-label">Email</label>
              <input id="u-email" type="email" className="field-input" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="u-role" className="field-label">Role</label>
                <select id="u-role" className="field-input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} disabled={form._id === me._id}>
                  {Object.entries(ROLE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="u-dept" className="field-label">Department</label>
                <select id="u-dept" className="field-input" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}>
                  <option value="">None</option>
                  {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="u-pass" className="field-label">{form._id ? 'New password' : 'Temporary password'}</label>
              <input id="u-pass" type="password" autoComplete="new-password" className="field-input" minLength={8}
                required={!form._id} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder={form._id ? 'Leave empty to keep the current one' : 'At least 8 characters'} />
            </div>
          </form>
        )}
      </Modal>
    </>
  )
}
