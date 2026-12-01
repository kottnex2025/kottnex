import { SignUp, useAuth } from '@clerk/clerk-react'
import { Navigate } from 'react-router-dom'
import Seo from '../components/Seo'

export default function Register() {
  const { isLoaded, isSignedIn } = useAuth()

  if (isLoaded && isSignedIn) {
    return <Navigate to="/account" replace />
  }

  return (
    <>
      <Seo
        title="Sign Up | Create a KOTTNEX Account"
        description="Create a KOTTNEX account to save favorites, manage checkout, and access your shopping profile."
        keywords="KOTTNEX signup, create KOTTNEX account, fashion ecommerce account, online shopping registration"
      />
      <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="panel order-2 flex justify-center p-6 sm:p-10 lg:order-1">
            <SignUp
              routing="path"
              path="/register"
              signInUrl="/login"
              afterSignUpUrl="/account"
              fallbackRedirectUrl="/account"
              forceRedirectUrl="/account"
              appearance={{
                elements: {
                  rootBox: 'w-full',
                  cardBox: 'shadow-none border-0',
                  card: 'shadow-none border-0',
                },
              }}
            />
          </div>

          <div className="panel order-1 bg-clay p-8 lg:order-2">
            <p className="text-xs uppercase tracking-[0.35em] text-slate-700">Account features</p>
            <h1 className="mt-4 font-display text-4xl font-bold text-slate-950">Create one secure account for checkout and order tracking.</h1>
            <div className="mt-6 space-y-4 text-sm leading-7 text-slate-700">
              <p>Managed login and signup through Clerk.</p>
              <p>Protected account and checkout routes.</p>
              <p>Session token sent to backend APIs automatically.</p>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
