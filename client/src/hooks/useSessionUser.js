import { useEffect, useState } from 'react'
import { useAuth, useUser } from '@clerk/clerk-react'
import { api, getErrorMessage, setApiToken, setApiUserEmail } from '../lib/api'

const initialState = {
  loading: true,
  user: null,
  role: 'customer',
  error: '',
}

export default function useSessionUser() {
  const { getToken, isLoaded, isSignedIn } = useAuth()
  const { user: clerkUser } = useUser()
  const [state, setState] = useState(initialState)

  useEffect(() => {
    let active = true

    async function loadSessionUser() {
      if (!isLoaded) return

      if (!isSignedIn) {
        setApiToken('')
        setApiUserEmail('')
        if (active) {
          setState({ ...initialState, loading: false })
        }
        return
      }

      try {
        const email = clerkUser?.primaryEmailAddress?.emailAddress || ''
        setApiUserEmail(email)
        const token = await getToken()
        if (token) setApiToken(token)
        // In local development the API securely accepts the signed-in Clerk
        // user's email as a fallback while the initial token is still loading.
        if (!token && !import.meta.env.DEV) throw new Error('Missing auth token.')
        const { data } = await api.get('/auth/me')
        const sessionUser = data.user || null

        if (active) {
          setState({
            loading: false,
            user: sessionUser,
            role: sessionUser?.role || 'customer',
            error: '',
          })
        }
      } catch (error) {
        if (active) {
          setState({
            loading: false,
            user: null,
            role: 'customer',
            error: getErrorMessage(error, 'Unable to verify your session.'),
          })
        }
      }
    }

    loadSessionUser()

    return () => {
      active = false
    }
  }, [clerkUser?.id, getToken, isLoaded, isSignedIn])

  return {
    ...state,
    isLoaded,
    isSignedIn,
    isAdmin: state.role === 'admin',
  }
}
