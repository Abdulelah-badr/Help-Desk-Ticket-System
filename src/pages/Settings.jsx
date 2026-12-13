import { useCallback, useEffect, useState } from 'react'
import { Building2, Eye, EyeOff, Pencil, Plus, Tags } from 'lucide-react'
import { lookupApi } from '../api/services'
import { errorMessage } from '../api/client'
import { useToast } from '../context/ToastContext'
import Spinner from '../components/Spinner'
import { CategoryIcon, PageHeader } from '../components/ui'

function LookupManager({ title, help, icon: Icon, load, create, update, withIcons }) {
  const toast = useToast()
  const [items, setItems] = useState(null)
  const [name, setName] = useState('')
  const [editing, setEditing] = useState(null) // { _id, name }

  const refresh = useCallback(() => load().then(setItems).catch((e) => toast.error(errorMessage(e))), [load, toast])
  useEffect(() => { refresh() }, [refresh])

  const act = async (fn, msg) => {
    try { await fn(); await refresh(); if (msg) toast.success(msg); return true } catch (e) { toast.error(errorMessage(e)); return false }
  }

  return (
    <section className="card overflow-hidden">
      <div className="flex items-start gap-3 border-b border-line p-5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary"><Icon size={19} /></span>
        <div>
          <h2 className="card-title">{title}</h2>
          <p className="text-sm text-muted">{help}</p>
        </div>
      </div>

      <form className="flex gap-2 p-5 pb-3" onSubmit={async (e) => { e.preventDefault(); if (await act(() => create({ name }), `${name} added`)) setName('') }}>
        <label htmlFor={`new-${title}`} className="sr-only">New {title.toLowerCase()} name</label>
        <input id={`new-${title}`} className="field-input py-2" placeholder="Add a new one…" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
        <button type="submit" className="btn-primary btn-sm shrink-0" disabled={!name.trim()}><Plus size={15} /> Add</button>
      </form>

      {!items ? <Spinner /> : (
        <ul className="divide-y divide-line-soft px-5 pb-3">
          {items.map((it) => (
            <li key={it._id} className="flex items-center gap-3 py-2.5 text-sm">
              {editing?._id === it._id ? (
                <form className="flex flex-1 gap-2" onSubmit={async (e) => { e.preventDefault(); if (await act(() => update(it._id, { name: editing.name }), 'Renamed')) setEditing(null) }}>
                  <input aria-label="Name" className="field-input py-1.5" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} autoFocus />
                  <button type="submit" className="btn-primary btn-sm">Save</button>
                  <button type="button" className="btn-ghost btn-sm" onClick={() => setEditing(null)}>Cancel</button>
                </form>
              ) : (
                <>
                  {withIcons && <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-page text-muted"><CategoryIcon name={it.name} size={16} /></span>}
                  <span className={`flex-1 font-medium ${it.isActive ? '' : 'text-faint line-through'}`}>{it.name}</span>
                  {!it.isActive && <span className="rounded-md bg-page px-2 py-0.5 text-xs font-semibold text-muted">Hidden</span>}
                  <button type="button" className="rounded-md p-1.5 text-faint hover:bg-page hover:text-ink" aria-label={`Rename ${it.name}`}
                    onClick={() => setEditing({ _id: it._id, name: it.name })}><Pencil size={15} /></button>
                  <button type="button" className="rounded-md p-1.5 text-faint hover:bg-page hover:text-ink" aria-label={it.isActive ? `Hide ${it.name}` : `Show ${it.name}`}
                    title={it.isActive ? 'Hide' : 'Show'}
                    onClick={() => act(() => update(it._id, { isActive: !it.isActive }), it.isActive ? `${it.name} hidden` : `${it.name} shown`)}>
                    {it.isActive ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </>
              )}
            </li>
          ))}
          {items.length === 0 && <li className="py-6 text-center text-sm text-muted">Nothing here yet. Add the first one above.</li>}
        </ul>
      )}
    </section>
  )
}

export default function Settings() {
  return (
    <>
      <PageHeader title="Categories & departments" subtitle="The lists people choose from across the help desk." />
      <div className="grid gap-6 xl:grid-cols-2">
        <LookupManager title="Ticket categories" icon={Tags} withIcons
          help="Employees pick one when reporting a problem. Hidden ones stay on old tickets."
          load={lookupApi.categories} create={lookupApi.createCategory} update={lookupApi.updateCategory} />
        <LookupManager title="Departments" icon={Building2}
          help="Shown on user profiles."
          load={lookupApi.departments} create={lookupApi.createDepartment} update={lookupApi.updateDepartment} />
      </div>
    </>
  )
}
