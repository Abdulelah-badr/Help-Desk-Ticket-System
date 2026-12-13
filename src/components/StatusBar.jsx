import { Link } from 'react-router-dom'
import { STATUSES, STATUS_COLORS } from '../utils/format'

// One horizontal bar split by status: the whole queue at a glance.
export default function StatusBar({ byStatus, linkBase, title = 'Tickets by status' }) {
  const total = STATUSES.reduce((s, k) => s + (byStatus?.[k] || 0), 0)

  return (
    <section className="card p-5">
      <div className="flex items-baseline justify-between">
        <h2 className="card-title">{title}</h2>
        <span className="text-sm text-muted">{total} total</span>
      </div>

      <div className="mt-4 flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-page" aria-hidden>
        {total > 0 && STATUSES.map((s) => byStatus[s] > 0 && (
          <div key={s} className="first:rounded-l-full last:rounded-r-full" style={{ width: `${(byStatus[s] / total) * 100}%`, background: STATUS_COLORS[s] }} />
        ))}
      </div>

      <ul className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {STATUSES.map((s) => {
          const body = (
            <>
              <span className="flex items-center gap-2 text-xs font-medium text-muted">
                <span className="h-2 w-2 rounded-full" style={{ background: STATUS_COLORS[s] }} />{s}
              </span>
              <span className="mt-1 text-2xl font-bold tracking-tight">{byStatus?.[s] || 0}</span>
            </>
          )
          return (
            <li key={s}>
              {linkBase
                ? <Link to={`${linkBase}${linkBase.includes('?') ? '&' : '?'}status=${encodeURIComponent(s)}`} className="flex flex-col rounded-lg p-2.5 hover:bg-page">{body}</Link>
                : <div className="flex flex-col p-2.5">{body}</div>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
