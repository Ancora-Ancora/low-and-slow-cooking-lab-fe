# low-and-slow-cooking-lab-fe

React + Vite + TypeScript single-page app. It talks to the FastAPI backend (be) only through same-origin `/api/...` URLs.
Rationale: ADR-0002 (stack) and ADR-0003 (be serves everything under `/api`, fe uses same-origin URLs, no CORS) in the orchestrator repo `low-and-slow-cooking-lab`, `docs/adr/`.

## Stack

React 19, Vite, TypeScript, TanStack Query, React Router (data mode), openapi-fetch, Vitest + Testing Library (jsdom), ESLint (flat config, `eslint-config-prettier` last), Prettier (defaults). Package manager: pnpm.

**pnpm is pinned to 10** (`"packageManager": "pnpm@10.34.9"`). Corepack's default pnpm 12 does not run on Node 22.22. Do not upgrade it. Node is `>=22 <23` (`.nvmrc`).

## Layout

- `src/app/` the shell: `main.tsx` (entry), `router.tsx` (composes features: `appRoutes([...])` wraps pages in `RootLayout` and `RouteError`, adds the `NotFound` catch-all; exports `routes`: home under `RequireUser`, welcome under `RedirectSignedIn`, health at `/status` unguarded), `RequireUser.tsx` / `RedirectSignedIn.tsx` (guards driven by `useMe`; the home reads the user from `RequireUser`'s outlet context), `RootLayout.tsx` (the phone-column frame: header with `BackButton.tsx`, which is hidden on `/` and `/welcome`, and the account menu; `<main>` wrapped in `OfflineGate.tsx`), `NotFound.tsx`, `RouteError.tsx`, `providers.tsx` (`AppProviders`, the `QueryClientProvider`), `queryClient.ts` (`createQueryClient`: `retry: false`, `refetchOnWindowFocus: false`; query/mutation `onError` sets `["me"]` to `null` on a 401 `ApiError`), `theme.css` (the ember palette, then semantic `--color-*` and `--chart-*` tokens for light and dark through `prefers-color-scheme`, and `--touch-target`; components use only the semantic tokens), `index.css`.
- `src/features/<x>/` one folder per backend resource or page: `api.ts` (the only module that calls the HTTP client), `hooks/` (`useX` hooks wrapping TanStack Query; query keys are defined there), `components/` (CSS Modules co-located as `X.module.css`), `routes.tsx`. The features:
  - `features/account/` the signed-in user, with no routes: `api.ts` (`getMe` returns `null` on `401`, `setLanguage`, `setUnits`, `logout`), `hooks/useMe.ts` (`useMe`, `ME_QUERY_KEY`), `hooks/useLanguage.ts` (applies the saved language and saves a change with `PATCH /api/me`), `hooks/useUnits.ts` (`useSetUnits`, saves the display units with `PATCH /api/me`), `components/AccountMenu.tsx` (name, language, units radio group, sign out);
  - `features/welcome/` the public `/welcome` page: `components/WelcomePage.tsx`, `signInHref.ts` (`safeNext`, `signInHref`, the sign-in link to `/api/auth/login`);
  - `features/home/` the `/` page, no backend resource: `components/HomePage.tsx` (greeting, empty text, the "Browse cuts" link to `/animals`);
  - `features/health/` the `/status` page (service health);
  - `features/cooks/` the cooks (all routes under `RequireUser`): `api.ts` (`listCooks`, `getCook`, `createCook`, `updateCook`, `cookedAgain`, `deleteCook`, `setCookOrder`, `getCookFacets`; re-exports the schema types `Cook`, `CookCreate`, `CookUpdate`, `CookedAgain`, `CookFacets`, `CookListOrder`, `CookListParams`), `cookName.ts` (`cookName`: the cook's name, else its cut's name), `hooks/useCooks.ts` (`COOKS_QUERY_KEY = ["cooks"]`, which every mutation invalidates; `useCooks(params)` with `keepPreviousData`, `useCook(id)` `throwOnError` except on a 401, `useCookFacets`, `useUpdateCook(id)`, `useDeleteCook(id, leave)`: `leave` runs only after the request succeeded, the cook's queries are dropped once its page has unmounted), `components/CookPage.tsx` (`/cooks/:cookId`: name, cut link, animal, method, the measures it has through `formatMeasure` in the user's units, time, rating, last cooked as a local date, notes; favorite toggle, Edit link, Delete with `window.confirm` then home; reads `Me` from `RequireUser`'s outlet context), `components/Flames.tsx` (read-only rating), `routes.tsx` (`cooksRoutes`);
  - `features/catalog/` the meat catalog (all routes under `RequireUser`): `api.ts` (`listAnimals`, `getChart`, `getCut`, `searchCatalog`, `addAnimal`, `addCut`, `renameAnimal`, `renameCut`, `deleteAnimal`, `deleteCut`; re-exports the schema types `Animal`, `Chart`, `Cut`, `CutDetail`, `Names`, ...), `hooks/useCatalog.ts` (`CATALOG_QUERY_KEY = ["catalog"]`, which adds, renames and deletes invalidate; `useAnimals`, `useChart(id, { enabled })`, `useCut(id)`, all `throwOnError` except on a 401, which the guard turns into the welcome page), `components/ButcherChart.tsx` (inlines `drawings/<chartId>.svg`, renders nothing when there is none; each area whose number is in `cuts` gets `role="link"`, `tabindex`, the cut name as `aria-label`, and click/Enter call `onSelect(cutId)` by delegation; `highlight` numbers get the `--chart-highlight` fill and a thicker stroke, and while any are set the wrapper's `dimmed` class fills every other area with `--chart-area`), `components/AnimalsPage.tsx` (`/animals`, tiles linking to `/animals/<id>`), `components/AnimalPage.tsx` (`/animals/:animalId`: style radio group, chart, `CutList.tsx`; unknown id throws `ApiError` 404), `components/CutPage.tsx` (`/cuts/:cutId`: facts, synonyms, the chart with the cut's own area or a composite's parts highlighted, Rename and Delete for custom cuts; keeps the cut's style when leaving for its animal), `hooks/useCatalogMutations.ts` (one `useMutation` per add, rename and delete, each invalidating `CATALOG_QUERY_KEY`; the delete hooks take a `leave` callback that navigates away before the refetch), `components/NameForm.tsx` (`NameForm`: one name field, `maxLength` 60, a `409` shows a message and a link to `error.existing`; `NameAction`: a button that opens it inline; used for "Add animal", "Add cut" and "Rename", while "Delete" is a `window.confirm`; Rename and Delete show only for `custom` animals and cuts), `components/CatalogSearch.tsx` (search field on `/animals`: 300 ms `useDebounced`, `useCatalogSearch` keyed `["catalog","search",q]` with `keepPreviousData`, add-as-animal / add-as-cut offers when not `exact`; `ChartPicker.tsx` lists every chart as "animal · style", one add at a time; `failure.ts` maps an add error to a message), `styleChoice.ts` (`readStyle`/`saveStyle`, sessionStorage `lsl.catalog.style`), `routes.tsx` (`catalogRoutes`), and `drawings/`: `catalog-areas.json` (generated by `pnpm gen:catalog`: per chart id, the cut numbers that have a drawn area), the butcher charts `<chart-id>.svg` (side view, head left, `viewBox="0 0 400 240"`, one `<path data-cut="N">` per area, inner muscles dashed on top, one `class="outline"` path; fills and strokes only `var(--chart-*)`), and `checkDrawing.ts` (compares a chart's `data-cut` numbers with its areas; `drawings.test.ts` runs it on every chart).
- `src/shared/` cross-feature code: `api/` (typed client, errors), `catalog/` (`localName.ts`: `localName(names, language)`, `it` for an `it*` language, else `en`; `AnimalSprite.tsx`: inline tile icon, `sprites/<animal-id>.svg` and `sprites/custom.svg` for user-defined animals (`viewBox="0 0 64 64"`, fills and strokes only `var(--chart-*)`), inline because an `<img>` SVG cannot read the theme tokens; `pick.ts`: the pure helpers of the cut-picking links, `pickCutHref`, `readPick`, `pickedCutHref`, `withPick`), `hooks/` (`useDebounced.ts`), `units/` (`units.ts`: `Units`, `MeasureField`, `toShown`, `toInput`, `toStored`, `formatMeasure`, `formatDuration`, `rangeIn`; storage is °C and kg, the user's units only change display and input), `i18n/` (`initI18n`, `resolveLanguage`, `useLanguageSwitch`, `LanguageSelector`, language-choice storage), `navigation.ts` (`navigateTo(url)`, a full page load; tests mock this module).
- `claude-md.test.ts` fails when a folder of `src/features/`, or a module of `src/app/` or `src/shared/`, is not named in this Layout section.
- `src/locales/{en,it}.json` all UI strings, same keys in both (a test pins it); keys are typed via `src/i18next.d.ts`. No literal JSX text in `.tsx` (eslint `i18next/no-literal-string`).
- Dependency rules: a feature imports only from `shared/`; `app/` composes features; only `features/<x>/api.ts` calls the HTTP client.
- `src/test/fetch.ts` `stubFetch(response)`, `stubFetchHanging()` (a fetch that never resolves and rejects with the request signal's reason when it aborts).
- `src/test/me.ts` `meFixture`, `src/test/cook.ts` `cookFixture`: API body fixtures.
- `src/test/render.tsx` `renderWithProviders` (StrictMode + `AppProviders` with a fresh query client).
- `src/test/setup.ts` Vitest setup (jest-dom matchers, `afterEach(cleanup)`; Vitest globals are off, so Testing Library does not auto-clean).
- `vite-proxy.ts` dev-proxy error handler (`answerBadGateway`).
- Root TS files (`vite.config.ts`, `vite-proxy.ts`, `vite-proxy.test.ts`, `eslint-config.test.ts`, `pwa.config.ts`, `pwa-assets.config.ts`, `pwa.test.ts`, `claude-md.test.ts`) are type-checked by `tsconfig.node.json`; add any new root TS file to its `include` list.

## Dev proxy

`vite.config.ts` proxies `/api` and `/api/...` (regex key `^/api(/|$)`, so `/apifoo` is not proxied) to the backend (default `http://localhost:8000`, no path rewrite). Override with the env variable `API_PROXY_TARGET`; it is read from the shell only (`process.env` in `vite.config.ts`; `.env` files are not read) and is not exposed to client code.

When the backend is unreachable the proxy answers `502 Bad Gateway`. The backend itself never emits `502`, `503` or `504`, so the client treats those three statuses as "backend unreachable".

## Commands

- `pnpm install`
- `pnpm dev` dev server on port 5173
- `pnpm test` Vitest, single run; one file or folder: `pnpm test src/features/health`
- `pnpm preview` serve the production build; `vite preview` falls back to `server.proxy`, so it proxies `/api` like dev, and the be's `PUBLIC_ORIGIN` must then be `http://localhost:4173` for state-changing requests
- `pnpm lint` ESLint: type-aware `recommendedTypeChecked` on TS files (via `projectService`); root config files and `scripts/` get Node globals; `eslint-config.test.ts` pins this
- `pnpm format` / `pnpm format:check`
- `pnpm gen:api` regenerate `src/shared/api/schema.d.ts` from the be `openapi.json`; the source is `API_SCHEMA` (a path relative to the cwd, or an `http(s):` URL), default `../low-and-slow-cooking-lab-be/openapi.json`; in a change worktree use `API_SCHEMA=../be/openapi.json pnpm gen:api`
- `pnpm gen:api:check` exit 1 with `schema.d.ts is stale: run pnpm gen:api` when the committed file differs from the generated one (same `API_SCHEMA`); exit 0 when current, exit 2 with `cannot read API schema from <source>: <message>` when the source cannot be loaded
- `pnpm gen:catalog` regenerate `src/features/catalog/drawings/catalog-areas.json` (`{ "<chart-id>": [cut numbers with has_area] }`) from the be `catalog.json`; the source is `CATALOG_JSON` (a path relative to the cwd), default `../low-and-slow-cooking-lab-be/catalog.json`; in a change worktree use `CATALOG_JSON=../be/catalog.json pnpm gen:catalog`
- `pnpm gen:catalog:check` exit 1 with `catalog-areas.json is stale: run pnpm gen:catalog` when the committed file differs from the generated one; exit 2 with `cannot read catalog from <source>: <message>` when the source cannot be read
- `pnpm gen:icons` regenerate the PNG icons, `apple-touch-icon` and `favicon.ico` in `public/` from the hand-drawn `public/icon.svg` (`pwa-assets.config.ts`, `minimal2023Preset`); commit the output
- `pnpm build` type-check (`tsc -b`) and production build

## PWA

The app is installable: `vite-plugin-pwa` (`generateSW`, options in `pwa.config.ts`, manifest included) precaches the app shell only. There is no `runtimeCaching` and `/api/` is in `navigateFallbackDenylist`, so no `/api` response is ever kept for offline use. `app/OfflineGate` (wraps the `<main>` of `RootLayout`) shows the app's own offline page, with "Retry", when `navigator.onLine` is false or `useMe` failed with a non-`ApiError`. `pwa.test.ts` runs a real `vite build` into a temp dir (60 s budget).

## Conventions

- Never edit `src/shared/api/schema.d.ts` (generated, ignored by ESLint and Prettier); `src/shared/api/client.ts` exports the typed `api` client (`openapi-fetch`).
- Tests are co-located with the code as `*.test.ts(x)`.
- Tests stub `fetch` with `stubFetch(response)` (`src/test/fetch.ts`) or `vi.stubGlobal("fetch", ...)`; Vitest restores stubbed globals after each test (`unstubGlobals: true` in `vite.config.ts`), so no `afterEach(vi.unstubAllGlobals)` (eslint `no-restricted-properties` reports it in test files).
- In component (rendered) tests under Vitest fake timers, advance time with `await act(() => vi.advanceTimersByTimeAsync(ms))`, because Testing Library's `findBy*`/`waitFor` do not drive fake timers. Tests that render nothing can `await vi.advanceTimersByTimeAsync(ms)` directly. Either way, restore real timers in an `afterEach`.
- Node-side tests (e.g. `vite-proxy.test.ts`) start with `// @vitest-environment node` instead of the default jsdom.
- Only `features/health/api.ts` (service health) keeps a never-reject discriminated result (`{ kind: "up" | "error" | "unreachable", ... }`): network failures and `502`/`503`/`504` become `unreachable`. Every other feature calls `unwrap` in its TanStack `queryFn` and surfaces `ApiError` (`shared/api/errors.ts`).
- The health check gives up after `HEALTH_TIMEOUT_MS` (5 s, `features/health/api.ts`) and then shows the backend as unreachable.
- A feature registers its pages by exporting `<x>Routes: RouteObject[]` from `routes.tsx` and adding it to `appRoutes([...])` in `app/router.tsx`. `routes.tsx` exports no components (react-refresh).
- A query whose `ApiError` must reach `RouteError` sets `throwOnError`.
- Tests render with `renderWithProviders` (`src/test/render.tsx`); route tests use `createMemoryRouter` with `RouterProvider`.
- `shared/api/client.ts` reads `location.origin` at import, so node-environment tests must not import it.
- TypeScript strict mode comes from the TS 6 default; do not add `"strict"` options back to the tsconfigs.
