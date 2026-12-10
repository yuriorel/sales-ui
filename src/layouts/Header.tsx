import { useQuery } from '@tanstack/react-query'
import { Menu } from 'lucide-react'
import { Link, NavLink } from 'react-router'
import { ThemeToggle } from '@/components/ThemeToggle'
import { Button } from '@/components/ui/button'
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { categoriesQuery } from '@/features/catalog/queries'
import { AccountMenu } from './AccountMenu'

export function Header() {
  const { data: categories = [] } = useQuery(categoriesQuery)
  const links = categories.map((c) => ({ to: `/products?category=${c.slug}`, label: c.name }))

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4">
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu">
              <Menu />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="p-4">
            <SheetTitle>Categories</SheetTitle>
            <nav className="flex flex-col gap-1">
              {links.map((l) => (
                <SheetClose asChild key={l.to}>
                  <Link to={l.to} className="rounded-md px-2 py-2 hover:bg-accent">
                    {l.label}
                  </Link>
                </SheetClose>
              ))}
            </nav>
          </SheetContent>
        </Sheet>
        <Link to="/" className="text-lg font-semibold tracking-tight">
          Sales Online
        </Link>
        <div className="ml-auto flex items-center gap-1">
          <ThemeToggle />
          <AccountMenu />
        </div>
      </div>
      <nav
        aria-label="Categories"
        className="mx-auto hidden max-w-7xl [scrollbar-width:none] gap-5 overflow-x-auto px-4 pb-2 text-sm md:flex"
      >
        {links.map((l) => (
          <NavLink key={l.to} to={l.to} className="whitespace-nowrap text-muted-foreground hover:text-foreground">
            {l.label}
          </NavLink>
        ))}
      </nav>
    </header>
  )
}
