import { useNavigate } from 'react-router'
import { toast } from 'sonner'

import { usePostApiAuthLogout } from '@/api/generated/auth/auth'

export interface LoggedOutState {
  loggedOut: true
}

export function isLoggedOutState(state: unknown): state is LoggedOutState {
  return typeof state === 'object' && state !== null && 'loggedOut' in state
}

/**
 * Clears the auth cookie server-side, then goes to /login with `{ loggedOut: true }`.
 * The cache is cleared by GuestOnly once /login is mounted: clearing it here, while the
 * protected route is still mounted, would make its guard refetch /me and redirect on the 401.
 */
export function useLogout() {
  const mutation = usePostApiAuthLogout()
  const navigate = useNavigate()

  const logout = async () => {
    if (mutation.isPending) return
    try {
      await mutation.mutateAsync()
    } catch {
      toast.error('Nu am putut contacta serverul. Incearca din nou.')
      return
    }
    toast.success('Te-ai deconectat.')
    const state: LoggedOutState = { loggedOut: true }
    void navigate('/login', { replace: true, state })
  }

  return { logout, isPending: mutation.isPending }
}
