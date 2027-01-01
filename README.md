# Sales UI

React storefront and admin console for the [Sales Online API](https://github.com/yuriorel/sales), with sign-in through the [OAuth2 broker](https://github.com/yuriorel/oauth2broker) or a username and password.

## Prerequisites

- Node.js 22.12 or later (24 LTS recommended)
- The sales API running on `https://localhost:9443` and the broker on `https://localhost:8443` (see their READMEs)

## Run

```sh
npm install
npm run build && npm run preview   # http://localhost:8080
```

`npm run dev` starts the development server on the same port. Both proxy `/api` to the sales API and `/oauth/*` to the broker.

Sign in as `admin` / `admin123` (admin area), `customer` / `customer123`, or with OAuth2 as `alice` / `wonderland`. The first OAuth2 sign-in needs the browser to accept the broker's self-signed certificate.

## Test

```sh
npm run lint
npm test                                   # unit tests (mocked API)
npx playwright install chromium            # once
npm run test:e2e                           # end-to-end, needs both backends
```

The end-to-end tests create their own users, orders and admin data; products and categories are deleted again.

See `docs/PLAN.md` for the plan and decisions and `docs/architecture.md` for sequence diagrams.
