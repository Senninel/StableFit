import { keepPreviousData } from '@tanstack/react-query'

import {
  getGetApiNutritionFoodSpoonacularIdQueryKey,
  useGetApiNutritionFoodSpoonacularId,
  useGetApiNutritionSearch,
} from '@/api/generated/nutrition/nutrition'
import type { FoodNutritionDto, FoodSearchResultDto } from '@/api/generated/model'
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue'

import { retryOnlyNetwork } from '../lib/errors'

/** Wait after the last keystroke (or grams change) before asking Spoonacular. */
export const DEBOUNCE_MS = 400
/** Shorter queries are not sent: one letter matches half the database and spends quota. */
export const MIN_QUERY_LENGTH = 2
/** Same as SearchFoodQueryValidator.MaxQueryLength on the server. */
export const MAX_QUERY_LENGTH = 100

// Spoonacular's data does not change during a session, and every request spends the free
// key's small daily quota: keep answers for an hour.
const ONE_HOUR = 60 * 60_000

/**
 * GET /api/nutrition/search, sent only after typing stops for DEBOUNCE_MS and only for
 * MIN_QUERY_LENGTH characters or more. `isWaiting` is true while the typed text has not been
 * searched yet (debounce running or request in flight).
 */
export function useFoodSearch(text: string) {
  const query = text.trim()
  const debounced = useDebouncedValue(query, DEBOUNCE_MS)
  const enabled = debounced.length >= MIN_QUERY_LENGTH

  const search = useGetApiNutritionSearch(
    { query: debounced },
    {
      query: {
        enabled,
        staleTime: ONE_HOUR,
        gcTime: ONE_HOUR,
        retry: retryOnlyNetwork,
        select: (response): FoodSearchResultDto[] => {
          if (response.status !== 200) throw new Error(`Unexpected status ${response.status}`)
          return response.data
        },
      },
    },
  )

  return {
    search,
    /** The query the results belong to. */
    searchedQuery: debounced,
    tooShort: query.length < MIN_QUERY_LENGTH,
    isWaiting: query !== debounced || (enabled && search.isFetching),
  }
}

/**
 * GET /api/nutrition/food/{id}?grams=, debounced like the search. `grams` is null while the
 * typed amount is invalid (nothing is requested then). While a new amount loads, the values of
 * the previous amount of the same food stay on screen; `isStale` says they do not match yet.
 */
export function useFoodNutrition(spoonacularId: number, grams: number | null) {
  const debouncedGrams = useDebouncedValue(grams, DEBOUNCE_MS)
  const key = getGetApiNutritionFoodSpoonacularIdQueryKey(spoonacularId)[0]

  const food = useGetApiNutritionFoodSpoonacularId(
    spoonacularId,
    { grams: debouncedGrams ?? 100 },
    {
      query: {
        enabled: debouncedGrams !== null,
        staleTime: ONE_HOUR,
        gcTime: ONE_HOUR,
        retry: retryOnlyNetwork,
        // Keep showing the previous amount's values, but never another food's.
        placeholderData: (previous, previousQuery) =>
          previousQuery?.queryKey[0] === key ? keepPreviousData(previous) : undefined,
        select: (response): FoodNutritionDto => {
          if (response.status !== 200) throw new Error(`Unexpected status ${response.status}`)
          return response.data
        },
      },
    },
  )

  return {
    food,
    /** The values shown are not (yet) those of the amount typed. */
    isStale:
      grams === null || grams !== debouncedGrams || food.isPlaceholderData || food.isFetching,
  }
}
