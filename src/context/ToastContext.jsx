import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { CircleCheck, TriangleAlert, X } from 'lucide-react'

const ToastContext = createContext(null)
let nextId = 1

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), [])

  const show = useCallback((message, type = 'success') => {
    const id = nextId++
    setToasts((t) => [...t.slice(-3), { id, message, type }])
    setTimeout(() => dismiss(id), type === 'error' ? 6000 : 3500)
  }, [dismiss])

  const api = useMemo(() => ({
    success: (m) => show(m, 'success'),
    error: (m) => show(m, 'error'),
  }), [show])

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} role={t.type === 'error' ? 'alert' : 'status'}
            className="pointer-events-auto flex items-start gap-3 rounded-xl border border-line bg-surface px-4 py-3 shadow-(--shadow-pop) [animation:toast-in_.18s_ease-out]">
            {t.type === 'error'
              ? <TriangleAlert size={18} className="mt-0.5 shrink-0 text-p-critical" />
              : <CircleCheck size={18} className="mt-0.5 shrink-0 text-success" />}
            <p className="flex-1 text-sm text-ink">{t.message}</p>
            <button type="button" onClick={() => dismiss(t.id)} className="text-faint hover:text-ink" aria-label="Dismiss"><X size={16} /></button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast() {
  return useContext(ToastContext)
}
