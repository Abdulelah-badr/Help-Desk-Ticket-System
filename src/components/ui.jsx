import { useEffect } from 'react'
import {
  AppWindow, CircleHelp, Flag, KeyRound, Mail, Monitor, Printer, Tag, Wifi, X,
} from 'lucide-react'
import { PRIORITY_COLORS, STATUS_STYLES } from '../utils/format'

// ---------- Avatar ----------
const AVATAR_COLORS = ['#3557e6', '#7c4ddb', '#d9467a', '#23966f', '#d68a00', '#0e8bb8', '#c2532d', '#5a6acf']

function colorFor(name = '') {
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return AVATAR_COLORS[h % AVATAR_COLORS.length]
}

function initials(name = '') {
  return name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || '?'
}

const AVATAR_SIZES = { xs: 'h-6 w-6 text-[10px]', sm: 'h-8 w-8 text-xs', md: 'h-9 w-9 text-sm', lg: 'h-11 w-11 text-base' }

export function Avatar({ name, size = 'sm', className = '' }) {
  const color = colorFor(name)
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${AVATAR_SIZES[size]} ${className}`}
      style={{ background: `color-mix(in srgb, ${color} 14%, white)`, color }}
      aria-hidden
    >
      {initials(name)}
    </span>
  )
}

export function Person({ user, size = 'xs', sub }) {
  if (!user) return null
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <Avatar name={user.name} size={size} />
      <span className="min-w-0">
        <span className="block truncate text-sm text-ink">{user.name}</span>
        {sub && <span className="block truncate text-xs text-muted">{sub}</span>}
      </span>
    </span>
  )
}

// ---------- Badges ----------
export function StatusBadge({ status }) {
  const s = STATUS_STYLES[status]
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold"
      style={{ color: s.text, background: s.bg }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.dot }} />
      {status}
    </span>
  )
}

export function PriorityBadge({ priority, compact = false }) {
  const color = PRIORITY_COLORS[priority]
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-medium text-ink">
      <Flag size={14} strokeWidth={2.4} style={{ color }} fill={priority === 'Critical' ? color : 'none'} aria-hidden />
      {!compact && priority}
    </span>
  )
}

const CATEGORY_ICONS = {
  hardware: Monitor, software: AppWindow, network: Wifi, email: Mail,
  'access & accounts': KeyRound, printer: Printer, other: CircleHelp,
}

export function CategoryIcon({ name, size = 16, className = '' }) {
  const Icon = CATEGORY_ICONS[(name || '').toLowerCase()] || Tag
  return <Icon size={size} className={className} aria-hidden />
}

export function RoleBadge({ role }) {
  const styles = {
    admin: 'bg-[#f3edfd] text-[#6a3fc9]',
    agent: 'bg-primary-soft text-primary',
    employee: 'bg-page text-muted',
  }
  const labels = { admin: 'Admin', agent: 'IT agent', employee: 'Employee' }
  return <span className={`inline-flex rounded-md px-2 py-0.5 text-xs font-semibold ${styles[role]}`}>{labels[role]}</span>
}

// ---------- Layout pieces ----------
export function PageHeader({ title, subtitle, actions, children }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {children}
        <h1 className="text-[26px] font-bold tracking-tight text-ink">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function KpiCard({ icon: Icon, label, value, hint, tone = '#3557e6', onClick }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag type={onClick ? 'button' : undefined} onClick={onClick}
      className={`card flex flex-col items-start gap-3 p-4 text-left sm:flex-row sm:gap-4 sm:p-5 ${onClick ? 'transition-colors hover:border-primary/40' : ''}`}>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
        style={{ background: `color-mix(in srgb, ${tone} 11%, white)`, color: tone }}>
        <Icon size={20} strokeWidth={2.2} />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-medium text-muted">{label}</span>
        <span className="mt-0.5 block text-[26px] font-bold leading-tight tracking-tight text-ink">{value}</span>
        {hint && <span className="mt-0.5 block text-xs text-faint">{hint}</span>}
      </span>
    </Tag>
  )
}

export function EmptyState({ icon: Icon, title, text, action }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
        <Icon size={26} />
      </span>
      <p className="mt-4 font-semibold text-ink">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-muted">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function Modal({ open, title, onClose, children, footer }) {
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close" className="absolute inset-0 bg-ink/40" onClick={onClose} />
      <div className="relative w-full max-w-lg rounded-2xl bg-surface shadow-(--shadow-pop)">
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" className="rounded-lg p-1.5 text-muted hover:bg-page" onClick={onClose} aria-label="Close dialog"><X size={18} /></button>
        </div>
        <div className="px-6 py-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line bg-page/50 px-6 py-4 rounded-b-2xl">{footer}</div>}
      </div>
    </div>
  )
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="flex gap-1 overflow-x-auto border-b border-line" role="tablist">
      {tabs.map((t) => (
        <button key={t.value} type="button" role="tab" aria-selected={value === t.value} onClick={() => onChange(t.value)}
          className={`-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors ${value === t.value ? 'border-primary text-primary' : 'border-transparent text-muted hover:text-ink'}`}>
          {t.label}
          {t.count != null && (
            <span className={`rounded-full px-2 py-0.5 text-xs ${value === t.value ? 'bg-primary-soft text-primary' : 'bg-page text-muted'}`}>{t.count}</span>
          )}
        </button>
      ))}
    </div>
  )
}
