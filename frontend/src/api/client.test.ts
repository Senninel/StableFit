import { beforeEach, describe, expect, it, vi } from 'vitest'

import { jsonResponse } from '@/test/render'

import { ApiError, apiFetch, setUnauthorizedHandler, shouldRedirectOn401 } from './client'

describe('shouldRedirectOn401', () => {
  it.each([
    ['/api/auth/me', '/', true],
    ['http://localhost:5225/api/auth/me', '/profil', true],
    ['/api/auth/login', '/', false],
    ['/api/auth/register?x=1', '/', false],
    ['/api/auth/me', '/login', false],
    ['/api/auth/me', '/register', false],
  ])('%s on %s -> %s', (url, path, expected) => {
    expect(shouldRedirectOn401(url, path)).toBe(expected)
  })
})

describe('apiFetch', () => {
  const handler = vi.fn()
  beforeEach(() => {
    handler.mockReset()
    setUnauthorizedHandler(handler)
    window.history.replaceState(null, '', '/')
  })

  it('sends cookies and returns { data, status, headers }', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { userId: '1' }))
    vi.stubGlobal('fetch', fetchMock)

    const res = await apiFetch<{ data: unknown; status: number }>('/api/auth/me', { method: 'GET' })

    expect(res).toMatchObject({ data: { userId: '1' }, status: 200 })
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/auth\/me$/),
      expect.objectContaining({ credentials: 'include', method: 'GET' }),
    )
  })

  it('returns undefined data for 204', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })))
    await expect(apiFetch('/api/auth/logout', { method: 'POST' })).resolves.toMatchObject({
      data: undefined,
      status: 204,
    })
  })

  it('throws ApiError with parsed ProblemDetails for 400', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse(400, { status: 400, errors: { Email: ['bad'] } })),
    )
    const error = await apiFetch('/api/auth/register', {}).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).status).toBe(400)
    expect((error as ApiError).problem?.errors).toEqual({ Email: ['bad'] })
    expect(handler).not.toHaveBeenCalled()
  })

  it('calls the unauthorized handler on 401 from a protected endpoint', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 401 })))
    await expect(apiFetch('/api/auth/me', {})).rejects.toMatchObject({ status: 401 })
    expect(handler).toHaveBeenCalledOnce()
  })

  it('does not redirect on a wrong-password 401 from login', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(401, { status: 401 })))
    await expect(apiFetch('/api/auth/login', {})).rejects.toMatchObject({ status: 401 })
    expect(handler).not.toHaveBeenCalled()
  })

  it('turns a network failure into ApiError status 0', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(apiFetch('/api/auth/me', {})).rejects.toMatchObject({ status: 0 })
  })
})
