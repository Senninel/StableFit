import type { FieldErrors, FieldValues, Resolver } from 'react-hook-form'

/** Field errors from the server, remembered with the value that was rejected. */
export type ServerFieldErrors = Map<string, { value: unknown; message: string }>

/**
 * Wraps a resolver so a server error (e.g. "email already taken") survives blur re-validation
 * and stays until the user changes that field's value. Without this, `mode: 'onTouched'`
 * re-runs the client schema on blur and silently clears the server's message.
 */
export function withServerErrors<T extends FieldValues, TContext = unknown, TOutput = T>(
  resolver: Resolver<T, TContext, TOutput>,
  serverErrors: ServerFieldErrors,
): Resolver<T, TContext, TOutput> {
  return async (values, context, options) => {
    const result = await resolver(values, context, options)
    const extra: Record<string, { type: string; message: string }> = {}

    for (const [name, error] of serverErrors) {
      if ((values as Record<string, unknown>)[name] !== error.value) {
        serverErrors.delete(name)
      } else if (!(name in result.errors)) {
        extra[name] = { type: 'server', message: error.message }
      }
    }

    if (Object.keys(extra).length === 0) return result
    return { values: {}, errors: { ...result.errors, ...extra } as FieldErrors<T> }
  }
}
