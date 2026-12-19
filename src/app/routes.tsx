import type { RouteObject } from 'react-router'
import { RequireAdmin, RequireAuth } from '@/features/auth/guards'
import { callbackLoader } from '@/features/auth/oauth'
import { AdminLayout } from '@/layouts/AdminLayout'
import { StoreLayout } from '@/layouts/StoreLayout'
import { AdminProductsPage } from '@/pages/admin/AdminProductsPage'
import { CategoriesPage } from '@/pages/admin/CategoriesPage'
import { DashboardPage } from '@/pages/admin/DashboardPage'
import { ProductFormPage } from '@/pages/admin/ProductFormPage'
import { CallbackPage } from '@/pages/CallbackPage'
import { CartPage } from '@/pages/CartPage'
import { CheckoutPage } from '@/pages/CheckoutPage'
import { ErrorPage } from '@/pages/ErrorPage'
import { HomePage } from '@/pages/HomePage'
import { LoginPage } from '@/pages/LoginPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { OrderPage } from '@/pages/OrderPage'
import { OrdersPage } from '@/pages/OrdersPage'
import { ProductPage } from '@/pages/ProductPage'
import { ProductsPage } from '@/pages/ProductsPage'
import { ProfilePage } from '@/pages/ProfilePage'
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
          {
            Component: RequireAuth,
            children: [
              { path: 'cart', Component: CartPage },
              { path: 'checkout', Component: CheckoutPage },
              { path: 'orders', Component: OrdersPage },
              { path: 'orders/:id', Component: OrderPage },
              { path: 'profile', Component: ProfilePage },
            ],
          },
          { path: 'callback', loader: callbackLoader, Component: CallbackPage, HydrateFallback: () => null },
          { path: '*', Component: NotFoundPage },
        ],
      },
      {
        path: 'admin',
        Component: RequireAdmin,
        children: [
          {
            Component: AdminLayout,
            children: [
              { index: true, Component: DashboardPage },
              { path: 'products', Component: AdminProductsPage },
              { path: 'products/new', Component: ProductFormPage },
              { path: 'products/:id', Component: ProductFormPage },
              { path: 'categories', Component: CategoriesPage },
            ],
          },
        ],
      },
    ],
  },
]
