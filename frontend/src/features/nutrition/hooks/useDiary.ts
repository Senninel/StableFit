import { useQueryClient } from '@tanstack/react-query'
import { useRef } from 'react'
import { toast } from 'sonner'

import {
  deleteApiNutritionDiaryId,
  type getApiNutritionDiaryResponse,
  getGetApiNutritionDiaryQueryKey,
  postApiNutritionDiary,
  useGetApiNutritionDiary,
} from '@/api/generated/nutrition/nutrition'
import type { AddNutritionEntryRequest, NutritionEntryDto } from '@/api/generated/model'

import { displayFoodName } from '../lib/summary'

/** Cache key of one day's diary (the date is the local yyyy-MM-dd). */
export const diaryKey = (date: string) => getGetApiNutritionDiaryQueryKey({ date })

/** GET /api/nutrition/diary?date=yyyy-MM-dd: the user's entries for one local day. */
export function useDiary(date: string) {
  return useGetApiNutritionDiary(
    { date },
    {
      query: {
        select: (response): NutritionEntryDto[] => {
          if (response.status !== 200) throw new Error(`Unexpected status ${response.status}`)
          return response.data
        },
      },
    },
  )
}

/**
 * POST /api/nutrition/diary. Always sends every [JsonRequired] field (mealType, calories and the
 * three macros) plus the day, so the server never falls back to its own (UTC) date.
 */
export function useAddEntry() {
  const queryClient = useQueryClient()
  return async (request: AddNutritionEntryRequest & { date: string }) => {
    const response = await postApiNutritionDiary(request)
    await queryClient.invalidateQueries({ queryKey: diaryKey(request.date) })
    return response
  }
}

/** The fields needed to add an entry again (undo of a delete). */
export function toAddRequest(
  entry: NutritionEntryDto,
): AddNutritionEntryRequest & { date: string } {
  return {
    mealType: entry.mealType,
    foodName: entry.foodName,
    calories: entry.calories,
    proteinGrams: entry.proteinGrams,
    carbGrams: entry.carbGrams,
    fatGrams: entry.fatGrams,
    servingDescription: entry.servingDescription ?? null,
    date: entry.date,
  }
}

/**
 * Deletes an entry at once (optimistic: it leaves the list before the server answers) and
 * offers "Anuleaza" in the toast instead of asking "are you sure?". Undo adds the same food
 * again: it gets a new id. If the DELETE fails, the entry comes back and an error toast says so.
 */
export function useDeleteEntry() {
  const queryClient = useQueryClient()
  // Ids being deleted right now: a double tap on the bin sends one DELETE.
  const pending = useRef(new Set<string>())

  /** The cache holds orval's raw response; patch the list inside it. */
  const patch = (date: string, change: (list: NutritionEntryDto[]) => NutritionEntryDto[]) => {
    queryClient.setQueryData<getApiNutritionDiaryResponse>(diaryKey(date), (old) =>
      old?.status === 200 ? { ...old, data: change(old.data) } : old,
    )
  }

  const undo = async (entry: NutritionEntryDto) => {
    try {
      await postApiNutritionDiary(toAddRequest(entry))
      toast.success('Am pus inapoi alimentul.', { description: displayFoodName(entry.foodName) })
    } catch {
      toast.error('Nu am putut pune inapoi alimentul. Adauga-l din nou.')
    } finally {
      await queryClient.invalidateQueries({ queryKey: diaryKey(entry.date) })
    }
  }

  return async (entry: NutritionEntryDto) => {
    if (pending.current.has(entry.id)) return
    pending.current.add(entry.id)
    const key = diaryKey(entry.date)
    // Stop an in-flight diary fetch from putting the entry back when it lands.
    await queryClient.cancelQueries({ queryKey: key })
    patch(entry.date, (list) => list.filter((e) => e.id !== entry.id))

    try {
      await deleteApiNutritionDiaryId(entry.id)
    } catch {
      patch(entry.date, (list) => (list.some((e) => e.id === entry.id) ? list : [...list, entry]))
      toast.error('Nu am putut sterge alimentul. Incearca din nou.')
      return
    } finally {
      pending.current.delete(entry.id)
      void queryClient.invalidateQueries({ queryKey: key })
    }

    let undone = false
    toast.success('Aliment sters.', {
      id: `diary-delete-${entry.id}`,
      description: displayFoodName(entry.foodName),
      action: {
        label: 'Anuleaza',
        onClick: () => {
          // One undo per toast, even after a double tap.
          if (undone) return
          undone = true
          void undo(entry)
        },
      },
    })
  }
}
