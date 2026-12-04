import type { RouteObject } from 'react-router'
import { AdminLayout } from '@/layouts/AdminLayout'
import { StoreLayout } from '@/layouts/StoreLayout'
import { DashboardPage } from '@/pages/admin/DashboardPage'
import { ErrorPage } from '@/pages/ErrorPage'
import { HomePage } from '@/pages/HomePage'
import { NotFoundPage } from '@/pages/NotFoundPage'

export const routes: RouteObject[] = [
  {
    ErrorBoundary: ErrorPage,
    children: [
      {
        Component: StoreLayout,
        children: [
          { index: true, Component: HomePage },
          { path: '*', Component: NotFoundPage },
        ],
      },
      {
        path: 'admin',
        Component: AdminLayout,
        children: [{ index: true, Component: DashboardPage }],
      },
    ],
  },
]
