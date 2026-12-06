import { defineConfig } from 'orval'

// Generates the typed API client + TanStack Query hooks from the running backend's Swagger spec.
// The API must be up (docker compose: http://localhost:5225). Override with API_SPEC_URL if needed.
const spec = process.env.API_SPEC_URL ?? 'http://localhost:5225/swagger/v1/swagger.json'

export default defineConfig({
  stablefit: {
    input: { target: spec },
    output: {
      mode: 'tags-split',
      target: 'src/api/generated/endpoints.ts',
      schemas: 'src/api/generated/model',
      client: 'react-query',
      httpClient: 'fetch',
      clean: true,
      override: {
        mutator: { path: 'src/api/client.ts', name: 'apiFetch' },
        query: { signal: true },
      },
    },
  },
})
