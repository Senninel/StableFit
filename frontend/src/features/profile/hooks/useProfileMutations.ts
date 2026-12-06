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
 * Onboarding creates the whole profile in one POST /api/user-profiles (account fields plus
 * goal, body data and schedule): it either exists complete or not at all, so a retry after a
 * failure is simply the same POST again.
 */
export function useCreateProfile() {
  const post = usePostApiUserProfiles()
  const refresh = useRefreshMyProfile()

  const create = async (data: CreateUserProfileRequest) => {
    await post.mutateAsync({ data })
    // Wait for the fresh profile, or RequireProfile would see the cached 404 and send the
    // user straight back to onboarding.
    await refresh()
  }

  return { create, isPending: post.isPending }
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
