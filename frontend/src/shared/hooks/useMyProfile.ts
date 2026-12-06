import { useQueryClient } from '@tanstack/react-query'

import { isApiError } from '@/api/client'
import {
  getGetApiUserProfilesMeQueryKey,
  useGetApiUserProfilesMe,
} from '@/api/generated/user-profiles/user-profiles'
import type { UserProfileDto } from '@/api/generated/model'

/**
 * The signed-in user's fitness profile, from GET /api/user-profiles/me. A 404 means the user
 * has no profile yet (they go to onboarding); the query client does not retry 4xx, so that
 * answer arrives at once.
 */
export function useMyProfile({ enabled = true }: { enabled?: boolean } = {}) {
  return useGetApiUserProfilesMe({
    query: {
      enabled,
      staleTime: 5 * 60_000,
      // apiFetch throws on every non-2xx; the check only narrows the generated union.
      select: (response): UserProfileDto => {
        if (response.status !== 200) throw new Error(`Unexpected profile status ${response.status}`)
        return response.data
      },
    },
  })
}

export function isMissingProfile(error: unknown): boolean {
  return isApiError(error) && error.status === 404
}

/** Refetch the profile (including inactive observers) and wait for it, e.g. after a save. */
export function useRefreshMyProfile() {
  const queryClient = useQueryClient()
  return () =>
    queryClient.invalidateQueries({
      queryKey: getGetApiUserProfilesMeQueryKey(),
      refetchType: 'all',
    })
}
