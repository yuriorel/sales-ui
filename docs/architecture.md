# Architecture

The UI is a React single-page app. `main.tsx` sets the theme and renders `QueryClientProvider` (TanStack Query cache) around `RouterProvider` (React Router, routes in `src/app/routes.tsx`). Pages read data through `queryOptions` in `src/features/*/queries.ts`; the typed `openapi-fetch` client in `src/api/client.ts` adds the `Authorization` header from the session in `sessionStorage`. The Vite server (`npm run dev` or `npm run preview`) proxies `/api` to the sales API on `https://localhost:9443`.

## Home page

Opening `http://localhost:8080/`. Requests with the same query key are sent once: the header and the home page share `categories`. `users/me` and `cart` are sent only when a session exists.

```mermaid
sequenceDiagram
    actor User
    participant Browser
    participant Vite as Vite server (:8080)
    participant Main as main.tsx
    participant Router as RouterProvider (routes.tsx)
    participant Store as StoreLayout + Header
    participant Home as HomePage
    participant Query as QueryClient
    participant Client as api client (openapi-fetch)
    participant API as Sales API (:9443)
    participant CDN as cdn.dummyjson.com

    User->>Browser: open http://localhost:8080/
    Browser->>Vite: GET / (index.html, JS and CSS bundles)
    Vite-->>Browser: app files
    Browser->>Main: run main.tsx
    Main->>Main: applyTheme(initialTheme()), read session from sessionStorage
    Main->>Router: render QueryClientProvider and RouterProvider
    Router->>Store: match "/" (ErrorBoundary > StoreLayout > index)
    Store->>Query: useAuth: meQuery (only with a session)
    Store->>Query: Header: categoriesQuery
    Store->>Query: CartButton: cartQuery (only with a session)
    Note over Store: AssistantSheet, ThemeToggle, AccountMenu, SearchBox render without requests
    Router->>Home: render HomePage (Outlet)
    Home->>Query: categoriesQuery (same key, shared with the header)
    Home->>Query: ProductRow "Top rated": productsQuery(sort=RATING, size=8)
    Home->>Query: ProductRow "New arrivals": productsQuery(sort=NEWEST, size=8)
    Note over Home: skeletons are shown while the queries are pending

    par one request per query key
        Query->>Client: GET /api/v1/categories
        Client->>Vite: request (Authorization header if signed in)
        Vite->>API: proxy /api
        API-->>Client: categories
    and
        Query->>Client: GET /api/v1/products?sort=RATING&size=8
        Client->>Vite: request
        Vite->>API: proxy /api
        API-->>Client: product page
    and
        Query->>Client: GET /api/v1/products?sort=NEWEST&size=8
        Client->>Vite: request
        Vite->>API: proxy /api
        API-->>Client: product page
    and signed in only
        Query->>Client: GET /api/v1/users/me and GET /api/v1/cart
        Client->>Vite: requests with Authorization
        Vite->>API: proxy /api
        API-->>Client: user, cart
    end

    Query-->>Store: category links, account menu, cart count
    Query-->>Home: category tiles, two ProductGrids of ProductCards
    Home->>CDN: product images (img tags)
    CDN-->>Browser: images
```

## Admin menu

A signed-in admin (password sign-in as `admin`) opens the account menu and selects Admin. The navigation happens in the browser without reloading the page; the user is already in the cache, so the only new request is for the stats.

```mermaid
sequenceDiagram
    actor Admin
    participant Menu as AccountMenu (Header)
    participant Router as RouterProvider (routes.tsx)
    participant Guard as RequireAdmin
    participant Layout as AdminLayout
    participant Dash as DashboardPage
    participant Query as QueryClient
    participant Client as api client (openapi-fetch)
    participant Vite as Vite server (:8080)
    participant API as Sales API (:9443)

    Admin->>Menu: click Account
    Menu->>Query: useAuth: meQuery (cached)
    Query-->>Menu: user with roles [ADMIN]
    Menu-->>Admin: dropdown with Profile, Orders, Admin, Sign out
    Admin->>Menu: select Admin
    Menu->>Router: Link to /admin (client-side navigation)
    Router->>Router: match "/admin" (ErrorBoundary > RequireAdmin > AdminLayout > index)
    Note over Router: StoreLayout and HomePage unmount
    Router->>Guard: render RequireAdmin
    Guard->>Query: useAuth (session present, meQuery cached)
    alt not signed in
        Guard-->>Admin: redirect to /login?returnTo=/admin
    else signed in without ADMIN role
        Guard-->>Admin: redirect to /
    else admin
        Guard->>Layout: render Outlet
    end
    Layout->>Layout: sidebar (Dashboard, Products, Categories), ThemeToggle, Toaster
    Layout->>Dash: render DashboardPage (Outlet)
    Dash->>Query: statsQuery ['admin', 'stats']
    Note over Dash: skeleton while pending
    Query->>Client: GET /api/v1/admin/stats/categories
    Client->>Client: add Authorization: Basic (from sessionStorage)
    Client->>Vite: request
    Vite->>API: proxy /api
    API-->>Client: stats per category
    Client-->>Query: data (a problem response would throw ApiError to ErrorPage)
    Query-->>Dash: stats
    Dash-->>Admin: totals and a card per category, each linking to /admin/products?category=...
```
