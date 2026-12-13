import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BarChart3, Inbox, PartyPopper, Star, Ticket, Timer } from 'lucide-react'
import { reportApi, ticketApi, userApi } from '../api/services'
import { errorMessage } from '../api/client'
import StatusBar from '../components/StatusBar'
import TicketList from '../components/TicketList'
import QuickAssign from '../components/QuickAssign'
import Spinner from '../components/Spinner'
import Alert from '../components/Alert'
import { TrendChart } from '../components/Charts'
import { Avatar, KpiCard, PageHeader } from '../components/ui'
import { formatHours } from '../utils/format'

export default function AdminDashboard() {
  const navigate = useNavigate()
  const [report, setReport] = useState(null)
  const [unassigned, setUnassigned] = useState(null)
  const [agents, setAgents] = useState([])
  const [error, setError] = useState('')

  const load = useCallback(() => Promise.all([
    reportApi.get(),
    ticketApi.list({ assignedTo: 'unassigned', status: 'Open,In Progress,Pending', sort: 'priority', limit: 6 }),
    userApi.agents(),
  ])
    .then(([r, u, a]) => { setReport(r); setUnassigned(u); setAgents(a.filter((x) => x.role === 'agent')) })
    .catch((e) => setError(errorMessage(e))), [])

  useEffect(() => { load() }, [load])

  if (error) return <Alert>{error}</Alert>
  if (!report || !unassigned) return <Spinner />
  const { totals } = report
  const maxLoad = Math.max(1, ...report.agentPerformance.map((a) => a.open))

  return (
    <>
      <PageHeader
        title="Help desk overview"
        subtitle="Everything happening in IT support right now."
        actions={<Link to="/reports" className="btn-secondary"><BarChart3 size={17} /> Full reports</Link>}
      />

      <div className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <KpiCard icon={Ticket} label="Active tickets" value={totals.open} hint={`${totals.total} all time`} tone="#3557e6"
          onClick={() => navigate('/tickets?view=all&status=Open,In%20Progress,Pending')} />
        <KpiCard icon={Inbox} label="Needs assignment" value={totals.unassigned} hint="waiting for an agent" tone="#f08c2e"
          onClick={() => navigate('/tickets?view=unassigned')} />
        <KpiCard icon={Timer} label="Avg. time to resolve" value={formatHours(report.avgResolutionHours)}
          hint={`first reply in ${formatHours(report.avgFirstResponseHours)}`} tone="#7c4ddb" />
        <KpiCard icon={Star} label="Satisfaction" value={report.avgRating != null ? `${report.avgRating}/5` : '—'}
          hint={`${report.ratedCount} ratings`} tone="#23966f" />
      </div>

      <section className="card mb-6 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
          <div>
            <h2 className="card-title">Needs assignment</h2>
            <p className="text-sm text-muted">Pick an agent for each new ticket. Most urgent first.</p>
          </div>
          {unassigned.total > unassigned.tickets.length && (
            <Link to="/tickets?view=unassigned" className="text-sm font-semibold text-primary hover:underline">See all {unassigned.total}</Link>
          )}
        </div>
        <TicketList bare tickets={unassigned.tickets} showAssignee={false}
          renderAction={(t) => <QuickAssign ticket={t} agents={agents} onAssigned={load} />}
          empty={{ title: 'Every ticket has an owner', text: 'New tickets will show up here for you to assign.' }} />
      </section>

      <div className="mb-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <section className="card p-5">
          <h2 className="card-title">New tickets, last 30 days</h2>
          <div className="mt-4"><TrendChart data={report.trend} /></div>
        </section>
        <section className="card p-5">
          <h2 className="card-title">Team workload</h2>
          <p className="text-sm text-muted">Active tickets per agent</p>
          <ul className="mt-4 space-y-4">
            {report.agentPerformance.map((a) => (
              <li key={a.agentId} className="flex items-center gap-3">
                <Avatar name={a.name} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="truncate font-semibold">{a.name}</span>
                    <span className="text-muted">{a.open} active · {a.resolved} resolved</span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-page">
                    <div className="h-1.5 rounded-full bg-primary" style={{ width: `${(a.open / maxLoad) * 100}%` }} />
                  </div>
                </div>
              </li>
            ))}
            {report.agentPerformance.length === 0 && (
              <li className="flex flex-col items-center py-6 text-sm text-muted"><PartyPopper size={20} className="mb-2" />No agents yet.</li>
            )}
          </ul>
        </section>
      </div>

      <StatusBar byStatus={report.byStatus} linkBase="/tickets?view=all" />
    </>
  )
}
