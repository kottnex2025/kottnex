import { SignIn, useAuth } from '@clerk/clerk-react'
import { Navigate, useLocation } from 'react-router-dom'
import Seo from '../components/Seo'

export default function Login() {
  const { isLoaded, isSignedIn } = useAuth()
  const location = useLocation()
  const redirectUrl = location.state?.from || '/account'

  if (isLoaded && isSignedIn) {
    return <Navigate to={redirectUrl} replace />
  }

  return (
    <>
      <Seo
        title="Login | KOTTNEX Account"
        description="Sign in to your KOTTNEX account to access checkout, profile details, and order history."
        keywords="KOTTNEX login, KOTTNEX account, fashion store login, online shopping account"
      />
      <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="panel bg-slate-950 p-8 text-white sm:p-10">
            <p className="text-xs uppercase tracking-[0.35em] text-brand-soft">Welcome back</p>
            <h1 className="mt-4 font-display text-4xl font-bold">Sign in securely with Clerk.</h1>
            <p className="mt-5 text-sm leading-7 text-slate-300">Your account, checkout, and order dashboard are protected with managed authentication.</p>
          </div>

          <div className="panel flex justify-center p-6 sm:p-10">
            <SignIn
              routing="path"
              path="/login"
              signUpUrl="/register"
              afterSignInUrl={redirectUrl}
              fallbackRedirectUrl={redirectUrl}
              forceRedirectUrl={redirectUrl}
              appearance={{
                elements: {
                  rootBox: 'w-full',
                  cardBox: 'shadow-none border-0',
                  card: 'shadow-none border-0',
                },
              }}
            />
          </div>
        </div>
      </div>
    </>
  )
}
