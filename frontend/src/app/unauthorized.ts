import type { createBrowserRouter } from 'react-router'

import type { LoggedOutState } from '@/shared/hooks/useLogout'

type AppRouter = Pick<ReturnType<typeof createBrowserRouter>, 'state' | 'navigate'>

/**
 * Session expired (a 401 from a protected endpoint): go to /login?redirect=… with
 * `{ loggedOut: true }`, like useLogout. The cache is not cleared here: clearing it while the
 * protected route is still mounted makes its guard refetch, get another 401 and redirect again.
 * GuestOnly clears it once /login is mounted. Several queries can fail at once, so a redirect
 * already on its way to /login is not started twice.
 */
export function createUnauthorizedHandler(router: AppRouter) {
  return () => {
    const { location, navigation } = router.state
    if (location.pathname === '/login' || navigation.location?.pathname === '/login') return
    const redirect = encodeURIComponent(location.pathname + location.search)
    const state: LoggedOutState = { loggedOut: true }
    void router.navigate(`/login?redirect=${redirect}`, { replace: true, state })
  }
}
