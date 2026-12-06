import { describe, expect, it } from 'vitest'

import { ApiError } from '@/api/client'

import {
  diaryErrorMessage,
  foodErrorMessage,
  isQuotaExceeded,
  QUOTA_MESSAGE,
  retryOnlyNetwork,
} from './errors'

const quota = new ApiError(503, { title: 'QUOTA_EXCEEDED', status: 503 })
const unavailable = new ApiError(503, { title: 'SERVICE_UNAVAILABLE', status: 503 })

describe('isQuotaExceeded', () => {
  it('is true only for the 503 with the quota title', () => {
    expect(isQuotaExceeded(quota)).toBe(true)
    expect(isQuotaExceeded(unavailable)).toBe(false)
    expect(isQuotaExceeded(new ApiError(503, null))).toBe(false)
    expect(isQuotaExceeded(new ApiError(402, { title: 'QUOTA_EXCEEDED' }))).toBe(false)
    expect(isQuotaExceeded(new Error('x'))).toBe(false)
  })
})

describe('retryOnlyNetwork', () => {
  it('retries an unreachable server once', () => {
    expect(retryOnlyNetwork(0, new ApiError(0, null))).toBe(true)
    expect(retryOnlyNetwork(1, new ApiError(0, null))).toBe(false)
  })

  it('never retries an HTTP error (each retry spends quota)', () => {
    expect(retryOnlyNetwork(0, quota)).toBe(false)
    expect(retryOnlyNetwork(0, unavailable)).toBe(false)
    expect(retryOnlyNetwork(0, new Error('x'))).toBe(false)
  })
})

describe('foodErrorMessage', () => {
  it('explains each failure in Romanian', () => {
    expect(foodErrorMessage(quota)).toBe(QUOTA_MESSAGE)
    expect(foodErrorMessage(new ApiError(0, null))).toMatch(/Verifica internetul/)
    expect(foodErrorMessage(new ApiError(404, null))).toMatch(/Nu am gasit valorile/)
    expect(foodErrorMessage(unavailable)).toMatch(/nu raspunde acum/)
    expect(foodErrorMessage(new ApiError(400, null))).toBe(
      'Nu am putut incarca alimentele. Reincearca.',
    )
  })
})

describe('diaryErrorMessage', () => {
  it('explains a failed diary load', () => {
    expect(diaryErrorMessage(new ApiError(0, null))).toMatch(/Verifica internetul/)
    expect(diaryErrorMessage(new ApiError(500, null))).toMatch(/Nu am putut incarca jurnalul/)
  })
})
