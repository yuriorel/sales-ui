import { Outlet } from 'react-router'
import { Toaster } from '@/components/ui/sonner'
import { Header } from './Header'

const year = new Date().getFullYear()

export function StoreLayout() {
  return (
    <div className="flex min-h-svh flex-col">
      <Header />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
        <Outlet />
      </main>
      <footer className="border-t py-6 text-center text-sm text-muted-foreground">Sales Online {year}</footer>
      <Toaster position="bottom-right" />
    </div>
  )
}
