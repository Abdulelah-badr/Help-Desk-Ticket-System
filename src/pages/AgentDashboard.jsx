import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CircleCheck, Clock, Flame, Hourglass } from 'lucide-react'
import { ticketApi } from '../api/services'
import { errorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import TicketList from '../components/TicketList'
import Spinner from '../components/Spinner'
import Alert from '../components/Alert'
import { KpiCard, PageHeader } from '../components/ui'

const ACTIVE = 'Open,In Progress,Pending'

export default function AgentDashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([
      ticketApi.list({ assignedTo: 'me', status: ACTIVE, sort: 'priority', limit: 8 }),
      ticketApi.list({ assignedTo: 'me', status: ACTIVE, priority: 'Critical,High', limit: 1 }),
      ticketApi.list({ assignedTo: 'me', status: 'Pending', limit: 1 }),
      ticketApi.list({ assignedTo: 'me', status: 'Resolved,Closed', limit: 1 }),
      ticketApi.list({ status: ACTIVE, sort: 'updated', limit: 5 }),
    ])
      .then(([mine, urgent, pending, done, team]) => setData({ mine, urgent: urgent.total, pending: pending.total, done: done.total, team: team.tickets }))
      .catch((e) => setError(errorMessage(e)))
  }, [])

  if (error) return <Alert>{error}</Alert>
  if (!data) return <Spinner />

  return (
    <>
      <PageHeader title={`Good to see you, ${user.name.split(' ')[0]}`} subtitle="Your tickets, most urgent first. New work is assigned to you by an administrator." />

      <div className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <KpiCard icon={Clock} label="My active tickets" value={data.mine.total} tone="#3557e6" onClick={() => navigate('/tickets?view=mine')} />
        <KpiCard icon={Flame} label="Critical or high" value={data.urgent} hint="handle these first" tone="#e5484d"
          onClick={() => navigate('/tickets?view=mine&priority=Critical,High')} />
        <KpiCard icon={Hourglass} label="Pending" value={data.pending} hint="waiting on someone else" tone="#d68a00"
          onClick={() => navigate('/tickets?view=mine&status=Pending')} />
        <KpiCard icon={CircleCheck} label="Resolved by me" value={data.done} hint="all time" tone="#23966f" />
      </div>

      <h2 className="mb-3 text-lg font-bold">My active tickets</h2>
      <TicketList tickets={data.mine.tickets} showAssignee={false}
        empty={{ title: 'Nothing assigned to you', text: "You're all clear. The admin will assign new tickets to you." }} />

      <div className="mb-3 mt-8 flex items-baseline justify-between">
        <h2 className="text-lg font-bold">Recently updated across the team</h2>
        <Link to="/tickets?view=all" className="text-sm font-semibold text-primary hover:underline">All tickets</Link>
      </div>
      <TicketList tickets={data.team} empty={{ title: 'No active tickets' }} />
    </>
  )
}
