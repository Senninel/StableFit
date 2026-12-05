import { useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'

import { getGetApiAuthMeQueryKey, useGetApiAuthMe } from '@/api/generated/auth/auth'

// The spec has no response schema for GET /api/auth/me (the controller returns an anonymous
// object), so the shape is validated here instead of trusting `void`.
export const currentUserSchema = z.object({
  userId: z.string(),
  email: z.string(),
  username: z.string(),
})

export type CurrentUser = z.infer<typeof currentUserSchema>

/** The signed-in user, from GET /api/auth/me. The JWT itself stays in the HttpOnly cookie. */
export function useCurrentUser({ enabled = true }: { enabled?: boolean } = {}) {
  return useGetApiAuthMe({
    query: {
      enabled,
      staleTime: 5 * 60_000,
      select: (response) => currentUserSchema.parse(response.data),
    },
  })
}

/** Drop the cached user so the next guard check asks the server again (after login/logout). */
export function useResetCurrentUser() {
  const queryClient = useQueryClient()
  return () => queryClient.removeQueries({ queryKey: getGetApiAuthMeQueryKey() })
}
