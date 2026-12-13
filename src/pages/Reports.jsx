import { useEffect, useState } from 'react'
import { Download, MessageSquareReply, Star, Ticket, Timer, Activity } from 'lucide-react'
import { reportApi } from '../api/services'
import { errorMessage } from '../api/client'
import StatusBar from '../components/StatusBar'
import Spinner from '../components/Spinner'
import Alert from '../components/Alert'
import { CategoryChart, PriorityChart, TrendChart } from '../components/Charts'
import { Avatar, KpiCard, PageHeader } from '../components/ui'
import { formatHours } from '../utils/format'

const iso = (d) => d.toISOString().slice(0, 10)
const daysAgo = (n) => iso(new Date(Date.now() - n * 86400000))

const PRESETS = [
  ['7 days', () => ({ from: daysAgo(6), to: iso(new Date()) })],
  ['30 days', () => ({ from: daysAgo(29), to: iso(new Date()) })],
  ['90 days', () => ({ from: daysAgo(89), to: iso(new Date()) })],
  ['All time', () => ({ from: '', to: '' })],
]

function toCsv(report) {
  const rows = [['Agent', 'Assigned', 'Active', 'Resolved', 'Avg resolution (hours)', 'Avg rating']]
  report.agentPerformance.forEach((a) => rows.push([a.name, a.assigned, a.open, a.resolved, a.avgResolutionHours ?? '', a.avgRating ?? '']))
  return rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n')
}

export default function Reports() {
  const [preset, setPreset] = useState('30 days')
  const [range, setRange] = useState(PRESETS[1][1]())
  const [report, setReport] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const params = {}
    if (range.from) params.from = range.from
    if (range.to) params.to = range.to
    reportApi.get(params).then((r) => { setReport(r); setError('') }).catch((e) => setError(errorMessage(e)))
  }, [range])

  const exportCsv = () => {
    const blob = new Blob([toCsv(report)], { type: 'text/csv' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `agent-performance-${range.from || 'all'}-${range.to || 'time'}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <>
      <PageHeader title="Reports" subtitle={`Tickets created ${range.from ? `from ${range.from}` : 'since the start'}${range.to ? ` to ${range.to}` : ''}.`}
        actions={report && <button type="button" className="btn-secondary" onClick={exportCsv}><Download size={16} /> Export CSV</button>} />

      <div className="card mb-6 flex flex-wrap items-center gap-3 p-3">
        <div className="inline-flex rounded-lg bg-page p-1">
          {PRESETS.map(([label, fn]) => (
            <button key={label} type="button" onClick={() => { setPreset(label); setRange(fn()) }}
              className={`rounded-md px-3.5 py-1.5 text-sm font-semibold ${preset === label ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'}`}>
              {label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 text-sm text-muted">
          <input type="date" aria-label="From" className="field-input w-auto py-1.5" value={range.from}
            onChange={(e) => { setPreset(''); setRange((r) => ({ ...r, from: e.target.value })) }} />
          to
          <input type="date" aria-label="To" className="field-input w-auto py-1.5" value={range.to}
            onChange={(e) => { setPreset(''); setRange((r) => ({ ...r, to: e.target.value })) }} />
        </div>
      </div>

      <Alert>{error}</Alert>
      {!report ? <Spinner /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 2xl:grid-cols-5">
            <KpiCard icon={Ticket} label="Tickets" value={report.totals.total} tone="#3557e6" />
            <KpiCard icon={Activity} label="Still active" value={report.totals.open} tone="#7c4ddb" />
            <KpiCard icon={MessageSquareReply} label="Avg. first response" value={formatHours(report.avgFirstResponseHours)} tone="#0e8bb8" />
            <KpiCard icon={Timer} label="Avg. time to resolve" value={formatHours(report.avgResolutionHours)} tone="#d68a00" />
            <KpiCard icon={Star} label="Satisfaction" value={report.avgRating != null ? `${report.avgRating}/5` : '—'} hint={`${report.ratedCount} ratings`} tone="#23966f" />
          </div>

          <section className="card p-5">
            <h2 className="card-title">Tickets created per day</h2>
            <div className="mt-4"><TrendChart data={report.trend} /></div>
          </section>

          <div className="grid gap-6 xl:grid-cols-2">
            <section className="card p-5">
              <h2 className="card-title">By priority</h2>
              <div className="mt-4"><PriorityChart byPriority={report.byPriority} /></div>
            </section>
            <section className="card p-5">
              <h2 className="card-title">Most common problems</h2>
              <div className="mt-4">
                {report.byCategory.length ? <CategoryChart byCategory={report.byCategory} /> : <p className="py-10 text-center text-sm text-muted">No tickets in this range.</p>}
              </div>
            </section>
          </div>

          <StatusBar byStatus={report.byStatus} />

          <section className="card overflow-hidden">
            <div className="border-b border-line px-5 py-4">
              <h2 className="card-title">Support team performance</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-page/60 text-left text-xs font-semibold text-muted">
                  <tr>
                    <th className="px-5 py-3">Agent</th>
                    <th className="px-3 py-3 text-right">Assigned</th>
                    <th className="px-3 py-3 text-right">Active</th>
                    <th className="px-3 py-3 text-right">Resolved</th>
                    <th className="px-3 py-3 text-right">Avg. time to resolve</th>
                    <th className="px-5 py-3 text-right">Avg. rating</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-soft">
                  {report.agentPerformance.map((a) => (
                    <tr key={a.agentId}>
                      <td className="px-5 py-3"><span className="flex items-center gap-3 font-semibold"><Avatar name={a.name} size="sm" />{a.name}</span></td>
                      <td className="px-3 py-3 text-right">{a.assigned}</td>
                      <td className="px-3 py-3 text-right">{a.open}</td>
                      <td className="px-3 py-3 text-right">{a.resolved}</td>
                      <td className="px-3 py-3 text-right">{formatHours(a.avgResolutionHours)}</td>
                      <td className="px-5 py-3 text-right">
                        {a.avgRating != null
                          ? <span className="inline-flex items-center gap-1 font-semibold"><Star size={14} className="fill-[#f2a516] text-[#f2a516]" />{a.avgRating}</span>
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </>
  )
}
