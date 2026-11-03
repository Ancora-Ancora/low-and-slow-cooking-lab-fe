# low-and-slow-cooking-lab-fe

React + Vite + TypeScript single-page app. It talks to the FastAPI backend (be) only through relative `/api/...` URLs.
Rationale: ADR-0002 (stack) and ADR-0003 (be serves everything under `/api`, fe uses relative URLs, no CORS) in the orchestrator repo's `docs/adr/`.

## Stack

React 19, Vite, TypeScript, Vitest + Testing Library (jsdom), ESLint (flat config, `eslint-config-prettier` last), Prettier (defaults). Package manager: pnpm.

**pnpm is pinned to 10** (`"packageManager": "pnpm@10.34.9"`). Corepack's default pnpm 12 does not run on Node 22.22. Do not upgrade it. Node is `>=22 <23` (`.nvmrc`).

## Layout

- `src/api/` fetch modules, one per backend resource; they call relative `/api/...` URLs only.
- `src/components/` React components.
- `src/test/setup.ts` Vitest setup (jest-dom matchers).
- `vite-proxy.ts` dev-proxy error handler (`answerBadGateway`).

## Dev proxy

`vite.config.ts` proxies `/api` to the backend (default `http://localhost:8000`, no path rewrite). Override with the env variable `API_PROXY_TARGET`; it is read in `vite.config.ts` only and is not exposed to client code.

When the backend is unreachable the proxy answers `502 Bad Gateway`. The backend itself never emits `502`, `503` or `504`, so the client treats those three statuses as "backend unreachable".

## Commands

- `pnpm install`
- `pnpm dev` dev server on port 5173
- `pnpm test` Vitest, single run
- `pnpm lint`
- `pnpm format` / `pnpm format:check`
- `pnpm build` type-check (`tsc -b`) and production build
