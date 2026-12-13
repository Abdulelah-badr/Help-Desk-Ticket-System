import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { EmptyState } from '../components/ui'

export default function NotFound() {
  return (
    <div className="card mx-auto mt-10 max-w-lg">
      <EmptyState icon={Compass} title="Page not found"
        text="The address may be wrong, or you may not have access to it."
        action={<Link to="/dashboard" className="btn-primary">Go to dashboard</Link>} />
    </div>
  )
}
