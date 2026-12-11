import type { RouteObject } from 'react-router'
import { RequireAdmin } from '@/features/auth/guards'
import { callbackLoader } from '@/features/auth/oauth'
import { AdminLayout } from '@/layouts/AdminLayout'
import { StoreLayout } from '@/layouts/StoreLayout'
import { DashboardPage } from '@/pages/admin/DashboardPage'
import { CallbackPage } from '@/pages/CallbackPage'
import { ErrorPage } from '@/pages/ErrorPage'
import { HomePage } from '@/pages/HomePage'
import { LoginPage } from '@/pages/LoginPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { ProductPage } from '@/pages/ProductPage'
import { ProductsPage } from '@/pages/ProductsPage'
import { RegisterPage } from '@/pages/RegisterPage'
import { SearchPage } from '@/pages/SearchPage'

export const routes: RouteObject[] = [
  {
    ErrorBoundary: ErrorPage,
    children: [
      {
        Component: StoreLayout,
        children: [
          { index: true, Component: HomePage },
          { path: 'products', Component: ProductsPage },
          { path: 'products/:id', Component: ProductPage },
          { path: 'search', Component: SearchPage },
          { path: 'login', Component: LoginPage },
          { path: 'register', Component: RegisterPage },
          { path: 'callback', loader: callbackLoader, Component: CallbackPage, HydrateFallback: () => null },
          { path: '*', Component: NotFoundPage },
        ],
      },
      {
        path: 'admin',
        Component: RequireAdmin,
        children: [{ Component: AdminLayout, children: [{ index: true, Component: DashboardPage }] }],
      },
    ],
  },
]
