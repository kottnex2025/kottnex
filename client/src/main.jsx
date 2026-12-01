import React from 'react'
import ReactDOM from 'react-dom/client'
import { ClerkProvider, useAuth, useUser } from '@clerk/clerk-react'
import { BrowserRouter, useNavigate } from 'react-router-dom'
import App from './App'
import './index.css'
import { setApiToken, setApiUserEmail } from './lib/api'

const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || (import.meta.env.DEV ? 'pk_test_Y2xlcmsua290dG5leC5sb2NhbCQ' : '')

function MissingClerkConfig() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-cream px-4 text-slate-900">
      <div className="panel max-w-xl p-8 text-center">
        <p className="text-xs uppercase tracking-[0.35em] text-slate-500">Clerk setup needed</p>
        <h1 className="mt-4 font-display text-3xl font-bold">Add VITE_CLERK_PUBLISHABLE_KEY in client env.</h1>
        <p className="mt-4 text-sm leading-7 text-slate-600">Create a Clerk app, copy the publishable key, then restart Vite.</p>
      </div>
    </div>
  )
}

function ClerkTokenBridge() {
  const { getToken, isSignedIn } = useAuth()
  const { user } = useUser()

  React.useEffect(() => {
    let active = true

    async function syncToken() {
      // The server uses this only for its development-only local auth fallback.
      // It prevents an admin-role request from racing the first Clerk token refresh.
      setApiUserEmail(isSignedIn ? user?.primaryEmailAddress?.emailAddress || '' : '')
      // Clerk refreshes expired tokens itself. Reusing a valid token keeps the
      // initial route and admin access check from waiting on another network call.
      const token = isSignedIn ? await getToken() : ''
      if (active) {
        setApiToken(token)
      }
    }

    syncToken()

    return () => {
      active = false
    }
  }, [getToken, isSignedIn, user?.primaryEmailAddress?.emailAddress] )

  return null
}

function ClerkWithRouter() {
  const navigate = useNavigate()

  return (
    <ClerkProvider
      publishableKey={clerkPublishableKey}
      routerPush={(to) => navigate(to)}
      routerReplace={(to) => navigate(to, { replace: true })}
      signInFallbackRedirectUrl="/account"
      signUpFallbackRedirectUrl="/account"
      signInForceRedirectUrl="/account"
      signUpForceRedirectUrl="/account"
      signInUrl="/login"
      signUpUrl="/register"
      afterSignOutUrl="/"
    >
      <ClerkTokenBridge />
      <App />
    </ClerkProvider>
  )
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {clerkPublishableKey ? (
      <BrowserRouter>
        <ClerkWithRouter />
      </BrowserRouter>
    ) : (
      <MissingClerkConfig />
    )}
  </React.StrictMode>,
)
