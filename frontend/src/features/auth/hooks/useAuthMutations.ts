import { usePostApiAuthLogin, usePostApiAuthRegister } from '@/api/generated/auth/auth'
import { useResetCurrentUser } from '@/shared/hooks/useCurrentUser'

/** Login sets the HttpOnly cookie; the cached /me is dropped so the guard re-checks it. */
export function useLogin() {
  const reset = useResetCurrentUser()
  return usePostApiAuthLogin({ mutation: { onSuccess: reset } })
}

export function useRegister() {
  const reset = useResetCurrentUser()
  return usePostApiAuthRegister({ mutation: { onSuccess: reset } })
}
