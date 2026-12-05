import { useRef } from 'react'
import { toast } from 'sonner'

import {
  useDeleteApiUserProfilesMePreferredGym,
  usePostApiUserProfiles,
  usePutApiUserProfilesMe,
  usePutApiUserProfilesMePreferredGym,
} from '@/api/generated/user-profiles/user-profiles'
import type {
  CreateUserProfileRequest,
  UpdateMyUserProfileRequest,
  UserProfileDto,
} from '@/api/generated/model'
import { useRefreshMyProfile } from '@/shared/hooks/useMyProfile'

/** PUT /api/user-profiles/me, then refetch the cached profile. */
export function useSaveProfile() {
  const put = usePutApiUserProfilesMe()
  const refresh = useRefreshMyProfile()

  const save = async (data: UpdateMyUserProfileRequest) => {
    await put.mutateAsync({ data })
    await refresh()
  }

  return { save, isPending: put.isPending }
}

/**
 * Onboarding needs two calls: POST /api/user-profiles only takes username, name and email, so
 * goal, body data and schedule follow in PUT /me. If the POST succeeds and the PUT fails,
 * a retry must not POST again (that would be a 409), so the hook remembers the profile exists
 * and only repeats the PUT.
 */
export function useCreateProfile() {
  const post = usePostApiUserProfiles()
  const put = usePutApiUserProfilesMe()
  const refresh = useRefreshMyProfile()
  const created = useRef(false)

  const create = async (account: CreateUserProfileRequest, details: UpdateMyUserProfileRequest) => {
    if (!created.current) {
      await post.mutateAsync({ data: account })
      created.current = true
    }
    await put.mutateAsync({ data: details })
    // Wait for the fresh profile, or RequireProfile would see the cached 404 and send the
    // user straight back to onboarding.
    await refresh()
  }

  return { create, isPending: post.isPending || put.isPending }
}

/**
 * Clears the preferred gym at once (no confirm dialog) and offers "Anuleaza" in the toast,
 * which puts the same gym back with PUT me/preferred-gym.
 */
export function useClearPreferredGym() {
  const remove = useDeleteApiUserProfilesMePreferredGym()
  const restore = usePutApiUserProfilesMePreferredGym()
  const refresh = useRefreshMyProfile()

  const clear = async (profile: UserProfileDto) => {
    if (remove.isPending) return
    const { preferredGymName: name, preferredGymAddress: address } = profile
    const { preferredGymLatitude: latitude, preferredGymLongitude: longitude } = profile
    try {
      await remove.mutateAsync()
    } catch {
      toast.error('Nu am putut sterge sala preferata. Incearca din nou.')
      return
    }
    await refresh()

    const canUndo = !!name && latitude != null && longitude != null
    toast.success('Sala preferata a fost stearsa.', {
      action: canUndo
        ? {
            label: 'Anuleaza',
            onClick: () => {
              void restore
                .mutateAsync({ data: { name, address, latitude, longitude } })
                .then(refresh)
                .then(() => toast.success('Sala preferata a fost pusa inapoi.'))
                .catch(() => toast.error('Nu am putut pune sala inapoi. Alege-o din nou.'))
            },
          }
        : undefined,
    })
  }

  return { clear, isPending: remove.isPending }
}
