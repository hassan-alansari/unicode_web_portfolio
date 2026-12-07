# Husky Investments

Research terminal for exploring selected US stocks, ETFs, major indices, market news, and SEC-reported company facts without executing trades.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm --filter @workspace/husky-investments run dev` — run the web app
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- OpenRouter is provided through Replit AI Integrations; the assistant currently uses `openai/gpt-6-luna`, and model use is billed to project credits.

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/husky-investments/` — React/Vite interface and theme
- `artifacts/api-server/src/lib/market-data.ts` — Yahoo Finance and SEC data adapters
- `artifacts/api-server/src/routes/` — market data and AI endpoints
- `lib/api-spec/openapi.yaml` — source of truth for API contracts
- `lib/api-client-react/` and `lib/api-zod/` — generated frontend hooks and validation schemas

## Architecture decisions

- Market quotes and news use Yahoo Finance's public endpoints as best-effort data; rate limits or provider changes must surface as unavailable states.
- SEC facts resolve symbols through the SEC ticker directory and read supported US-GAAP and IFRS standard facts; unsupported filings return a clear notice rather than fabricated financials.
- Watchlists, saved notes, theme, and navigation preferences remain browser-local; the app does not imply account sync.
- AI chat retrieves current app data server-side and uses OpenRouter through Replit AI Integrations; never call the model directly from the browser.

## Product

Market overview, security analysis, historical price charts, company news, SEC financial facts, a bounded screener, quote/fact comparisons, local watchlists and saved research, and an evidence-grounded research assistant.

## User preferences

- Financial data must not be fabricated; identify sources and data freshness and show unavailable fields plainly.
- This is a research tool, not a broker or personalized financial adviser.
- During assistant testing, use at most 70% of the available test quota; if remaining quota cannot be verified, do not send more test calls.

## Gotchas

- Regenerate API clients and validation schemas after every OpenAPI change.
- Keep all external data and AI calls on the API server; the browser must never receive provider credentials.
- Yahoo Finance endpoints are unofficial and may be delayed, rate-limited, or unavailable.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
