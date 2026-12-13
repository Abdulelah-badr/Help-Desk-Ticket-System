import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { lookupApi, ticketApi, userApi } from '../api/services'
import { useAuth } from '../context/AuthContext'
import useTicketSearch from '../hooks/useTicketSearch'
import TicketFilters from '../components/TicketFilters'
import TicketList from '../components/TicketList'
import QuickAssign from '../components/QuickAssign'
import Pagination from '../components/Pagination'
import Spinner from '../components/Spinner'
import Alert from '../components/Alert'
import { PageHeader, Tabs } from '../components/ui'

const TABS = {
  agent: [['mine', 'Assigned to me'], ['all', 'All tickets'], ['unassigned', 'Unassigned']],
  admin: [['unassigned', 'Needs assignment'], ['all', 'All tickets']],
}

// One page for every role's ticket list. Employees only ever see their own tickets (enforced by the API).
export default function TicketQueue() {
  const { user } = useAuth()
  const { params, setParams, data, error, setPage, reload } = useTicketSearch()
  const [categories, setCategories] = useState([])
  const [agents, setAgents] = useState([])
  const [stats, setStats] = useState(null)
  const isEmployee = user.role === 'employee'
  const view = params.get('view') || (isEmployee ? 'all' : user.role === 'agent' ? 'mine' : 'all')

  useEffect(() => {
    lookupApi.categories().then(setCategories).catch(() => {})
    if (!isEmployee) userApi.agents().then((a) => setAgents(a.filter((x) => x.role === 'agent'))).catch(() => {})
  }, [isEmployee])

  useEffect(() => { ticketApi.stats().then(setStats).catch(() => {}) }, [data])

  const counts = stats && {
    mine: stats.assignedToMe,
    unassigned: stats.unassigned,
    all: stats.total,
  }

  const setView = (v) => setParams(new URLSearchParams({ view: v }))
  const title = isEmployee ? 'My tickets' : 'Tickets'
  const canAssignInline = user.role === 'admin' && view === 'unassigned'

  return (
    <>
      <PageHeader
        title={title}
        subtitle={isEmployee ? 'Everything you have reported to IT.' : user.role === 'agent' ? 'Your work and the whole team\'s queue.' : 'Assign new tickets and follow every request.'}
        actions={user.role !== 'agent' && <Link to="/tickets/new" className="btn-primary"><Plus size={17} /> New ticket</Link>}
      />

      <div className="card px-5">
        {!isEmployee && (
          <Tabs value={view} onChange={setView}
            tabs={TABS[user.role].map(([v, label]) => ({ value: v, label, count: counts?.[v] }))} />
        )}
        <TicketFilters params={params} setParams={setParams} categories={categories} agents={agents}
          showAssignee={!isEmployee && view === 'all'} />
      </div>

      <div className="mt-4">
        <Alert>{error}</Alert>
        {!data ? <Spinner /> : (
          <>
            <TicketList
              tickets={data.tickets}
              showRequester={!isEmployee}
              showAssignee={view !== 'unassigned'}
              renderAction={canAssignInline ? (t) => <QuickAssign ticket={t} agents={agents} onAssigned={reload} /> : undefined}
              empty={view === 'unassigned'
                ? { title: 'Every ticket has an owner', text: 'New tickets waiting for an agent will appear here.' }
                : { title: 'No tickets match', text: 'Try clearing the filters.' }}
            />
            <Pagination page={data.page} pages={data.pages} total={data.total} onChange={setPage} />
          </>
        )}
      </div>
    </>
  )
}
