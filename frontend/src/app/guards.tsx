import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'

import { isApiError } from '@/api/client'
import { ErrorState } from '@/shared/components/ErrorState'
import { useCurrentUser } from '@/shared/hooks/useCurrentUser'
import { isLoggedOutState } from '@/shared/hooks/useLogout'
import { isMissingProfile, useMyProfile } from '@/shared/hooks/useMyProfile'
import { Skeleton } from '@/shared/ui/skeleton'

/** Shaped like AppLayout + a page header, so the shell doesn't jump when the session resolves. */
function PageSkeleton() {
  return (
    <div className="flex min-h-dvh flex-col" aria-busy="true">
      <span className="sr-only">Se incarca...</span>
      <div className="border-b border-border">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4 md:h-16 md:px-6">
          <Skeleton className="h-7 w-32" />
          <div className="flex gap-2">
            <Skeleton className="size-11 rounded-lg" />
            <Skeleton className="h-11 w-11 rounded-lg sm:w-28" />
          </div>
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-6xl flex-col p-4 md:py-6 md:pr-6 md:pl-58">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-9 w-48" />
            <Skeleton className="h-5 w-72 max-w-full" />
          </div>
          <Skeleton className="h-32 w-full rounded-xl" />
        </div>
      </div>
    </div>
  )
}

function isSessionExpired(error: unknown): boolean {
  return isApiError(error) && error.status === 401
}

/** Routes that need a session: asks GET /api/auth/me; 401 sends the user to /login. */
export function RequireAuth() {
  const me = useCurrentUser()

  if (me.isPending) return <PageSkeleton />

  if (me.isError) {
    // apiFetch has already called the unauthorized handler, which is redirecting to /login;
    // a second <Navigate> here would redirect twice.
    if (isSessionExpired(me.error)) return <PageSkeleton />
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

/**
 * The app shell needs a fitness profile. A user without one (404) goes to /onboarding, whether
 * they arrive from login, register, a refresh or a deep link.
 */
export function RequireProfile() {
  const profile = useMyProfile()

  if (profile.isPending) return <PageSkeleton />

  if (profile.isError) {
    if (isMissingProfile(profile.error)) return <Navigate to="/onboarding" replace />
    if (isSessionExpired(profile.error)) return <PageSkeleton />
    return (
      <div className="mx-auto w-full max-w-md p-4 pt-16">
        <ErrorState
          message="Nu am putut incarca profilul. Verifica conexiunea si incearca din nou."
          onRetry={() => void profile.refetch()}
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
