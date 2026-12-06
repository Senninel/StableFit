import { type Problem, parseProblem } from './problem-details'

/** Drops trailing slashes without a regex (a `/\/+$/` regex can backtrack on long inputs). */
function trimTrailingSlashes(value: string): string {
  let end = value.length
  while (end > 0 && value[end - 1] === '/') end--
  return value.slice(0, end)
}

const BASE_URL = trimTrailingSlashes(import.meta.env.VITE_API_URL ?? '')

/** Thrown for every non-2xx response, and with status 0 when the server can't be reached. */
export class ApiError extends Error {
  readonly status: number
  readonly problem: Problem | null

  constructor(status: number, problem: Problem | null, message?: string) {
    super(message ?? problem?.title ?? `Request failed with status ${status}`)
    this.name = 'ApiError'
    this.status = status
    this.problem = problem
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}

// A 401 from these endpoints means "wrong credentials", not "session expired": the form shows it.
const NO_REDIRECT_ENDPOINTS = new Set(['/api/auth/login', '/api/auth/register'])
const GUEST_PAGES = new Set(['/login', '/register'])

export function shouldRedirectOn401(url: string, currentPath: string): boolean {
  const path = url.replace(/^https?:\/\/[^/]+/, '').split('?')[0] ?? ''
  if (NO_REDIRECT_ENDPOINTS.has(path)) return false
  return !GUEST_PAGES.has(currentPath)
}

type UnauthorizedHandler = () => void

let onUnauthorized: UnauthorizedHandler = () => {
  const redirect = encodeURIComponent(window.location.pathname + window.location.search)
  window.location.assign(`/login?redirect=${redirect}`)
}

/** The app registers a handler that clears client session state and navigates to /login. */
export function setUnauthorizedHandler(handler: UnauthorizedHandler): void {
  onUnauthorized = handler
}

async function readBody(res: Response): Promise<unknown> {
  if (res.status === 204 || res.status === 205) return undefined
  const text = await res.text()
  if (!text) return undefined
  const contentType = res.headers.get('content-type') ?? ''
  if (contentType.includes('json')) {
    try {
      return JSON.parse(text) as unknown
    } catch {
      return text
    }
  }
  return text
}

/**
 * orval mutator. Sends the HttpOnly auth cookie with every request (`credentials: 'include'`);
 * the token is never read or stored in JS. Returns orval's fetch-client shape `{ data, status, headers }`.
 */
export const apiFetch = async <T>(url: string, options: RequestInit = {}): Promise<T> => {
  let res: Response
  try {
    res = await fetch(`${BASE_URL}${url}`, { ...options, credentials: 'include' })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError(0, null, 'Network error')
  }

  const body = await readBody(res)

  if (!res.ok) {
    if (res.status === 401 && shouldRedirectOn401(url, window.location.pathname)) {
      onUnauthorized()
    }
    throw new ApiError(res.status, parseProblem(body))
  }

  return { data: body, status: res.status, headers: res.headers } as T
}
