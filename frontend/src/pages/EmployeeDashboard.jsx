import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CircleCheck, Clock, Hourglass, Plus, Ticket, ArrowRight } from 'lucide-react'
import { ticketApi } from '../api/services'
import { errorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import TicketList from '../components/TicketList'
import Spinner from '../components/Spinner'
import Alert from '../components/Alert'
import { KpiCard, PageHeader } from '../components/ui'

export default function EmployeeDashboard() {
  const { user } = useAuth()
  const [stats, setStats] = useState(null)
  const [recent, setRecent] = useState([])
  const [waiting, setWaiting] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([
      ticketApi.stats(),
      ticketApi.list({ limit: 6, sort: 'updated' }),
      ticketApi.list({ status: 'Resolved', limit: 5 }),
    ])
      .then(([s, r, w]) => { setStats(s); setRecent(r.tickets); setWaiting(w.tickets) })
      .catch((e) => setError(errorMessage(e)))
  }, [])

  if (error) return <Alert>{error}</Alert>
  if (!stats) return <Spinner />
  const b = stats.byStatus

  return (
    <>
      <PageHeader
        title={`Hello, ${user.name.split(' ')[0]}`}
        subtitle="Here's where your IT requests stand."
        actions={<Link to="/tickets/new" className="btn-primary"><Plus size={17} /> Report a problem</Link>}
      />

      {waiting.length > 0 && (
        <section className="card mb-6 border-success/30 bg-[#f3fbf7] p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-success/12 text-success"><CircleCheck size={20} /></span>
            <div className="flex-1">
              <h2 className="card-title">IT says {waiting.length === 1 ? 'this is' : 'these are'} fixed</h2>
              <p className="text-sm text-muted">Confirm and rate the support, or reopen if the problem is still there.</p>
              <ul className="mt-3 space-y-1.5">
                {waiting.map((t) => (
                  <li key={t._id}>
                    <Link to={`/tickets/${t._id}`} className="inline-flex items-center gap-2 text-sm font-semibold text-success hover:underline">
                      {t.ticketNumber}: {t.title} <ArrowRight size={15} />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      <div className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <KpiCard icon={Ticket} label="Open" value={b.Open} hint="waiting for IT" tone="#3557e6" />
        <KpiCard icon={Clock} label="In progress" value={b['In Progress'] + b.Pending} hint="IT is working on it" tone="#7c4ddb" />
        <KpiCard icon={Hourglass} label="To confirm" value={b.Resolved} hint="marked fixed by IT" tone="#d68a00" />
        <KpiCard icon={CircleCheck} label="Closed" value={b.Closed} hint="all done" tone="#23966f" />
      </div>

      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-lg font-bold">Recent tickets</h2>
        <Link to="/tickets" className="text-sm font-semibold text-primary hover:underline">View all</Link>
      </div>
      <TicketList
        tickets={recent}
        showRequester={false}
        empty={{
          title: "You haven't reported anything yet",
          text: 'When something stops working, tell IT here and follow the fix.',
          action: <Link to="/tickets/new" className="btn-primary"><Plus size={17} /> Report a problem</Link>,
        }}
      />
    </>
  )
}
