import { Navigate } from 'react-router-dom'
import useSessionUser from '../hooks/useSessionUser'

export default function AdminRoute({ children }) {
  const { loading, isAdmin } = useSessionUser()

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
        <div className="panel p-10 text-center">
          <p className="text-sm uppercase tracking-[0.35em] text-slate-500">Checking access</p>
          <h1 className="mt-4 font-display text-3xl font-bold text-slate-950">Loading admin access...</h1>
        </div>
      </div>
    )
  }

  if (!isAdmin) {
    return <Navigate to="/" replace />
  }

  return children
}
