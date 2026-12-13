import { Link, useNavigate } from 'react-router-dom'
import { Inbox } from 'lucide-react'
import { Avatar, CategoryIcon, EmptyState, PriorityBadge, StatusBadge } from './ui'
import { timeAgo } from '../utils/format'

// Ticket table on desktop, stacked cards on phones.
// `renderAction(ticket)` adds an extra last column (e.g. the admin's quick-assign control).
export default function TicketList({ tickets, showRequester = true, showAssignee = true, empty, renderAction, bare = false }) {
  const navigate = useNavigate()
  if (!tickets.length) {
    return (
      <div className={bare ? '' : 'card'}>
        <EmptyState icon={Inbox} title={empty?.title || 'No tickets here'} text={empty?.text} action={empty?.action} />
      </div>
    )
  }

  return (
    <div className={bare ? 'overflow-x-auto' : 'card overflow-x-auto'}>
      <table className="w-full text-sm">
        <thead className="hidden border-b border-line bg-page/60 text-left text-xs font-semibold text-muted md:table-header-group">
          <tr>
            <th className="py-3 pl-5 pr-3 font-semibold">Ticket</th>
            {showRequester && <th className="hidden px-3 py-3 font-semibold xl:table-cell">Requester</th>}
            <th className="px-3 py-3 font-semibold">Priority</th>
            <th className="px-3 py-3 font-semibold">Status</th>
            {showAssignee && <th className="px-3 py-3 font-semibold">Assignee</th>}
            <th className={`px-3 py-3 font-semibold ${renderAction ? 'hidden xl:table-cell' : ''}`}>Updated</th>
            {renderAction && <th className="py-3 pl-3 pr-5"><span className="sr-only">Actions</span></th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-line-soft">
          {tickets.map((t) => (
            <tr key={t._id} onClick={() => navigate(`/tickets/${t._id}`)}
              className="group relative flex cursor-pointer flex-col gap-2 px-4 py-4 hover:bg-page/60 md:table-row md:p-0">
              <td className="py-0 md:py-3.5 md:pl-5 md:pr-3">
                <Link to={`/tickets/${t._id}`} onClick={(e) => e.stopPropagation()} className="flex min-w-0 items-start gap-3">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-page text-muted">
                    <CategoryIcon name={t.category?.name} size={17} />
                  </span>
                  <span className="min-w-0">
                    <span className="block max-w-[14rem] truncate font-semibold text-ink group-hover:text-primary xl:max-w-[22rem] 2xl:max-w-[28rem]">{t.title}</span>
                    <span className="block text-xs text-muted">{t.ticketNumber} · {t.category?.name}</span>
                  </span>
                </Link>
              </td>
              {showRequester && (
                <td className="hidden px-3 py-3.5 xl:table-cell">
                  {t.createdBy && <span className="flex items-center gap-2"><Avatar name={t.createdBy.name} size="xs" /><span className="truncate">{t.createdBy.name}</span></span>}
                </td>
              )}
              <td className="inline-flex items-center gap-3 md:table-cell md:px-3 md:py-3.5">
                <PriorityBadge priority={t.priority} />
                <span className="md:hidden"><StatusBadge status={t.status} /></span>
              </td>
              <td className="hidden px-3 py-3.5 md:table-cell"><StatusBadge status={t.status} /></td>
              {showAssignee && (
                <td className="hidden px-3 py-3.5 md:table-cell">
                  {t.assignedTo
                    ? <span className="flex items-center gap-2"><Avatar name={t.assignedTo.name} size="xs" /><span className="truncate">{t.assignedTo.name}</span></span>
                    : <span className="rounded-md bg-p-high/10 px-2 py-0.5 text-xs font-semibold text-[#b4630f]">Unassigned</span>}
                </td>
              )}
              <td className={`text-xs text-muted md:px-3 md:py-3.5 md:text-sm ${renderAction ? 'md:hidden xl:table-cell' : ''}`}>{timeAgo(t.updatedAt)}</td>
              {renderAction && <td className="md:py-3 md:pl-3 md:pr-5" onClick={(e) => e.stopPropagation()}>{renderAction(t)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
