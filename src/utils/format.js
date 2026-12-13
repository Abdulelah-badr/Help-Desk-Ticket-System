export const PRIORITIES = ['Critical', 'High', 'Medium', 'Low']
export const STATUSES = ['Open', 'In Progress', 'Pending', 'Resolved', 'Closed']

export const ROLE_LABELS = { employee: 'Employee', agent: 'IT Support Agent', admin: 'Administrator' }

export const PRIORITY_COLORS = {
  Critical: 'var(--color-p-critical)',
  High: 'var(--color-p-high)',
  Medium: 'var(--color-p-medium)',
  Low: 'var(--color-p-low)',
}

export const STATUS_COLORS = {
  Open: '#3557e6',
  'In Progress': '#7c4ddb',
  Pending: '#d68a00',
  Resolved: '#23966f',
  Closed: '#8a94a6',
}

export const STATUS_STYLES = {
  Open: { bg: '#eef2fe', text: '#2643c4', dot: '#3557e6' },
  'In Progress': { bg: '#f3edfd', text: '#6a3fc9', dot: '#7c4ddb' },
  Pending: { bg: '#fdf4e3', text: '#a36a00', dot: '#d68a00' },
  Resolved: { bg: '#e6f5ef', text: '#1b7a5a', dot: '#23966f' },
  Closed: { bg: '#f0f2f5', text: '#5f6b7e', dot: '#8a94a6' },
}

// Status changes an agent/admin can make from each status (mirrors the server).
export const STAFF_TRANSITIONS = {
  Open: ['In Progress', 'Pending', 'Resolved'],
  'In Progress': ['Pending', 'Resolved', 'Open'],
  Pending: ['In Progress', 'Resolved'],
  Resolved: ['In Progress', 'Closed'],
  Closed: [],
}

const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

export function timeAgo(date) {
  if (!date) return ''
  const diff = (new Date(date).getTime() - Date.now()) / 1000
  const abs = Math.abs(diff)
  if (abs < 60) return 'just now'
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour')
  if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), 'day')
  return formatDate(date)
}

export function formatDate(date, withTime = false) {
  if (!date) return '—'
  return new Date(date).toLocaleString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  })
}

export function formatHours(h) {
  if (h == null) return '—'
  if (h < 1) return `${Math.round(h * 60)} min`
  if (h < 48) return `${h.toFixed(1)} h`
  return `${(h / 24).toFixed(1)} days`
}

export function formatBytes(n) {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}

export const ALLOWED_EXTENSIONS = '.png,.jpg,.jpeg,.gif,.webp,.pdf,.txt,.log,.doc,.docx,.xls,.xlsx'
export const MAX_FILE_BYTES = 5 * 1024 * 1024
