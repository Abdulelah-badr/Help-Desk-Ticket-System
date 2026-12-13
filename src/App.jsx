import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ToastProvider } from './context/ToastContext'
import ProtectedRoute from './routes/ProtectedRoute'
import Layout from './components/Layout'
import Login from './pages/Login'
import EmployeeDashboard from './pages/EmployeeDashboard'
import AgentDashboard from './pages/AgentDashboard'
import CreateTicket from './pages/CreateTicket'
import TicketQueue from './pages/TicketQueue'
import TicketDetails from './pages/TicketDetails'
import Users from './pages/Users'
import Settings from './pages/Settings'
import NotFound from './pages/NotFound'
import Spinner from './components/Spinner'

// Chart-heavy admin pages load on demand so other users don't download Recharts.
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'))
const Reports = lazy(() => import('./pages/Reports'))

function RoleDashboard() {
  const { user } = useAuth()
  if (user.role === 'admin') return <Suspense fallback={<Spinner />}><AdminDashboard /></Suspense>
  if (user.role === 'agent') return <AgentDashboard />
  return <EmployeeDashboard />
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<RoleDashboard />} />
              <Route path="/tickets" element={<TicketQueue />} />
              <Route path="/tickets/new" element={<CreateTicket />} />
              <Route path="/tickets/:id" element={<TicketDetails />} />
              <Route element={<ProtectedRoute roles={['admin']} />}>
                <Route path="/reports" element={<Suspense fallback={<Spinner />}><Reports /></Suspense>} />
                <Route path="/admin/users" element={<Users />} />
                <Route path="/admin/settings" element={<Settings />} />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  )
}
