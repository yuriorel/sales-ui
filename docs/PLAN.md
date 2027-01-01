# Sales UI - Plan

A modern web storefront and admin console for the Sales Online API (`../sales`), with sign-in through the OAuth2 broker (`../oauth2broker`) or a username and password.

Status: **approved**. All phases done.

## Decisions

| Topic | Decision |
|---|---|
| Scope | Storefront (browse, search, AI assistant, cart, checkout, orders, profile) and an admin area (products, categories, inventory, stats) |
| Stack | React 19, TypeScript, Vite, React Router (data mode), TanStack Query, Tailwind CSS v4, shadcn/ui (Radix), lucide icons, react-markdown for product guides. Latest versions at scaffold time |
| API types | `openapi-typescript` generates `src/api/schema.d.ts` from `/v3/api-docs/v1` (committed); `openapi-fetch` is the typed client |
| Sign-in | 1. OAuth2 authorization code + PKCE with the broker's public client `spa-app` (users `alice`, `bob`). 2. HTTP Basic against the sales API's local users (`admin`, `customer`), plus a registration page (`POST /api/v1/auth/register`) |
| Admin access | From `roles` in `GET /api/v1/users/me`. The broker grants no `ADMIN` scope, so in practice only Basic sign-in as `admin` reaches the admin area |
| Backends | Not modified. The UI is served on `http://localhost:8080` (matches the `spa-app` redirect URI `http://localhost:8080/callback`). The Vite server proxies `/api` to `https://localhost:9443` and `/oauth/*` (token, revoke, userinfo) to `https://localhost:8443`, both with `secure: false` for the self-signed certificates. This avoids CORS. The browser goes straight to `https://localhost:8443/authorize` for the login form |
| Token storage | Access token, refresh token or Basic credentials in `sessionStorage` (cleared when the tab closes). Refresh with the refresh token on a `401`; the broker revokes the token on logout. Fine for the dev MVP; a production deployment would need a BFF |
| Running | `npm run dev` for development; `npm run build && npm run preview` (same proxy, port 8080) is the "server running" target |
| Tests | Vitest + Testing Library + MSW (mocked API) for unit and component tests; Playwright for end-to-end tests against the real sales API and broker |

### Endpoints used (sales API, `/api/v1`)

- Public: `GET categories`, `GET products` (`category`, `tag`, `matchAll`, `attr`, `sort` = `NAME|PRICE|PRICE_DESC|RATING|NEWEST`, `page`, `size`), `GET products/{id}`, `GET products/{id}/guide` (Markdown), `GET search` (`q`, `mode` = `FULLTEXT|SEMANTIC|HYBRID`, `limit`), `POST auth/register`
- Customer: `GET/PUT users/me` (`PUT` sets the default address and preferences; the email cannot be changed), `GET/DELETE cart`, `POST cart/items`, `PATCH/DELETE cart/items/{productId}`, `POST/GET orders`, `GET orders/{id}`, `POST orders/{id}/cancel`, `POST ai/ask`
- Admin: `POST products`, `PUT/DELETE products/{id}`, `PUT products/{id}/inventory`, `POST categories`, `PUT/DELETE categories/{id}`, `GET admin/stats/categories`

Errors are RFC 9457 problem responses; the UI shows their `detail` and `correlationId`.

## Phase 0 - UX research

Review current storefronts (for example the Shopify Dawn and Horizon themes, Apple Store, Allbirds, Best Buy) and settle the layout patterns before building.

- [x] Short "UX decisions" section added below: header (logo, search box, account, cart badge), home page (hero, category tiles, featured products), product listing (filter sidebar, sort, pagination), product page (gallery, price, stock, add to cart, guide, "Ask about this product"), cart drawer vs page, checkout steps, admin layout (sidebar + tables)
- [x] Visual direction chosen: color palette, typography, light/dark mode, responsive breakpoints (mobile first)

### UX decisions

Sources: Baymard Institute research on [product lists and filtering](https://baymard.com/research-articles/current-state-product-list-and-filtering), [filter UI](https://baymard.com/learn/ecommerce-filter-ui), [product pages](https://baymard.com/research-articles/current-state-ecommerce-product-page-ux?r=0) and [checkout](https://baymard.com/learn/checkout-flow-ux-optimization); the Shopify [Horizon](https://themes.shopify.com/themes/horizon) theme; guidance on [AI shopping experiences](https://usertesting.com/resources/guides/designing-ai-powered-shopping-experiences-ecommerce). The API sets some limits: the cart and the assistant need a signed-in user, search hits carry no images, and the product list filters only by category, tags and attributes.

- **Header** (sticky): logo, category links (desktop), search box, "Ask AI" button, theme toggle, account menu (sign in, or profile, orders, admin for admins, sign out), cart icon with item count. On mobile: menu button opening a side sheet with the categories, and the search box on its own row.
- **Home**: hero banner with one call to action, category tiles (name and description from `GET categories`), "Top rated" and "New arrivals" rows (`sort=RATING` and `sort=NEWEST`, 8 products each).
- **Product listing** (`/products?category=...`): filter sidebar on desktop (category, tags with an any/all switch), the same filters in a sheet on mobile. Applied filters stay visible as removable chips above the grid, with a "Clear all" link (Baymard: 20-28% of sites miss this). Result count, sort select, numbered pagination. Grid of 2, 3 or 4 columns by width.
- **Product card**: image, brand, name, rating, price, stock label ("Only N left" below 5, "Out of stock"). The whole card links to the product. No quick add.
- **Product page**: breadcrumbs, image gallery with thumbnails, brand, name, rating, price, stock label, quantity selector, "Add to cart". Below: tabs for Description, Specifications (attributes, dimensions, SKU) and User guide (Markdown with a contents list from the guide sections). An "Ask about this product" box sends `productId` with the question.
- **Search** (`/search?q=...&mode=...`): mode as a segmented control (Hybrid default, Keyword, Semantic). Hits show the same card as the listing; images come from `GET products/{id}` per hit (cached, at most 20).
- **AI assistant**: a side sheet opened from the header. Question box, answer as Markdown, source products as links with their guide section. Questions and answers in the sheet are kept for the session. Signed-out users see a sign-in prompt.
- **Cart**: "Add to cart" shows a toast with "View cart" and updates the header count. Evidence on drawer vs page is mixed, so there is one full cart page only: line items with quantity steppers and remove, totals, "Checkout". Signed-out shoppers who add to cart are sent to sign in and back to the product. No guest checkout (the API requires a user).
- **Checkout**: one page. Shipping address prefilled from the profile's default address, order summary, "Place order". No card fields: payment is mocked on the server. Then the order page.
- **Orders**: order page shows a status badge (Pending with a spinner, Confirmed, Rejected with the reason, Cancelled) and polls while pending. Order history is a table with pagination.
- **Sign in**: one page with "Sign in with OAuth2" first and a username/password form below, plus a link to register.
- **Admin** (`/admin`): sidebar layout (Dashboard, Products, Categories). Dashboard shows category stats as cards. Products: data table with search, category filter and pagination; create and edit on their own page with Details and User guide sections (one form, so a required field is never hidden in an inactive tab); stock edited inline; delete with a confirmation dialog. Categories: table with create and edit in a dialog.
- **Feedback**: skeletons while loading, empty states with a next step, toasts for success, inline errors on forms, a problem's `detail` and `correlationId` on error pages.
- **Visual direction**: shadcn `radix-nova` neutral palette with a near-black primary, so product images carry the color. Green and amber for stock labels, red for errors. Geist Variable font. Light and dark themes, following the system setting until the user picks one. Mobile first with the Tailwind breakpoints (`sm` 640, `md` 768, `lg` 1024, `xl` 1280); content width capped at 1280 px. Icons from lucide.

## Phase 1 - Scaffolding

- [x] Vite React TypeScript project at the repo root, `strict` TypeScript, oxlint (the current Vite template's linter, replacing ESLint) and Prettier (Markdown excluded)
- [x] Tailwind v4 and shadcn/ui (`radix-nova` style, Geist font) initialised; path alias `@/`. `shadcn init` fails to spawn npm on this machine, so the documented manual install was used; `npx shadcn add <component>` works
- [x] `.gitignore` (node_modules, dist, coverage, Playwright reports, `*.local`)
- [x] `vite.config.ts`: port 8080 (`strictPort`), proxy for `/api` and `/oauth/*` in both `server` and `preview`
- [x] `.env` with `VITE_BROKER_URL=https://localhost:8443`, `VITE_OAUTH_CLIENT_ID=spa-app`
- [x] Scripts: `dev`, `build`, `preview`, `lint`, `format`, `test`, `test:watch`, `test:e2e` (Playwright config in place, browsers and tests in Phase 9). `api:types` moves to Phase 2: `openapi-typescript` needs TypeScript 5, so it runs through `npx` with its own TypeScript 5 while the project stays on TypeScript 7
- [x] Vitest + Testing Library + MSW 3 set up; one smoke test passes
- [x] `npm run lint`, `npm test` and `npm run build` succeed; `vite preview` serves the app on 8080 and the proxy forwards `/api`

## Phase 2 - API client and app shell

- [x] `api:types` script (downloads the spec with `curl -k`, generates with `--properties-required-by-default` because springdoc marks every record field optional); `schema.d.ts` generated from the running API; typed `openapi-fetch` client with a middleware that adds the `Authorization` header and turns problem responses into an `ApiError`
- [x] TanStack Query provider with sensible defaults (1 min stale time, no retry on 4xx); `queryOptions` per feature (`features/<name>/queries.ts`)
- [x] Router with layouts: storefront layout (sticky header with category links, mobile menu sheet, footer), admin layout (sidebar), not-found and error pages (problem `detail` and `correlationId`)
- [x] Theme toggle (light/dark), system setting until the user picks one
- [x] Unit tests: client middleware (header, `ApiError` mapping), layout renders, theme toggle, error page (12 tests)
- [x] Checked in a browser against the live API: categories load through the proxy, mobile menu, admin layout in dark mode, no console errors

## Phase 3 - Authentication

- [x] PKCE helper (verifier, S256 challenge, `state`) with unit tests
- [x] "Sign in with OAuth2" redirects to the broker `/authorize`; `/callback` checks `state`, exchanges the code through `/oauth/token`, stores tokens and returns to the original page
- [x] Refresh token used once on a `401`, then sign-out; sign-out revokes through `/oauth/revoke`. Concurrent `401`s share one refresh (the broker rotates refresh tokens). When the refresh fails, the request is retried without credentials so public data still loads (the API rejects a bad bearer token even on public endpoints)
- [x] Password sign-in form: validates credentials with `GET users/me` using Basic
- [x] Registration page; signs the new user in afterwards
- [x] `useAuth` hook exposes the user (from `users/me`) and roles; `RequireAuth` and `RequireAdmin` route guards. Header account menu (sign in, or user name, Admin for admins, sign out). Query data is reset on sign-in and sign-out
- [x] Unit tests: PKCE, callback (good and bad `state`), refresh on `401`, guards, login and register forms (MSW) (40 tests in all)
- [x] Checked against the live broker and API: Basic sign-in as `admin` reaches `/admin`, `customer` is sent away from it, OAuth2 sign-in as `alice` returns signed in, an invalid access token is refreshed once and retried, sign-out revokes both tokens, registration signs the new user in. The sales API validates JWTs locally, so a revoked access token stays usable there until it expires (backend behavior)

## Phase 4 - Catalog

- [x] Home page: hero, category tiles, "Top rated" and "New arrivals" rows
- [x] Product listing: category filter, tag filter (any/all), sort, numbered pagination, removable filter chips with "Clear all"; state kept in the URL query string. Filters in a sheet on mobile. The API has no tag list, so the tags come from the selected category's products (up to 100, more than any category holds) and the tag filter shows once a category is chosen
- [x] Product card: image, brand, name, rating, price, low-stock label
- [x] Product page: breadcrumbs, image gallery, price, stock, quantity selector, add to cart (toast; signed-out shoppers go to sign in and back), tabs for description, specifications and the user guide (Markdown with GFM tables, contents list linking to its sections). Seed attributes that contradict live data (`availability`, `discountPercentage`) are not shown
- [x] Loading skeletons and empty states; an unknown product shows the not-found page
- [x] Unit tests: listing URL state, filters, sort, pagination, cards, product page with guide, add to cart request, sign-in redirect, API error toast (60 tests in all)
- [x] Checked in a browser against the live API: home, listing filters and sort, pagination, product guide tables and contents links, add to cart as `customer`, the mobile filter sheet, no console errors

## Phase 5 - Search and AI assistant

- [x] Header search box (own row on mobile); results page `/search?q=&mode=` with a mode switch (Hybrid, Keyword, Semantic) kept in the URL and in later searches. Up to 20 hits, shown as product cards; each card's images and stock come from `GET products/{id}`
- [x] Assistant: "Ask AI" side sheet in the header (answers kept while the app is open) and an "Ask about this product" box on the product page (sends `productId`). Answer rendered as Markdown; sources numbered as the answer cites them (`[1]`, `[2]`), with product links in the sheet. Signed-out shoppers get a sign-in link; API errors shown inline
- [x] Unit tests: header search, search request params, mode switch, empty state, assistant sign-in prompt, request body with and without `productId`, Markdown answer and sources, history kept, API error (68 tests in all)
- [x] Checked in a browser against the live API: search in each mode, the assistant on a product page and in the header sheet as `customer`, the mobile header and sheet, no console errors

## Phase 6 - Cart, checkout, orders

- [x] Cart badge in the header; cart page to change quantities (up to the stock), remove items, clear the cart, see totals. Line images come from `GET products/{id}` (cart lines carry none). "Add to cart" toast has a "View cart" action
- [x] Checkout: shipping address (prefilled from the profile's default address, validated as the API does), review, place order (`202`); an empty cart goes back to the cart page
- [x] Order page polls `GET orders/{id}` every second until the status leaves `PENDING`; shows `CONFIRMED`, or `REJECTED` and `CANCELLED` with the reason
- [x] Order history with pagination (page in the URL); cancel on the order page for `PENDING` and `CONFIRMED` orders, polling until the order is `CANCELLED`
- [x] Unit tests: header count, cart quantity, remove, clear, API error, checkout prefill and request body, address validation, API error, status polling stops on a final status, rejection reason, cancel, history pagination (84 tests in all)
- [x] Checked in a browser against the live API as `customer`: add to cart, change quantity, check out, order goes from Pending to Confirmed, cancel, order history at a mobile viewport, no console errors

## Phase 7 - Profile

- [x] Profile page: username, email, sign-in method and member date (read only: the API cannot change the email), default shipping address edited and saved with `PUT users/me`. The API replaces the whole profile, so the stored preferences are sent back unchanged. Linked from the account menu
- [x] Unit tests: details and prefilled address, save request body (trimmed, preferences kept), empty address, form validation, API error, menu link, sign-in redirect (89 tests in all)
- [x] Checked in a browser against the live API as `customer`: an address saved and still there after a reload, no console errors

## Phase 8 - Admin

- [x] Dashboard: totals and a card per category from `admin/stats/categories` (products, units in stock, price range, average price, tags), each linking to its products
- [x] Products table: keyword search (`search`, FULLTEXT; the product list has no text filter), category filter, pagination, all in the URL; create and edit on their own page (details, then the user guide as Markdown, its `##` headings sent as `guideSections` for the store's contents list); delete with confirmation; stock edited in place (Enter or leaving the field). The API caches list pages for a minute without clearing them on changes, so each row shows the product's details (cleared on every change) and deleted products drop out at once; a new product shows in the list once the cache expires
- [x] Categories table; create and edit in a dialog, delete with confirmation
- [x] Validation (`400`) errors shown next to their fields with the problem's `detail`; conflicts (`409`) explained: a duplicate SKU or slug, a product in a cart or order, a category that still has products. The API has no optimistic locking (the product `version` is not checked), so there is no stale-edit conflict to show
- [x] Products saved without brand, rating or dimensions (the API returns `null`) show correctly in the store and the admin form
- [x] Unit tests: product form conversion (parsing, guide sections, round trip, missing fields), dashboard, list filters and search, stock update (one request per change), delete confirmation and conflict, create, form validation, edit with field and conflict errors, category create, edit and delete (107 tests in all)
- [x] Checked in a browser against the live API as `admin`: dashboard, create a product with a guide, update its stock, edit it and see the change in the store (price, rating, guide contents), delete it; create a category, a duplicate slug refused, delete it; products table at a mobile viewport; no console errors other than the expected `409`

## Phase 9 - End-to-end tests

Run against the real stack: sales API (with Postgres, Redis, Kafka), broker (with Redis), UI on port 8080.

- [x] Playwright config with `webServer` building and starting `npm run preview` (an already running server on 8080 is reused); `ignoreHTTPSErrors` for the broker login page. Tests in `e2e/`; a shared fixture fails any test whose page logs a console error
- [x] OAuth2 flow: sign in as `alice` on the broker form, land back on the page signed in, sign out
- [x] Password flow: sign in as `customer`; a signed-out visit to `/orders` goes to sign in and back; register a new user and see the profile
- [x] Shopping (as a newly registered user, so no existing account changes): browse a category, filter by a tag, open a product, follow the guide contents, add to cart, change quantity, check out with an address, see the order become `CONFIRMED` and listed in the order history
- [x] Search in each mode; ask the assistant in the header and on a product page
- [x] Admin: sign in as `admin`, create a product with a guide, update its stock, edit it and see the change in the store, delete it; create, rename and delete a category; non-admin is redirected away from `/admin`
- [x] Mobile viewport (390 px): menu, filter sheet, product, search, cart, orders, profile and admin pages with no sideways scrolling; no console errors in any test
- [x] Defects found and fixed: signing out refetched the user, cart and order queries without credentials (two `401`s), because the cache reset ran before React rendered the sign-out; these queries are now enabled only while there is a session. Deleting a product refetched its details and logged a `404`; the row and its details are now dropped before the refresh. The full suite passes (12 tests)

## Phase 10 - Finish

- [x] Minimal README: prerequisites, run, test, sign-in users
- [x] `CLAUDE.md` updated with the commands, the backends and users, and the end-to-end test layout; `docs/architecture.md` has sequence diagrams of the home page and the admin dashboard
- [x] `npm run lint`, `npm test` (107 tests), `npm run build` and `npm run test:e2e` (12 tests) pass. `.gitattributes` keeps LF line endings on checkout, so Prettier passes on Windows clones too
- [x] UI running on `http://localhost:8080` (`npm run preview`) against the running backends, ready for the user

## Risks and assumptions

- The sales API, broker, Postgres, Redis and Kafka must be running for Phases 2 (type generation) and 9. Earlier phases use MSW.
- The proxy keeps the browser off the self-signed API certificate, but the broker login page is visited directly, so the browser must accept `https://localhost:8443` once.
- The AI endpoints need `OPENAI_API_KEY` on the sales server; their E2E tests make paid calls.
- Product images load from `cdn.dummyjson.com`.
