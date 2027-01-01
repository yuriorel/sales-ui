# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

UI for E-commerce engine, developed using REACT.

## Current State

The MVP in `docs/PLAN.md` is complete (all phases checked off). `docs/architecture.md` has sequence diagrams of the home page and admin dashboard loads. Changes follow the plan's decisions; the backends are not modified.

**Do not start development until `docs/PLAN.md` has been written, reviewed and approved by the user.** The first deliverable is the plan only.

## Commands

- Dev server: `npm run dev` -> `http://localhost:8080` (proxies `/api` to the sales API on `https://localhost:9443` and `/oauth/*` to the broker on `https://localhost:8443`)
- Production build and serve: `npm run build && npm run preview` (same port and proxy)
- Lint and format check: `npm run lint` (oxlint + Prettier); fix formatting: `npm run format`
- Unit tests: `npm test`; single file: `npx vitest run src/api/client.test.ts`; single test: `npx vitest run -t "adds the Authorization header"`
- Regenerate API types (sales API running): `npm run api:types`
- End-to-end tests: `npm run test:e2e` (Playwright, needs the running backends; builds and starts `npm run preview`, or reuses a server already on 8080); single file: `npx playwright test e2e/shop.spec.ts`. First time: `npx playwright install chromium`
- Backends for E2E and manual checks: sales API in `../sales`, broker in `../oauth2broker` (`./mvnw spring-boot:run`, needs Redis). Users: `admin/admin123`, `customer/customer123`, OAuth2 `alice/wonderland`
- Add a shadcn/ui component: `npx shadcn@latest add <name>`, then `npm run format`. `shadcn init` cannot spawn npm on this machine; install any missing dependency by hand

## Architecture

React SPA (Vite, TypeScript, React Router data mode, TanStack Query, Tailwind v4, shadcn/ui). `src/api`: generated `schema.d.ts` (regenerate with `npm run api:types` while the sales API runs) and the typed `openapi-fetch` client `api`, whose middleware adds the `Authorization` header and throws `ApiError` for problem responses; `data(...)` unwraps a call. `src/app`: routes and query client (reset on sign-in and sign-out). `src/features/auth`: session in `sessionStorage` (`Bearer` or `Basic`), OAuth2 PKCE flow and token refresh (`oauth.ts`; the client refreshes once on a `401` and retries), password sign-in and registration, `useAuth`, `RequireAuth`/`RequireAdmin` guards. `src/features/<name>`: `queryOptions` and feature components. `src/layouts`: store and admin layouts. `src/pages`: route pages. `src/components/ui`: shadcn components. Unit tests sit next to the code (`*.test.ts(x)`), mock the API with MSW (`src/test/server.ts`, fixtures in `src/test/fixtures.ts`) and render routes with `renderRoute` (`src/test/render.tsx`). End-to-end tests in `e2e/` run against the real stack; `e2e/fixtures.ts` fails any test that logs a console error and has `signIn` and `register` helpers. Tests that change data register a new user or create and delete their own products and categories; never change pre-existing backend data.

## Technical Requirements

- This is project to develop UI layer for e-commerce API form https://github.com/yuriorel/sales. Oauth2 provider defined in https://github.com/yuriorel/oauth2broker
- Develop modern UI layer for e-commerce API
- Use REACT & Vite for UI development

## Strategy

1. Write the plan to `./docs/PLAN.md`, with success criteria to check off for each phase. Include project scaffolding (with `.gitignore`) and rigorous unit testing.
2. Carry out the plan and make sure every criterion is met.
3. Run extensive integration tests (Playwright or similar) and fix the defects they find.
4. The work is done only when the MVP is finished and tested, and the server is running and ready for the user.
5. Please review if required existing e-commerce sites to make decision how to develop UI.

## Coding Standards

1. Use the latest library versions and current idiomatic approaches.
2. Keep it simple: never over-engineer, always simplify, and avoid unnecessary defensive programming. Add no extra features.
3. Be concise. Keep the README minimal. Never use emojis.
