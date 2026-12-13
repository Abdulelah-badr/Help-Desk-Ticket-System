import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, BellOff } from 'lucide-react'
import { notificationApi } from '../api/services'
import { timeAgo } from '../utils/format'

const POLL_MS = 30000

export default function NotificationBell() {
  const [data, setData] = useState({ notifications: [], unreadCount: 0 })
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const navigate = useNavigate()

  const load = useCallback(() => notificationApi.list().then(setData).catch(() => {}), [])

  useEffect(() => {
    load()
    const id = setInterval(load, POLL_MS)
    return () => clearInterval(id)
  }, [load])

  useEffect(() => {
    if (!open) return undefined
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    const esc = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc) }
  }, [open])

  const openNotification = async (n) => {
    if (!n.isRead) await notificationApi.read(n._id).catch(() => {})
    setOpen(false)
    load()
    if (n.ticketId) navigate(`/tickets/${n.ticketId._id || n.ticketId}`)
  }

  const markAll = async () => {
    await notificationApi.readAll().catch(() => {})
    load()
  }

  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}
        aria-label={`Notifications, ${data.unreadCount} unread`}
        className="relative rounded-lg p-2 text-muted hover:bg-page hover:text-ink">
        <Bell size={20} />
        {data.unreadCount > 0 && (
          <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-p-critical px-1 text-[10px] font-bold text-white ring-2 ring-surface">
            {data.unreadCount > 9 ? '9+' : data.unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-30 mt-2 w-[min(23rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-line bg-surface shadow-(--shadow-pop)">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <span className="font-semibold">Notifications</span>
            {data.unreadCount > 0 && (
              <button type="button" className="text-sm font-medium text-primary hover:underline" onClick={markAll}>Mark all as read</button>
            )}
          </div>
          <ul className="max-h-[26rem] overflow-y-auto">
            {data.notifications.length === 0 && (
              <li className="flex flex-col items-center px-4 py-10 text-center text-sm text-muted">
                <BellOff size={22} className="mb-2 text-faint" /> You're all caught up.
              </li>
            )}
            {data.notifications.map((n) => (
              <li key={n._id} className="border-b border-line-soft last:border-0">
                <button type="button" onClick={() => openNotification(n)}
                  className={`flex w-full gap-3 px-4 py-3 text-left hover:bg-page ${n.isRead ? '' : 'bg-primary-soft/50'}`}>
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.isRead ? 'bg-transparent' : 'bg-primary'}`} />
                  <span className="min-w-0">
                    <span className={`block text-sm ${n.isRead ? 'text-muted' : 'font-medium text-ink'}`}>{n.message}</span>
                    <span className="text-xs text-faint">{timeAgo(n.createdAt)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
