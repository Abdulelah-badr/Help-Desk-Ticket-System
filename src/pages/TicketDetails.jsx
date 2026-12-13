import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import {
  ArrowLeft, CalendarDays, CircleCheck, Download, FileText, Lock, MessageSquare, Paperclip, Pencil,
  RotateCcw, Send, Star, UserPlus,
} from 'lucide-react'
import { lookupApi, ticketApi, userApi } from '../api/services'
import { errorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import Alert from '../components/Alert'
import Spinner from '../components/Spinner'
import { Avatar, CategoryIcon, PriorityBadge, StatusBadge } from '../components/ui'
import {
  PRIORITIES, STAFF_TRANSITIONS, ALLOWED_EXTENSIONS, MAX_FILE_BYTES, formatBytes, formatDate, timeAgo,
} from '../utils/format'

const sameId = (a, b) => a && b && String(a._id || a) === String(b._id || b)

export default function TicketDetails() {
  const { id } = useParams()
  const location = useLocation()
  const { user } = useAuth()
  const toast = useToast()
  const [data, setData] = useState(null)
  const [loadError, setLoadError] = useState('')
  const shownNotice = useRef(false)

  const load = useCallback(
    () => ticketApi.get(id).then((d) => { setData(d); setLoadError('') }).catch((e) => setLoadError(errorMessage(e, 'Could not load this ticket.'))),
    [id],
  )
  useEffect(() => { load() }, [load])

  // Message passed from the create page ("Ticket created").
  useEffect(() => {
    if (location.state?.notice && !shownNotice.current) {
      shownNotice.current = true
      toast.success(location.state.notice)
    }
  }, [location.state, toast])

  // Run an action, toast the result, refresh the ticket.
  const run = async (fn, successMsg) => {
    try {
      await fn()
      if (successMsg) toast.success(successMsg)
      await load()
      return true
    } catch (e) {
      toast.error(errorMessage(e))
      return false
    }
  }

  if (!data && loadError) {
    return (
      <div className="max-w-xl space-y-4">
        <Alert>{loadError}</Alert>
        <Link to="/tickets" className="btn-secondary"><ArrowLeft size={16} /> Back to tickets</Link>
      </div>
    )
  }
  if (!data) return <Spinner />

  const { ticket, comments, activity } = data
  const isOwner = sameId(ticket.createdBy, user._id)
  const isAdmin = user.role === 'admin'
  const isStaff = user.role === 'agent' || isAdmin
  const isAssignee = sameId(ticket.assignedTo, user._id)
  const canManage = isAdmin || (user.role === 'agent' && isAssignee)
  const canWork = isAdmin || isOwner || isAssignee // comment + upload
  const isClosed = ticket.status === 'Closed'
  const readOnlyAgent = user.role === 'agent' && !isAssignee && !isOwner

  return (
    <>
      <button type="button" onClick={() => (window.history.length > 1 ? window.history.back() : null)}
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
        <ArrowLeft size={16} /> Back
      </button>

      {/* Header */}
      <section className="card mb-6 p-6">
        <div className="flex flex-wrap items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <CategoryIcon name={ticket.category?.name} size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-muted">{ticket.ticketNumber} · {ticket.category?.name}</p>
            <h1 className="mt-0.5 break-words text-2xl font-bold tracking-tight">{ticket.title}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
              <span className="flex items-center gap-2"><Avatar name={ticket.createdBy?.name} size="xs" /> {ticket.createdBy?.name}</span>
              <span className="flex items-center gap-1.5"><CalendarDays size={15} /> {formatDate(ticket.createdAt, true)}</span>
              <span className="flex items-center gap-1.5"><MessageSquare size={15} /> {comments.length} message{comments.length === 1 ? '' : 's'}</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <PriorityBadge priority={ticket.priority} />
            <StatusBadge status={ticket.status} />
          </div>
        </div>
      </section>

      {readOnlyAgent && (
        <div className="mb-6">
          <Alert type="info">
            <span className="font-semibold">View only.</span>{' '}
            {ticket.assignedTo ? `This ticket is assigned to ${ticket.assignedTo.name}.` : 'This ticket is waiting for the admin to assign it.'}{' '}
            Only the assigned agent or an admin can update it.
          </Alert>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-6">
          <Description ticket={ticket} canEdit={isOwner && ticket.status === 'Open'} run={run} />

          {ticket.resolution && (
            <section className="card border-success/30 p-5">
              <h2 className="card-title flex items-center gap-2 text-success"><CircleCheck size={18} /> Resolution</h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink">{ticket.resolution}</p>
            </section>
          )}

          {isOwner && ticket.status === 'Resolved' && <ConfirmFix ticket={ticket} run={run} />}
          {isOwner && isClosed && !ticket.feedback && <RateOnly ticket={ticket} run={run} />}

          <Conversation ticket={ticket} comments={comments} isStaff={isStaff} canComment={canWork && !isClosed}
            readOnly={readOnlyAgent} run={run} />
          <History activity={activity} />
        </div>

        <aside className="space-y-6">
          <Properties ticket={ticket} />
          {isAdmin && !isClosed && <AssignPanel ticket={ticket} run={run} />}
          {canManage && !isClosed && <UpdatePanel key={ticket.updatedAt} ticket={ticket} run={run} />}
          <Files ticket={ticket} canUpload={canWork && !isClosed} run={run} />
          {ticket.feedback && (
            <section className="card p-5">
              <h2 className="card-title">Requester's rating</h2>
              <Stars value={ticket.feedback.rating} readOnly />
              {ticket.feedback.comment && <p className="mt-2 text-sm italic text-muted">"{ticket.feedback.comment}"</p>}
            </section>
          )}
        </aside>
      </div>
    </>
  )
}

function Description({ ticket, canEdit, run }) {
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(ticket.title)
  const [description, setDescription] = useState(ticket.description)

  const save = async (e) => {
    e.preventDefault()
    const ok = await run(() => ticketApi.update(ticket._id, { title, description }), 'Changes saved')
    if (ok) setEditing(false)
  }

  if (editing) {
    return (
      <form onSubmit={save} className="card space-y-4 p-5">
        <div>
          <label htmlFor="edit-title" className="field-label">Title</label>
          <input id="edit-title" className="field-input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={150} />
        </div>
        <div>
          <label htmlFor="edit-desc" className="field-label">Details</label>
          <textarea id="edit-desc" rows={6} className="field-input" value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={() => setEditing(false)}>Cancel</button>
          <button type="submit" className="btn-primary">Save changes</button>
        </div>
      </form>
    )
  }

  return (
    <section className="card p-5">
      <div className="flex items-center justify-between">
        <h2 className="card-title">Description</h2>
        {canEdit && (
          <button type="button" className="btn-ghost btn-sm" onClick={() => setEditing(true)}><Pencil size={14} /> Edit</button>
        )}
      </div>
      <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">{ticket.description}</p>
    </section>
  )
}

function Stars({ value, onChange, readOnly }) {
  return (
    <div className="mt-2 flex gap-1" role={readOnly ? 'img' : 'radiogroup'} aria-label={`${value || 0} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = n <= (value || 0)
        const star = <Star size={26} strokeWidth={1.6} className={filled ? 'fill-[#f2a516] text-[#f2a516]' : 'text-line'} />
        if (readOnly) return <span key={n}>{star}</span>
        return (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`}
            onClick={() => onChange(n)} className="rounded transition-transform hover:scale-110">
            {star}
          </button>
        )
      })}
    </div>
  )
}

function ConfirmFix({ ticket, run }) {
  const [mode, setMode] = useState('confirm')
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [reason, setReason] = useState('')

  return (
    <section className="card border-primary/30 p-5">
      <h2 className="card-title">Is the problem fixed?</h2>
      <p className="text-sm text-muted">IT marked this ticket as resolved. Let them know if it worked.</p>
      <div className="mt-4 inline-flex rounded-lg bg-page p-1">
        <button type="button" onClick={() => setMode('confirm')}
          className={`rounded-md px-4 py-1.5 text-sm font-semibold ${mode === 'confirm' ? 'bg-surface text-ink shadow-sm' : 'text-muted'}`}>Yes, it's fixed</button>
        <button type="button" onClick={() => setMode('reopen')}
          className={`rounded-md px-4 py-1.5 text-sm font-semibold ${mode === 'reopen' ? 'bg-surface text-ink shadow-sm' : 'text-muted'}`}>No, still broken</button>
      </div>

      {mode === 'confirm' ? (
        <form className="mt-4 space-y-3" onSubmit={(e) => { e.preventDefault(); run(() => ticketApi.feedback(ticket._id, rating, comment), 'Thanks! The ticket is closed') }}>
          <span className="field-label">Rate the support you got</span>
          <Stars value={rating} onChange={setRating} />
          <textarea rows={2} className="field-input" placeholder="Anything to add? (optional)" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} />
          <button type="submit" className="btn-primary" disabled={!rating}><CircleCheck size={17} /> Close ticket and send rating</button>
        </form>
      ) : (
        <form className="mt-4 space-y-3" onSubmit={(e) => { e.preventDefault(); run(() => ticketApi.reopen(ticket._id, reason), 'Ticket reopened. IT has been told') }}>
          <label htmlFor="reopen-reason" className="field-label">What is still wrong?</label>
          <textarea id="reopen-reason" rows={3} className="field-input" value={reason} onChange={(e) => setReason(e.target.value)} />
          <button type="submit" className="btn-primary" disabled={!reason.trim()}><RotateCcw size={16} /> Reopen ticket</button>
        </form>
      )}
    </section>
  )
}

function RateOnly({ ticket, run }) {
  const [rating, setRating] = useState(0)
  return (
    <section className="card p-5">
      <h2 className="card-title">Rate the support you got</h2>
      <Stars value={rating} onChange={setRating} />
      <button type="button" className="btn-primary mt-3" disabled={!rating}
        onClick={() => run(() => ticketApi.feedback(ticket._id, rating), 'Thanks for your rating')}>Send rating</button>
    </section>
  )
}

function Conversation({ ticket, comments, isStaff, canComment, readOnly, run }) {
  const [message, setMessage] = useState('')
  const [internal, setInternal] = useState(false)

  const send = async (e) => {
    e.preventDefault()
    // Clear the box as soon as the server accepts it, before the ticket reloads.
    await run(async () => {
      await ticketApi.comment(ticket._id, message.trim(), internal)
      setMessage('')
      setInternal(false)
    })
  }

  return (
    <section className="card">
      <div className="border-b border-line px-5 py-4">
        <h2 className="card-title">Conversation</h2>
      </div>
      <div className="space-y-5 px-5 py-5">
        {comments.length === 0 && (
          <p className="py-4 text-center text-sm text-muted">No messages yet.{canComment ? ' Start the conversation below.' : ''}</p>
        )}
        {comments.map((c) => {
          const fromStaff = c.userId?.role !== 'employee'
          return (
            <div key={c._id} className="flex gap-3">
              <Avatar name={c.userId?.name || '?'} size="md" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-sm font-semibold">{c.userId?.name || 'Deleted user'}</span>
                  {fromStaff && <span className="rounded bg-primary-soft px-1.5 py-0.5 text-[11px] font-semibold text-primary">IT support</span>}
                  <time className="text-xs text-faint" dateTime={c.createdAt} title={formatDate(c.createdAt, true)}>{timeAgo(c.createdAt)}</time>
                </div>
                <div className={`mt-1.5 rounded-xl rounded-tl-sm px-4 py-3 text-sm leading-relaxed ${c.isInternal ? 'border border-dashed border-warning/50 bg-[#fffaf0]' : fromStaff ? 'bg-primary-soft/60' : 'bg-page'}`}>
                  {c.isInternal && (
                    <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-[#a36a00]"><Lock size={12} /> Internal note, only IT can see this</p>
                  )}
                  <p className="whitespace-pre-wrap break-words">{c.message}</p>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {canComment ? (
        <form onSubmit={send} className="border-t border-line px-5 py-4">
          {isStaff && (
            <div className="mb-3 inline-flex rounded-lg bg-page p-1">
              <button type="button" onClick={() => setInternal(false)}
                className={`rounded-md px-3 py-1 text-xs font-semibold ${!internal ? 'bg-surface text-ink shadow-sm' : 'text-muted'}`}>Reply to requester</button>
              <button type="button" onClick={() => setInternal(true)}
                className={`flex items-center gap-1 rounded-md px-3 py-1 text-xs font-semibold ${internal ? 'bg-surface text-[#a36a00] shadow-sm' : 'text-muted'}`}><Lock size={12} /> Internal note</button>
            </div>
          )}
          <label htmlFor="comment" className="sr-only">Write a message</label>
          <textarea id="comment" rows={3} maxLength={3000}
            className={`field-input ${internal ? 'border-warning/50 bg-[#fffaf0]' : ''}`}
            placeholder={internal ? 'Note for the IT team. The requester won\'t see this.' : isStaff ? 'Write a reply to the requester…' : 'Add information or ask for an update…'}
            value={message} onChange={(e) => setMessage(e.target.value)} />
          <div className="mt-3 flex justify-end">
            <button type="submit" className="btn-primary" disabled={!message.trim()}>
              <Send size={16} /> {internal ? 'Add note' : 'Send'}
            </button>
          </div>
        </form>
      ) : (
        <p className="border-t border-line px-5 py-4 text-sm text-muted">
          {ticket.status === 'Closed' ? 'This ticket is closed. Report a new problem if you need more help.' : readOnly ? 'You can read this conversation but not reply.' : ''}
        </p>
      )}
    </section>
  )
}

function History({ activity }) {
  return (
    <section className="card p-5">
      <h2 className="card-title">Activity</h2>
      <ol className="mt-4">
        {activity.map((a, i) => (
          <li key={a._id} className="relative flex gap-3 pb-5 last:pb-0">
            {i < activity.length - 1 && <span className="absolute left-[11px] top-7 h-[calc(100%-1.5rem)] w-px bg-line" aria-hidden />}
            <Avatar name={a.performedBy?.name || 'System'} size="xs" />
            <div className="min-w-0">
              <p className="text-sm">
                <span className="font-semibold">{a.performedBy?.name || 'System'}</span>{' '}
                <span className="text-muted">{describe(a)}</span>
              </p>
              <time className="text-xs text-faint" dateTime={a.createdAt}>{formatDate(a.createdAt, true)}</time>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

function describe(a) {
  switch (a.action) {
    case 'Ticket created': return 'created the ticket'
    case 'Status changed': return `changed status from ${a.oldValue} to ${a.newValue}`
    case 'Priority changed': return `changed priority from ${a.oldValue} to ${a.newValue}`
    case 'Category changed': return `moved it to ${a.newValue}`
    case 'Assigned':
      if (a.newValue === a.performedBy?.name) return 'took the ticket'
      return a.oldValue && a.oldValue !== 'Unassigned' ? `reassigned it from ${a.oldValue} to ${a.newValue}` : `assigned it to ${a.newValue}`
    case 'Resolution updated': return 'updated the resolution'
    case 'Details edited': return `edited the ${a.newValue}`
    case 'Attachment added': return `attached ${a.newValue}`
    case 'Feedback submitted': return `rated the support ${a.newValue}`
    case 'Reopened': return 'reopened the ticket'
    default: return a.action.toLowerCase()
  }
}

function Properties({ ticket }) {
  const rows = [
    ['Status', <StatusBadge key="s" status={ticket.status} />],
    ['Priority', <PriorityBadge key="p" priority={ticket.priority} />],
    ['Category', <span key="c" className="inline-flex items-center gap-1.5"><CategoryIcon name={ticket.category?.name} size={15} className="text-muted" />{ticket.category?.name}</span>],
    ['Assignee', ticket.assignedTo
      ? <span key="a" className="inline-flex items-center gap-2"><Avatar name={ticket.assignedTo.name} size="xs" />{ticket.assignedTo.name}</span>
      : <span key="a" className="rounded-md bg-p-high/10 px-2 py-0.5 text-xs font-semibold text-[#b4630f]">Unassigned</span>],
    ['Requester', <span key="r" className="inline-flex items-center gap-2"><Avatar name={ticket.createdBy?.name} size="xs" />{ticket.createdBy?.name}</span>],
    ['Created', formatDate(ticket.createdAt, true)],
    ['First response', ticket.firstResponseAt ? formatDate(ticket.firstResponseAt, true) : 'Not yet'],
    ['Resolved', ticket.resolvedAt ? formatDate(ticket.resolvedAt, true) : '—'],
  ]
  return (
    <section className="card p-5">
      <h2 className="card-title">Details</h2>
      <dl className="mt-4 space-y-3.5 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-center justify-between gap-3">
            <dt className="text-muted">{k}</dt>
            <dd className="min-w-0 truncate text-right font-medium text-ink">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function AssignPanel({ ticket, run }) {
  const [agents, setAgents] = useState([])
  const [agentId, setAgentId] = useState(ticket.assignedTo?._id || '')

  useEffect(() => { userApi.agents().then(setAgents).catch(() => {}) }, [])

  return (
    <section className={`card p-5 ${ticket.assignedTo ? '' : 'border-p-high/40 bg-[#fffaf3]'}`}>
      <h2 className="card-title flex items-center gap-2"><UserPlus size={17} /> {ticket.assignedTo ? 'Reassign' : 'Assign to an agent'}</h2>
      {!ticket.assignedTo && <p className="mt-1 text-sm text-muted">Nobody is working on this yet.</p>}
      <select aria-label="Assign to" className="field-input mt-3" value={agentId} onChange={(e) => setAgentId(e.target.value)}>
        <option value="">Choose an agent…</option>
        {agents.map((a) => <option key={a._id} value={a._id}>{a.name}{a.role === 'admin' ? ' (admin)' : ''}</option>)}
      </select>
      <button type="button" className="btn-primary mt-3 w-full" disabled={!agentId || sameId(agentId, ticket.assignedTo)}
        onClick={() => run(() => ticketApi.assign(ticket._id, agentId), `Assigned to ${agents.find((a) => a._id === agentId)?.name}`)}>
        {ticket.assignedTo ? 'Reassign' : 'Assign'}
      </button>
    </section>
  )
}

function UpdatePanel({ ticket, run }) {
  const [categories, setCategories] = useState([])
  const [form, setForm] = useState({
    status: ticket.status, priority: ticket.priority, category: ticket.category?._id || '', resolution: ticket.resolution || '',
  })

  useEffect(() => { lookupApi.categories(true).then(setCategories).catch(() => {}) }, [])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const changes = {}
  if (form.status !== ticket.status) changes.status = form.status
  if (form.priority !== ticket.priority) changes.priority = form.priority
  if (form.category && form.category !== ticket.category?._id) changes.category = form.category
  if (form.resolution.trim() !== (ticket.resolution || '')) changes.resolution = form.resolution
  const dirty = Object.keys(changes).length > 0
  const needsResolution = form.status === 'Resolved' && !form.resolution.trim()

  return (
    <form className="card space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); run(() => ticketApi.update(ticket._id, changes), 'Ticket updated') }}>
      <h2 className="card-title">Update ticket</h2>
      <div>
        <label htmlFor="status" className="field-label">Status</label>
        <select id="status" className="field-input" value={form.status} onChange={set('status')}>
          {[ticket.status, ...STAFF_TRANSITIONS[ticket.status]].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="priority" className="field-label">Priority</label>
          <select id="priority" className="field-input" value={form.priority} onChange={set('priority')}>
            {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="cat" className="field-label">Category</label>
          <select id="cat" className="field-input" value={form.category} onChange={set('category')}>
            {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="resolution" className="field-label">Resolution</label>
        <textarea id="resolution" rows={3} className="field-input" value={form.resolution} onChange={set('resolution')}
          placeholder="What fixed it? Required before marking Resolved." />
        {needsResolution && <p className="mt-1.5 text-xs font-medium text-p-critical">Write the resolution to mark this ticket Resolved.</p>}
      </div>
      <button type="submit" className="btn-primary w-full" disabled={!dirty}>Save changes</button>
    </form>
  )
}

function Files({ ticket, canUpload, run }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)

  const upload = async (e) => {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    if (!files.length) return
    const big = files.find((f) => f.size > MAX_FILE_BYTES)
    if (big) { toast.error(`${big.name} is larger than 5 MB.`); return }
    setBusy(true)
    await run(() => ticketApi.upload(ticket._id, files), `${files.length} file${files.length > 1 ? 's' : ''} attached`)
    setBusy(false)
  }

  return (
    <section className="card p-5">
      <div className="flex items-center justify-between">
        <h2 className="card-title">Files</h2>
        {canUpload && (
          <label className="btn-ghost btn-sm cursor-pointer">
            <input type="file" multiple accept={ALLOWED_EXTENSIONS} className="sr-only" onChange={upload} disabled={busy} />
            <Paperclip size={15} /> {busy ? 'Uploading…' : 'Attach'}
          </label>
        )}
      </div>
      {ticket.attachments.length === 0 ? (
        <p className="mt-2 text-sm text-muted">No files attached.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {ticket.attachments.map((a) => (
            <li key={a._id}>
              <button type="button" onClick={() => ticketApi.download(ticket._id, a).catch((e) => toast.error(errorMessage(e)))}
                className="group flex w-full items-center gap-3 rounded-lg border border-line px-3 py-2 text-left hover:border-primary/40 hover:bg-primary-soft/30">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-page text-muted"><FileText size={16} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{a.originalName}</span>
                  <span className="block text-xs text-faint">{formatBytes(a.size)}</span>
                </span>
                <Download size={16} className="text-faint group-hover:text-primary" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
