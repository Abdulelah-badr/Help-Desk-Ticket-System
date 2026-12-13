import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CloudUpload, FileText, Lightbulb, X } from 'lucide-react'
import { lookupApi, ticketApi } from '../api/services'
import { errorMessage } from '../api/client'
import Alert from '../components/Alert'
import { CategoryIcon, PageHeader } from '../components/ui'
import { PRIORITIES, PRIORITY_COLORS, ALLOWED_EXTENSIONS, MAX_FILE_BYTES, formatBytes } from '../utils/format'

const PRIORITY_HELP = {
  Critical: 'Work has stopped for many people, or a core service is down.',
  High: "You can't do your main work.",
  Medium: 'Something is broken but you can work around it.',
  Low: 'A small issue or a request that is not urgent.',
}

export default function CreateTicket() {
  const navigate = useNavigate()
  const [categories, setCategories] = useState([])
  const [form, setForm] = useState({ title: '', description: '', category: '', priority: 'Medium' })
  const [files, setFiles] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    lookupApi.categories(true).then(setCategories).catch((e) => setError(errorMessage(e)))
  }, [])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const addFiles = (list) => {
    const chosen = Array.from(list || [])
    const tooBig = chosen.find((f) => f.size > MAX_FILE_BYTES)
    setError(tooBig ? `${tooBig.name} is larger than 5 MB.` : '')
    setFiles((prev) => [...prev, ...chosen.filter((f) => f.size <= MAX_FILE_BYTES)].slice(0, 5))
  }

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (!form.title.trim() || !form.description.trim() || !form.category) {
      setError('Fill in the problem, the details and the category.')
      return
    }
    setBusy(true)
    try {
      const ticket = await ticketApi.create(form)
      if (files.length) {
        try {
          await ticketApi.upload(ticket._id, files)
        } catch (upErr) {
          navigate(`/tickets/${ticket._id}`, { state: { notice: `Ticket created, but files were not attached: ${errorMessage(upErr)}` } })
          return
        }
      }
      navigate(`/tickets/${ticket._id}`, { state: { notice: `Ticket ${ticket.ticketNumber} created. IT has been notified.` } })
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader title="Report a problem" subtitle="Tell IT what's wrong. The more detail you give, the faster it gets fixed." />

      <div className="grid gap-6 xl:grid-cols-[1fr_20rem]">
        <form onSubmit={submit} className="card space-y-6 p-6" noValidate>
          <Alert>{error}</Alert>

          <div>
            <label htmlFor="title" className="field-label">What's the problem?</label>
            <input id="title" className="field-input" maxLength={150} placeholder="e.g. Laptop won't turn on"
              value={form.title} onChange={set('title')} />
          </div>

          <div>
            <span className="field-label" id="cat-label">Category</span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-labelledby="cat-label">
              {categories.map((c) => {
                const on = form.category === c._id
                return (
                  <button key={c._id} type="button" role="radio" aria-checked={on} onClick={() => setForm((f) => ({ ...f, category: c._id }))}
                    className={`flex flex-col items-center gap-2 rounded-xl border px-3 py-3.5 text-sm font-medium transition-colors ${on ? 'border-primary bg-primary-soft text-primary' : 'border-line text-ink hover:bg-page'}`}>
                    <CategoryIcon name={c.name} size={20} />
                    <span className="text-center leading-tight">{c.name}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <label htmlFor="description" className="field-label">Details</label>
            <textarea id="description" rows={6} className="field-input" maxLength={5000}
              placeholder="What happened? When did it start? Any error message? What have you tried?"
              value={form.description} onChange={set('description')} />
          </div>

          <fieldset>
            <legend className="field-label">How urgent is it?</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {PRIORITIES.map((p) => {
                const on = form.priority === p
                return (
                  <label key={p} className={`flex cursor-pointer gap-3 rounded-xl border p-3.5 transition-colors ${on ? 'border-primary bg-primary-soft/60 ring-1 ring-primary' : 'border-line hover:bg-page'}`}>
                    <input type="radio" name="priority" value={p} checked={on} onChange={set('priority')} className="sr-only" />
                    <span className="mt-1 h-3 w-3 shrink-0 rounded-full" style={{ background: PRIORITY_COLORS[p] }} />
                    <span>
                      <span className="block text-sm font-semibold">{p}</span>
                      <span className="block text-xs text-muted">{PRIORITY_HELP[p]}</span>
                    </span>
                  </label>
                )
              })}
            </div>
          </fieldset>

          <div>
            <span className="field-label">Screenshots or files <span className="font-normal text-muted">(optional)</span></span>
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); addFiles(e.dataTransfer.files) }}
              className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-line px-4 py-7 text-center hover:border-primary/50 hover:bg-primary-soft/30">
              <input type="file" multiple accept={ALLOWED_EXTENSIONS} onChange={(e) => { addFiles(e.target.files); e.target.value = '' }} className="sr-only" />
              <CloudUpload size={26} className="text-primary" />
              <span className="mt-2 text-sm font-semibold">Click to upload or drag files here</span>
              <span className="mt-0.5 text-xs text-muted">Images, PDF, text, Word or Excel · up to 5 MB each</span>
            </label>
            {files.length > 0 && (
              <ul className="mt-3 space-y-2">
                {files.map((f, i) => (
                  <li key={`${f.name}-${i}`} className="flex items-center gap-3 rounded-lg border border-line px-3 py-2 text-sm">
                    <FileText size={16} className="text-muted" />
                    <span className="min-w-0 flex-1 truncate">{f.name} <span className="text-faint">· {formatBytes(f.size)}</span></span>
                    <button type="button" aria-label={`Remove ${f.name}`} className="rounded p-1 text-faint hover:bg-page hover:text-p-critical"
                      onClick={() => setFiles(files.filter((_, j) => j !== i))}><X size={15} /></button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-line pt-5">
            <button type="button" className="btn-ghost" onClick={() => navigate(-1)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'Sending…' : 'Submit ticket'}</button>
          </div>
        </form>

        <aside className="card h-fit p-5">
          <h2 className="card-title flex items-center gap-2"><Lightbulb size={17} className="text-warning" /> Tips for a fast fix</h2>
          <ul className="mt-3 space-y-2.5 text-sm text-muted">
            <li>Include the exact error message, or attach a screenshot.</li>
            <li>Say when it started and whether anything changed before.</li>
            <li>Mention your computer name or asset tag if you know it.</li>
            <li>If it blocks you completely, choose <b className="text-ink">High</b>. Use <b className="text-ink">Critical</b> only when many people are affected.</li>
          </ul>
        </aside>
      </div>
    </>
  )
}
