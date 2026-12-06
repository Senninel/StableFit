import { useQueryClient } from '@tanstack/react-query'

import { getGetApiAuthMeQueryKey, useGetApiAuthMe } from '@/api/generated/auth/auth'
import type { AuthUserDto } from '@/api/generated/model'

export type CurrentUser = AuthUserDto

/** The signed-in user, from GET /api/auth/me. The JWT itself stays in the HttpOnly cookie. */
export function useCurrentUser({ enabled = true }: { enabled?: boolean } = {}) {
  return useGetApiAuthMe({
    query: {
      enabled,
      staleTime: 5 * 60_000,
      // apiFetch throws on every non-2xx, so only the 200 branch reaches here; the check narrows
      // the generated union (200 | 401) for the type checker.
      select: (response): CurrentUser => {
        if (response.status !== 200) throw new Error(`Unexpected /me status ${response.status}`)
        return response.data
      },
    },
  })
}

/** Drop the cached user so the next guard check asks the server again (after login/logout). */
export function useResetCurrentUser() {
  const queryClient = useQueryClient()
  return () => queryClient.removeQueries({ queryKey: getGetApiAuthMeQueryKey() })
}
