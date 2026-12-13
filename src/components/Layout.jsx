import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3, ChevronDown, Headset, Inbox, LayoutDashboard, LogOut, Menu, Plus, Search, Settings2, Ticket, UserCheck, Users, X,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { ticketApi } from '../api/services'
import NotificationBell from './NotificationBell'
import { Avatar, RoleBadge } from './ui'

function navFor(role, stats) {
  const open = stats ? stats.byStatus.Open + stats.byStatus['In Progress'] + stats.byStatus.Pending : null
  if (role === 'employee') {
    return [{
      label: null,
      items: [
        { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { to: '/tickets', label: 'My tickets', icon: Ticket, count: open },
        { to: '/tickets/new', label: 'Report a problem', icon: Plus },
      ],
    }]
  }
  if (role === 'agent') {
    return [{
      label: null,
      items: [
        { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { to: '/tickets?view=mine', label: 'Assigned to me', icon: UserCheck, count: stats?.assignedToMe },
        { to: '/tickets?view=all', label: 'All tickets', icon: Inbox },
      ],
    }]
  }
  return [
    {
      label: null,
      items: [
        { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { to: '/tickets?view=unassigned', label: 'Needs assignment', icon: Inbox, count: stats?.unassigned, alert: true },
        { to: '/tickets?view=all', label: 'All tickets', icon: Ticket },
      ],
    },
    {
      label: 'Administration',
      items: [
        { to: '/reports', label: 'Reports', icon: BarChart3 },
        { to: '/admin/users', label: 'Users', icon: Users },
        { to: '/admin/settings', label: 'Categories & departments', icon: Settings2 },
      ],
    },
  ]
}

function isActive(location, to) {
  const [path, query] = to.split('?')
  if (location.pathname !== path) return false
  if (!query) return true
  const want = new URLSearchParams(query).get('view')
  return (new URLSearchParams(location.search).get('view') || 'all') === want
}

function UserMenu({ user, logout }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return undefined
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false) }
    const esc = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc) }
  }, [open])

  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Account menu"
        className="flex items-center gap-2 rounded-lg py-1 pl-1 pr-2 hover:bg-page">
        <Avatar name={user.name} size="sm" />
        <span className="hidden text-left leading-tight md:block">
          <span className="block text-sm font-semibold">{user.name}</span>
          <span className="block text-xs text-muted">{user.email}</span>
        </span>
        <ChevronDown size={16} className="text-faint" />
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 w-64 rounded-xl border border-line bg-surface p-2 shadow-(--shadow-pop)">
          <div className="flex items-center gap-3 px-2 py-2">
            <Avatar name={user.name} size="md" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{user.name}</p>
              <p className="truncate text-xs text-muted">{user.department?.name || user.email}</p>
            </div>
          </div>
          <div className="px-2 pb-2"><RoleBadge role={user.role} /></div>
          <div className="my-1 border-t border-line" />
          <button type="button" onClick={logout}
            className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-ink hover:bg-page">
            <LogOut size={16} className="text-muted" /> Sign out
          </button>
        </div>
      )}
    </div>
  )
}

export default function Layout() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [stats, setStats] = useState(null)
  const [query, setQuery] = useState('')

  // Refresh sidebar counts whenever the page changes.
  useEffect(() => {
    ticketApi.stats().then(setStats).catch(() => {})
  }, [location.pathname, location.search])

  const [lastPath, setLastPath] = useState(location.pathname + location.search)
  if (lastPath !== location.pathname + location.search) {
    setLastPath(location.pathname + location.search)
    setMenuOpen(false)
  }

  const search = (e) => {
    e.preventDefault()
    const q = query.trim()
    navigate(q ? `/tickets?view=all&search=${encodeURIComponent(q)}` : '/tickets')
    setQuery('')
  }

  const sections = navFor(user.role, stats)

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[16.5rem_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-surface focus:p-2">
        Skip to content
      </a>

      <aside className={`fixed inset-y-0 left-0 z-40 flex w-[16.5rem] flex-col border-r border-line bg-surface transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${menuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex h-16 items-center justify-between px-5">
          <Link to="/dashboard" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white shadow-sm"><Headset size={19} strokeWidth={2.2} /></span>
            <span className="leading-tight">
              <span className="block text-[15px] font-bold">Smart IT</span>
              <span className="block text-xs text-muted">Help Desk</span>
            </span>
          </Link>
          <button type="button" className="rounded-lg p-1.5 text-muted hover:bg-page lg:hidden" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={18} /></button>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4" aria-label="Main">
          {sections.map((sec, i) => (
            <div key={sec.label || i}>
              {sec.label && <p className="mb-2 px-3 text-xs font-semibold text-faint">{sec.label}</p>}
              <ul className="space-y-0.5">
                {sec.items.map(({ to, label, icon: Icon, count, alert }) => {
                  const active = isActive(location, to)
                  return (
                    <li key={to}>
                      <NavLink to={to}
                        className={`group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${active ? 'bg-primary-soft text-primary' : 'text-muted hover:bg-page hover:text-ink'}`}>
                        <Icon size={18} strokeWidth={2} className={active ? 'text-primary' : 'text-faint group-hover:text-muted'} />
                        <span className="flex-1">{label}</span>
                        {count > 0 && (
                          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${alert ? 'bg-p-high/15 text-[#b4630f]' : active ? 'bg-primary text-white' : 'bg-page text-muted'}`}>{count}</span>
                        )}
                      </NavLink>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="m-3 rounded-xl bg-page p-3">
          <p className="text-xs font-semibold text-ink">Need help fast?</p>
          <p className="mt-0.5 text-xs text-muted">For outages call the IT hotline at ext. 4000.</p>
        </div>
      </aside>
      {menuOpen && <button type="button" aria-label="Close menu" className="fixed inset-0 z-30 bg-ink/30 lg:hidden" onClick={() => setMenuOpen(false)} />}

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line bg-surface/95 px-4 backdrop-blur sm:px-6">
          <button type="button" className="rounded-lg p-2 text-muted hover:bg-page lg:hidden" onClick={() => setMenuOpen(true)} aria-label="Open menu">
            <Menu size={20} />
          </button>
          <form onSubmit={search} className="relative max-w-md flex-1" role="search">
            <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search tickets"
              placeholder="Search tickets by title or number…"
              className="w-full rounded-lg border border-transparent bg-page py-2 pl-9 pr-3 text-sm placeholder:text-faint focus:border-primary focus:bg-surface focus:outline-none focus:ring-4 focus:ring-primary/10" />
          </form>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            {user.role !== 'agent' && (
              <Link to="/tickets/new" className="btn-primary btn-sm hidden sm:inline-flex"><Plus size={16} /> New ticket</Link>
            )}
            <NotificationBell />
            <UserMenu user={user} logout={logout} />
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-7 sm:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
