export default function Spinner({ full = false, label = 'Loading' }) {
  const spinner = (
    <div role="status" className="flex items-center gap-3 text-sm text-muted">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-primary" />
      {label}…
    </div>
  )
  if (!full) return <div className="flex justify-center py-16">{spinner}</div>
  return <div className="flex min-h-screen items-center justify-center bg-page">{spinner}</div>
}
