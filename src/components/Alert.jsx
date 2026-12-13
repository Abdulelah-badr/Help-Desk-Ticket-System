import { CircleCheck, Info, TriangleAlert } from 'lucide-react'

const STYLES = {
  error: ['border-p-critical/25 bg-p-critical/5 text-[#b4262b]', TriangleAlert],
  success: ['border-success/25 bg-success/5 text-success', CircleCheck],
  info: ['border-primary/20 bg-primary-soft text-primary-dark', Info],
}

export default function Alert({ type = 'error', children }) {
  if (!children) return null
  const [cls, Icon] = STYLES[type]
  return (
    <div role={type === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm ${cls}`}>
      <Icon size={17} className="mt-0.5 shrink-0" />
      <div>{children}</div>
    </div>
  )
}
