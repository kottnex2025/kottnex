import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@clerk/clerk-react'

export default function ProtectedRoute({ children }) {
  const { isLoaded, isSignedIn } = useAuth()
  const location = useLocation()

  if (!isLoaded) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
        <div className="panel p-10 text-center">
          <p className="text-sm uppercase tracking-[0.35em] text-slate-500">Checking session</p>
          <h1 className="mt-4 font-display text-3xl font-bold text-slate-950">Loading your account...</h1>
        </div>
      </div>
    )
  }

  if (!isSignedIn) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  return children
}
