import { isApiError } from '@/api/client'

/** Title the API puts on the 503 ProblemDetails when Spoonacular's daily quota is used up. */
export const QUOTA_EXCEEDED = 'QUOTA_EXCEEDED'

/** Spoonacular (the food database behind search and food values) refused: daily quota used up. */
export function isQuotaExceeded(error: unknown): boolean {
  return isApiError(error) && error.status === 503 && error.problem?.title === QUOTA_EXCEEDED
}

export const QUOTA_MESSAGE =
  'Baza de alimente a atins limita zilnica de cautari. Incearca din nou maine. Ce ai notat deja poti vedea si sterge in continuare.'

/**
 * Spoonacular-backed calls (search, food values) are retried once only when the server could
 * not be reached. Never after an HTTP error: each retry would spend the small daily quota
 * again, and a 503 will not fix itself in a second.
 */
export function retryOnlyNetwork(failureCount: number, error: unknown): boolean {
  return isApiError(error) && error.status === 0 && failureCount < 1
}

/** A plain Romanian reason for a failed food search or food lookup. */
export function foodErrorMessage(error: unknown): string {
  if (isQuotaExceeded(error)) return QUOTA_MESSAGE
  if (isApiError(error) && error.status === 0) {
    return 'Nu ne putem conecta la server. Verifica internetul si reincearca.'
  }
  if (isApiError(error) && error.status === 404) {
    return 'Nu am gasit valorile nutritionale pentru acest aliment. Alege alt rezultat.'
  }
  if (isApiError(error) && error.status >= 500) {
    return 'Baza de alimente nu raspunde acum. Reincearca peste un minut.'
  }
  return 'Nu am putut incarca alimentele. Reincearca.'
}

/** A plain Romanian reason for a diary that did not load. */
export function diaryErrorMessage(error: unknown): string {
  if (isApiError(error) && error.status === 0) {
    return 'Nu ne putem conecta la server. Verifica internetul si reincearca.'
  }
  return 'Nu am putut incarca jurnalul pentru aceasta zi. Reincearca.'
}
