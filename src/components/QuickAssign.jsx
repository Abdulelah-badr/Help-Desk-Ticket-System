import { useState } from 'react'
import { UserPlus } from 'lucide-react'
import { ticketApi } from '../api/services'
import { errorMessage } from '../api/client'
import { useToast } from '../context/ToastContext'

// Admin-only: pick an agent and assign in one step, right from a list.
export default function QuickAssign({ ticket, agents, onAssigned }) {
  const toast = useToast()
  const [agentId, setAgentId] = useState(ticket.assignedTo?._id || '')
  const [busy, setBusy] = useState(false)

  const assign = async () => {
    setBusy(true)
    try {
      await ticketApi.assign(ticket._id, agentId)
      const agent = agents.find((a) => a._id === agentId)
      toast.success(`${ticket.ticketNumber} assigned to ${agent?.name}`)
      onAssigned?.()
    } catch (e) {
      toast.error(errorMessage(e))
      setBusy(false)
    }
  }

  return (
    <div className="flex items-center gap-2">
      <label className="sr-only" htmlFor={`assign-${ticket._id}`}>Assign {ticket.ticketNumber} to</label>
      <select id={`assign-${ticket._id}`} value={agentId} onChange={(e) => setAgentId(e.target.value)}
        className="field-input w-32 py-1.5 text-[13px] xl:w-40">
        <option value="">Choose agent…</option>
        {agents.map((a) => <option key={a._id} value={a._id}>{a.name}</option>)}
      </select>
      <button type="button" className="btn-primary btn-sm" aria-label="Assign" title="Assign"
        disabled={!agentId || busy || agentId === ticket.assignedTo?._id} onClick={assign}>
        <UserPlus size={15} /> <span className="hidden xl:inline">Assign</span>
      </button>
    </div>
  )
}
