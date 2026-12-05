import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'

import { isApiError } from '@/api/client'
import { ErrorState } from '@/shared/components/ErrorState'
import { useCurrentUser } from '@/shared/hooks/useCurrentUser'
import { isLoggedOutState } from '@/shared/hooks/useLogout'
import { Skeleton } from '@/shared/ui/skeleton'

function PageSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 md:p-6" aria-busy="true">
      <span className="sr-only">Se incarca...</span>
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-9 w-48" />
          <Skeleton className="h-5 w-72 max-w-full" />
        </div>
        <Skeleton className="size-11 rounded-lg" />
      </div>
      <Skeleton className="h-32 w-full rounded-xl" />
    </div>
  )
}

/** Routes that need a session: asks GET /api/auth/me; 401 sends the user to /login. */
export function RequireAuth() {
  const location = useLocation()
  const me = useCurrentUser()

  if (me.isPending) return <PageSkeleton />

  if (me.isError) {
    if (isApiError(me.error) && me.error.status === 401) {
      const redirect = encodeURIComponent(location.pathname + location.search)
      return <Navigate to={`/login?redirect=${redirect}`} replace />
    }
    return (
      <div className="mx-auto w-full max-w-md p-4 pt-16">
        <ErrorState
          message="Nu am putut verifica sesiunea. Verifica conexiunea si incearca din nou."
          onRetry={() => void me.refetch()}
        />
      </div>
    )
  }

  return <Outlet />
}

/** /login and /register: an already signed-in user goes straight home. The form shows meanwhile. */
export function GuestOnly() {
  const location = useLocation()
  const queryClient = useQueryClient()
  // Just logged out: skip the /me check and forget everything cached for the previous user.
  const loggedOut = isLoggedOutState(location.state)
  const me = useCurrentUser({ enabled: !loggedOut })

  useEffect(() => {
    if (loggedOut) queryClient.clear()
  }, [loggedOut, queryClient])

  if (!loggedOut && me.isSuccess) return <Navigate to="/" replace />
  return <Outlet />
}
