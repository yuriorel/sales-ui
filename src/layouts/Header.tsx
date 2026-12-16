import { useQuery } from '@tanstack/react-query'
import { Menu, Search } from 'lucide-react'
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router'
import { ThemeToggle } from '@/components/ThemeToggle'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { AssistantSheet } from '@/features/assistant/Assistant'
import { categoriesQuery } from '@/features/catalog/queries'
import { AccountMenu } from './AccountMenu'
import { CartButton } from './CartButton'

function SearchBox({ className }: { className?: string }) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const current = pathname === '/search' ? (params.get('q') ?? '') : ''
  return (
    <form
      role="search"
      className={className}
      onSubmit={(e) => {
        e.preventDefault()
        const q = String(new FormData(e.currentTarget).get('q')).trim()
        if (!q) return
        const mode = pathname === '/search' ? params.get('mode') : null
        navigate(`/search?${new URLSearchParams(mode ? { q, mode } : { q })}`)
      }}
    >
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          key={current}
          name="q"
          type="search"
          defaultValue={current}
          placeholder="Search products"
          aria-label="Search products"
          className="pl-8"
        />
      </div>
    </form>
  )
}

export function Header() {
  const { data: categories = [] } = useQuery(categoriesQuery)
  const links = categories.map((c) => ({ to: `/products?category=${c.slug}`, label: c.name }))

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 py-3">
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
        <SearchBox className="order-last w-full md:order-none md:mx-6 md:w-auto md:max-w-md md:flex-1" />
        <div className="ml-auto flex items-center gap-1">
          <AssistantSheet />
          <ThemeToggle />
          <AccountMenu />
          <CartButton />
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
