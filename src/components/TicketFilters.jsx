import { useEffect, useRef, useState } from 'react'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import { PRIORITIES, STATUSES } from '../utils/format'

// Search + filter bar. Values live in the URL so filters survive refresh and can be shared.
export default function TicketFilters({ params, setParams, categories = [], agents = [], showAssignee = false }) {
  const [search, setSearch] = useState(params.get('search') || '')
  const latest = useRef(params)
  useEffect(() => { latest.current = params }, [params])

  // Keep the box in sync when the search changes from outside (e.g. the top bar).
  const urlSearch = params.get('search') || ''
  const [lastUrlSearch, setLastUrlSearch] = useState(urlSearch)
  if (urlSearch !== lastUrlSearch) {
    setLastUrlSearch(urlSearch)
    setSearch(urlSearch)
  }

  function update(changes) {
    const next = new URLSearchParams(latest.current)
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)))
    next.delete('page')
    setParams(next)
  }

  // Debounce typing in the search box.
  useEffect(() => {
    const id = setTimeout(() => {
      if ((latest.current.get('search') || '') !== search) update({ search })
    }, 350)
    return () => clearTimeout(id)
  }, [search]) // eslint-disable-line react-hooks/exhaustive-deps

  const select = (key, label, options) => (
    <select aria-label={label} className="field-input w-auto min-w-36 py-2" value={params.get(key) || ''} onChange={(e) => update({ [key]: e.target.value })}>
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  )

  const hasFilters = ['search', 'status', 'priority', 'category', 'assignedTo'].some((k) => params.get(k))

  return (
    <div className="flex flex-wrap items-center gap-2.5 py-4">
      <div className="relative min-w-56 flex-1">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
        <input type="search" className="field-input py-2 pl-9" placeholder="Search by title or ticket number" aria-label="Search tickets"
          value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <SlidersHorizontal size={16} className="hidden text-faint sm:block" aria-hidden />
      {select('status', 'Status', [['', 'Any status'], ['Open,In Progress,Pending', 'All active'], ...STATUSES.map((s) => [s, s])])}
      {select('priority', 'Priority', [['', 'Any priority'], ...PRIORITIES.map((p) => [p, p])])}
      {categories.length > 0 && select('category', 'Category', [['', 'Any category'], ...categories.map((c) => [c._id, c.name])])}
      {showAssignee && agents.length > 0 && select('assignedTo', 'Assignee', [['', 'Any assignee'], ...agents.map((a) => [a._id, a.name])])}
      {select('sort', 'Sort', [['', 'Newest first'], ['priority', 'Most urgent'], ['updated', 'Recently updated'], ['oldest', 'Oldest first']])}
      {hasFilters && (
        <button type="button" className="btn-ghost btn-sm" onClick={() => {
          const next = new URLSearchParams()
          if (params.get('view')) next.set('view', params.get('view'))
          setSearch('')
          setParams(next)
        }}>
          <X size={15} /> Clear
        </button>
      )}
    </div>
  )
}
