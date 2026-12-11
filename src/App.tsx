import { createBrowserRouter, RouterProvider } from 'react-router'
import { AppLayout } from '@/components/layout/app-layout'
import { RequireAuth, RequirePermission } from '@/components/layout/guards'
import { AdminsPage } from '@/pages/admins-page'
import { BrandsPage } from '@/pages/brands-page'
import { CategoriesPage } from '@/pages/categories-page'
import { ProductEditPage } from '@/pages/product-edit-page'
import { ProductsPage } from '@/pages/products-page'
import { DashboardPage } from '@/pages/dashboard-page'
import { LoginPage } from '@/pages/login-page'
import { NotFoundPage } from '@/pages/not-found-page'
import { OrderDetailPage } from '@/pages/order-detail-page'
import { OrdersPage } from '@/pages/orders-page'
import { SettingsPage } from '@/pages/settings-page'
import { StoreSettingsPage } from '@/pages/store-settings-page'
import { StockHistoryPage } from '@/pages/stock-history-page'
import { CouponsPage } from '@/pages/coupons-page'
import { UsersPage } from '@/pages/users-page'

const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: (
      <RequireAuth>
        <AppLayout />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <DashboardPage /> },
      {
        path: 'orders',
        element: (
          <RequirePermission permission="orders:read">
            <OrdersPage />
          </RequirePermission>
        ),
      },
      {
        path: 'orders/:number',
        element: (
          <RequirePermission permission="orders:read">
            <OrderDetailPage />
          </RequirePermission>
        ),
      },
      {
        path: 'users',
        element: (
          <RequirePermission permission="users:read">
            <UsersPage />
          </RequirePermission>
        ),
      },
      {
        path: 'categories',
        element: (
          <RequirePermission permission="categories:read">
            <CategoriesPage />
          </RequirePermission>
        ),
      },
      {
        path: 'brands',
        element: (
          <RequirePermission permission="brands:read">
            <BrandsPage />
          </RequirePermission>
        ),
      },
      {
        path: 'products',
        element: (
          <RequirePermission permission="products:read">
            <ProductsPage />
          </RequirePermission>
        ),
      },
      {
        path: 'products/:id',
        element: (
          <RequirePermission permission="products:read">
            <ProductEditPage />
          </RequirePermission>
        ),
      },
      {
        path: 'admins',
        element: (
          <RequirePermission permission="admins:read">
            <AdminsPage />
          </RequirePermission>
        ),
      },
      {
        path: 'coupons',
        element: (
          <RequirePermission permission="coupons:read">
            <CouponsPage />
          </RequirePermission>
        ),
      },
      {
        path: 'stock-history',
        element: (
          <RequirePermission permission="products:read">
            <StockHistoryPage />
          </RequirePermission>
        ),
      },
      {
        path: 'store-settings',
        element: (
          <RequirePermission permission="settings:read">
            <StoreSettingsPage />
          </RequirePermission>
        ),
      },
      { path: 'settings', element: <SettingsPage /> },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
])

export default function App() {
  return <RouterProvider router={router} />
}
