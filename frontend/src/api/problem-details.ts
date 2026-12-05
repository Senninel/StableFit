import { z } from 'zod'

/** RFC 7807 ProblemDetails, plus the `errors` map that ASP.NET adds to 400 validation responses. */
export const problemDetailsSchema = z.looseObject({
  type: z.string().nullish(),
  title: z.string().nullish(),
  status: z.number().nullish(),
  detail: z.string().nullish(),
  errors: z.record(z.string(), z.array(z.string())).nullish(),
})

export type Problem = z.infer<typeof problemDetailsSchema>

export function parseProblem(body: unknown): Problem | null {
  const result = problemDetailsSchema.safeParse(body)
  return result.success ? result.data : null
}
