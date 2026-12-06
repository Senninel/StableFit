import { useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { toast } from 'sonner'

import {
  type getApiUserProfilesMeResponse,
  getGetApiUserProfilesMeQueryKey,
  useDeleteApiUserProfilesMePreferredGym,
  usePutApiUserProfilesMePreferredGym,
} from '@/api/generated/user-profiles/user-profiles'
import type { GymDto, UserProfileDto } from '@/api/generated/model'

/** What the profile stores about the preferred gym. */
export interface SavedGym {
  name: string
  address: string | null
  latitude: number
  longitude: number
}

export function savedGymOf(profile: UserProfileDto | undefined): SavedGym | null {
  if (!profile?.preferredGymName) return null
  const { preferredGymLatitude: latitude, preferredGymLongitude: longitude } = profile
  if (latitude == null || longitude == null) return null
  return {
    name: profile.preferredGymName,
    address: profile.preferredGymAddress ?? null,
    latitude,
    longitude,
  }
}

function toSavedGym(gym: GymDto): SavedGym {
  return {
    name: gym.name,
    // OSM gyms without street tags come back with an empty address: store "no address".
    address: gym.address.trim() || null,
    latitude: gym.latitude,
    longitude: gym.longitude,
  }
}

/**
 * Sets the preferred gym with an optimistic update: the profile in the cache changes at once
 * (the page marks the new gym before the server answers), is rolled back if the PUT fails, and
 * is refetched afterwards so every screen (Profil too) shows what the server saved.
 * The success toast offers "Anuleaza", which puts the previous gym back (or clears it).
 */
export function useSetPreferredGym() {
  const queryClient = useQueryClient()
  const key = getGetApiUserProfilesMeQueryKey()
  const put = usePutApiUserProfilesMePreferredGym()
  const remove = useDeleteApiUserProfilesMePreferredGym()
  const [pendingGym, setPendingGym] = useState<GymDto | null>(null)
  // A ref, not state: a second tap in the same render must already see the first one.
  const busy = useRef(false)
  // Counts changes. Only the newest change's toast may undo: an older "Anuleaza" would
  // restore a gym from before a later change and silently overwrite it.
  const version = useRef(0)

  /** The cache holds orval's raw response; patch the DTO inside it. */
  const patchCache = (gym: SavedGym | null) => {
    queryClient.setQueryData<getApiUserProfilesMeResponse>(key, (old) =>
      old && old.status === 200
        ? {
            ...old,
            data: {
              ...old.data,
              preferredGymName: gym?.name ?? null,
              preferredGymAddress: gym?.address ?? null,
              preferredGymLatitude: gym?.latitude ?? null,
              preferredGymLongitude: gym?.longitude ?? null,
            },
          }
        : old,
    )
  }

  /** Saves `gym` (null = clear) optimistically. Resolves to false if the server refused. */
  const save = async (gym: SavedGym | null): Promise<boolean> => {
    // Stop an in-flight profile fetch from overwriting the optimistic value when it lands.
    await queryClient.cancelQueries({ queryKey: key })
    const snapshot = queryClient.getQueryData<getApiUserProfilesMeResponse>(key)
    patchCache(gym)
    try {
      if (gym) await put.mutateAsync({ data: gym })
      else await remove.mutateAsync()
      return true
    } catch {
      queryClient.setQueryData(key, snapshot)
      return false
    } finally {
      void queryClient.invalidateQueries({ queryKey: key, refetchType: 'all' })
    }
  }

  const undo = async (previous: SavedGym | null) => {
    if (busy.current) return
    busy.current = true
    const ok = await save(previous)
    busy.current = false
    if (!ok) toast.error('Nu am putut anula schimbarea. Incearca din nou.')
    else if (previous) toast.success('Am pus inapoi sala de dinainte.')
    else toast.success('Nu mai ai o sala aleasa.')
  }

  const setGym = async (gym: GymDto, previous: SavedGym | null) => {
    if (busy.current) return
    busy.current = true
    setPendingGym(gym)
    const ok = await save(toSavedGym(gym))
    busy.current = false
    setPendingGym(null)
    if (!ok) {
      toast.error('Nu am putut salva sala. Incearca din nou.')
      return
    }
    const current = ++version.current
    const toastId = `preferred-gym-${current}`
    toast.dismiss(`preferred-gym-${current - 1}`)
    toast.success('Sala ta a fost schimbata.', {
      id: toastId,
      description: gym.name,
      action: {
        label: 'Anuleaza',
        onClick: () => {
          if (current === version.current) void undo(previous)
        },
      },
    })
  }

  return { setGym, pendingGym }
}
