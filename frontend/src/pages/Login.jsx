import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Headset, Lock, Mail, Monitor, Wifi, Printer, ShieldCheck, Clock, Star } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { errorMessage } from '../api/client'
import Alert from '../components/Alert'
import { Avatar } from '../components/ui'

// Demo accounts are listed only in development or when VITE_SHOW_DEMO_ACCOUNTS=true.
const SHOW_DEMO = import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO_ACCOUNTS === 'true'
const DEMO_PASSWORD = import.meta.env.VITE_DEMO_PASSWORD || 'Demo@12345'
const DEMO_ACCOUNTS = [
  { role: 'Employee', name: 'Ahmed Employee', email: 'ahmed@helpdesk.demo' },
  { role: 'IT agent', name: 'Khalid Agent', email: 'khalid.agent@helpdesk.demo' },
  { role: 'Admin', name: 'Admin User', email: 'admin@helpdesk.demo' },
]

const PREVIEW = [
  { icon: Mail, title: 'Email server not sending', who: 'Sara', status: 'In Progress', color: '#7c4ddb', flag: '#e5484d' },
  { icon: Wifi, title: 'VPN keeps disconnecting', who: 'Omar', status: 'Open', color: '#3557e6', flag: '#f08c2e' },
  { icon: Monitor, title: 'New laptop for new hire', who: 'Layla', status: 'Pending', color: '#d68a00', flag: '#2f9e8f' },
  { icon: Printer, title: 'Printer jammed, 2nd floor', who: 'Yousef', status: 'Resolved', color: '#23966f', flag: '#8a94a6' },
]

export default function Login() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to="/dashboard" replace />

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await login(email.trim(), password)
      navigate(location.state?.from || '/dashboard', { replace: true })
    } catch (err) {
      setError(errorMessage(err, 'Sign-in failed.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-screen bg-surface lg:grid-cols-2">
      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-[400px]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-white"><Headset size={21} /></span>
            <span className="text-lg font-bold">Smart IT Help Desk</span>
          </div>

          <h1 className="mt-12 text-3xl font-bold tracking-tight">Welcome back</h1>
          <p className="mt-2 text-sm text-muted">Sign in with the account your IT administrator created for you.</p>

          <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
            <Alert>{error}</Alert>
            <div>
              <label htmlFor="email" className="field-label">Work email</label>
              <div className="relative">
                <Mail size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
                <input id="email" type="email" autoComplete="username" required className="field-input pl-10"
                  placeholder="you@company.com" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
            </div>
            <div>
              <label htmlFor="password" className="field-label">Password</label>
              <div className="relative">
                <Lock size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
                <input id="password" type={showPw ? 'text' : 'password'} autoComplete="current-password" required
                  className="field-input pl-10 pr-11" placeholder="Your password" value={password} onChange={(e) => setPassword(e.target.value)} />
                <button type="button" onClick={() => setShowPw((s) => !s)} aria-label={showPw ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-faint hover:text-ink">
                  {showPw ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>
            <button type="submit" className="btn-primary w-full py-3" disabled={busy || !email || !password}>
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          {SHOW_DEMO && (
            <div className="mt-10">
              <div className="flex items-center gap-3 text-xs font-medium text-faint">
                <span className="h-px flex-1 bg-line" /> Try a demo account <span className="h-px flex-1 bg-line" />
              </div>
              <div className="mt-4 grid gap-2">
                {DEMO_ACCOUNTS.map((a) => (
                  <button key={a.email} type="button" onClick={() => { setEmail(a.email); setPassword(DEMO_PASSWORD) }}
                    className="flex items-center gap-3 rounded-lg border border-line px-3 py-2.5 text-left hover:border-primary/40 hover:bg-primary-soft/40">
                    <Avatar name={a.name} size="sm" />
                    <span className="flex-1">
                      <span className="block text-sm font-semibold">{a.role}</span>
                      <span className="block text-xs text-muted">{a.email}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="relative hidden overflow-hidden bg-primary lg:flex lg:flex-col lg:justify-center lg:px-14">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-white/8" aria-hidden />
        <div className="absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-white/6" aria-hidden />

        <div className="relative max-w-lg">
          <h2 className="text-[34px] font-bold leading-tight tracking-tight text-white">
            Report it once. Track it until it's fixed.
          </h2>
          <p className="mt-3 text-[15px] text-white/75">
            One place for every IT request. Employees report problems, IT fixes them, admins see how the team is doing.
          </p>

          {/* Product preview: a slice of the real ticket list */}
          <div className="mt-10 rounded-2xl bg-white p-2 shadow-2xl" aria-hidden>
            <div className="flex items-center justify-between px-3 py-2">
              <span className="text-sm font-semibold text-ink">Open tickets</span>
              <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary">4 active</span>
            </div>
            {PREVIEW.map((p) => (
              <div key={p.title} className="flex items-center gap-3 rounded-xl px-3 py-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-page text-muted"><p.icon size={16} /></span>
                <span className="flex-1 truncate text-sm font-medium text-ink">{p.title}</span>
                <Avatar name={p.who} size="xs" />
                <span className="w-24 rounded-full px-2 py-0.5 text-center text-xs font-semibold"
                  style={{ color: p.color, background: `color-mix(in srgb, ${p.color} 12%, white)` }}>{p.status}</span>
              </div>
            ))}
          </div>

          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/85">
            <li className="flex items-center gap-2"><ShieldCheck size={16} /> Role-based access</li>
            <li className="flex items-center gap-2"><Clock size={16} /> Response time tracking</li>
            <li className="flex items-center gap-2"><Star size={16} /> Service ratings</li>
          </ul>
        </div>
      </section>
    </div>
  )
}
