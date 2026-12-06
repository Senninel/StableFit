import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

// Removes every account the e2e suite registers (emails `e2e-…@exemplu.ro`, see helpers.ts),
// including leftovers from aborted runs. Runs psql inside the docker compose `postgres` service.
// Deleting the account is enough: user_profiles, nutrition_entries (the nutrition spec adds
// diary entries) and every Identity table that references AspNetUsers cascade on delete.
// The suite creates no matches.
const E2E_EMAIL_PATTERN = 'e2e-%@exemplu.ro'

const SQL = `DELETE FROM "AspNetUsers" WHERE "Email" LIKE '${E2E_EMAIL_PATTERN}';`

export default function globalTeardown() {
  const repoRoot = fileURLToPath(new URL('../..', import.meta.url))
  const user = process.env.POSTGRES_USER ?? 'stablefit'
  const db = process.env.POSTGRES_DB ?? 'stablefit'

  try {
    const out = execFileSync(
      'docker',
      [
        'compose',
        'exec',
        '-T',
        'postgres',
        'psql',
        '-U',
        user,
        '-d',
        db,
        '-v',
        'ON_ERROR_STOP=1',
        '-c',
        SQL,
      ],
      { cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    )
    console.log(`[e2e teardown] ${out.trim()} (${E2E_EMAIL_PATTERN})`)
  } catch (error) {
    // Don't fail the run over cleanup; say so loudly instead.
    const message = error instanceof Error ? error.message : String(error)
    console.warn(`[e2e teardown] Could not delete e2e accounts: ${message}`)
  }
}
