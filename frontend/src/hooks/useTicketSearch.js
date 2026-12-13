import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ticketApi } from '../api/services'
import { errorMessage } from '../api/client'

const VIEW_TO_ASSIGNEE = { mine: 'me', unassigned: 'unassigned' }

// Loads a page of tickets whenever the URL filters change.
// `view` (mine / unassigned / all) is a tab in the UI and maps to the assignedTo filter.
export default function useTicketSearch() {
  const [params, setParams] = useSearchParams()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const key = params.toString()

  useEffect(() => {
    let cancelled = false
    const query = { limit: 15, ...Object.fromEntries(new URLSearchParams(key)) }
    const view = query.view
    delete query.view
    if (VIEW_TO_ASSIGNEE[view]) query.assignedTo = VIEW_TO_ASSIGNEE[view]
    ticketApi.list(query)
      .then((d) => { if (!cancelled) { setData(d); setError('') } })
      .catch((e) => { if (!cancelled) setError(errorMessage(e)) })
    return () => { cancelled = true }
  }, [key, reloadKey])

  const setPage = (page) => {
    const next = new URLSearchParams(params)
    next.set('page', String(page))
    setParams(next)
    window.scrollTo({ top: 0 })
  }

  const reload = useCallback(() => setReloadKey((k) => k + 1), [])

  return { params, setParams, data, error, setPage, reload }
}
