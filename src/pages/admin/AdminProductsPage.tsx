import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Search } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { api, data } from '@/api/client'
import { Pagination } from '@/components/Pagination'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ConfirmDelete } from '@/features/admin/ConfirmDelete'
import { problemText, useRefreshCatalog } from '@/features/admin/queries'
import { categoriesQuery, productQuery, productsQuery } from '@/features/catalog/queries'
import { searchQuery } from '@/features/search/queries'
import { formatPrice } from '@/lib/format'

type Row = {
  id: number
  sku: string
  name: string
  categorySlug: string
  price: number
  currency: string
  stock: number
}

const all = 'all'

/// Stock edited in place; saved with Enter or when the field loses focus. The field stays enabled while saving
/// (disabling it would blur it and save twice), and a value equal to the last saved one is not sent.
function StockInput({ row }: { row: Row }) {
  const [value, setValue] = useState(String(row.stock))
  const refresh = useRefreshCatalog()
  const save = useMutation({
    mutationFn: (quantity: number) =>
      data(api.PUT('/api/v1/products/{id}/inventory', { params: { path: { id: row.id } }, body: { quantity } })),
    onSuccess: async (inventory) => {
      await refresh()
      toast.success('Stock updated', { description: `${row.name}: ${inventory.quantity}` })
    },
    onError: (error) => {
      setValue(String(row.stock))
      toast.error(problemText(error, 'The stock could not be updated.'))
    },
  })

  const submit = (event?: FormEvent) => {
    event?.preventDefault()
    const quantity = Number(value)
    if (value.trim() === '' || !Number.isInteger(quantity) || quantity < 0) return setValue(String(row.stock))
    if (!save.isPending && quantity !== (save.data?.quantity ?? row.stock)) save.mutate(quantity)
  }

  return (
    <form onSubmit={submit} className="flex justify-end">
      <Input
        type="number"
        min={0}
        step={1}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={() => submit()}
        readOnly={save.isPending}
        aria-label={`Stock of ${row.name}`}
        className="h-8 w-20 text-right tabular-nums"
      />
    </form>
  )
}

function DeleteProduct({ row, onDeleted }: { row: Row; onDeleted: (id: number) => void }) {
  const queryClient = useQueryClient()
  const refresh = useRefreshCatalog()
  const remove = useMutation({
    mutationFn: () => api.DELETE('/api/v1/products/{id}', { params: { path: { id: row.id } } }),
    onSuccess: async () => {
      // Drop the row and its details first, so the refresh does not ask for a product that is gone.
      onDeleted(row.id)
      queryClient.removeQueries({ queryKey: productQuery(row.id).queryKey })
      await refresh()
      toast.success('Product deleted', { description: row.name })
    },
    onError: (error) => toast.error(problemText(error, `${row.name} is in a cart or an order and cannot be deleted.`)),
  })
  return <ConfirmDelete name={row.name} onConfirm={() => remove.mutate()} disabled={remove.isPending} />
}

export function AdminProductsPage() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q')?.trim() ?? ''
  const category = params.get('category') ?? ''
  const page = Math.max(1, Number(params.get('page')) || 1)
  const { data: categories = [] } = useQuery(categoriesQuery)

  // The page's products come from the list (by name) or from keyword search. Each row then shows the product's
  // details: the API caches list pages for up to a minute without clearing them on changes, but clears the details,
  // so this shows an admin's changes at once. A deleted product's details are not found and its row is left out.
  const list = useQuery({
    ...productsQuery({ category: category || undefined, sort: 'NAME', page: page - 1, size: 20 }),
    enabled: !q,
  })
  const search = useQuery({ ...searchQuery(q, 'FULLTEXT'), enabled: !!q })
  const [deleted, setDeleted] = useState<number[]>([])
  const ids = (
    q ? (search.data?.hits.map((h) => h.productId) ?? []) : (list.data?.items.map((p) => p.id) ?? [])
  ).filter((id) => !deleted.includes(id))
  const details = useQueries({ queries: ids.map((id) => productQuery(id)) })

  const error = list.error ?? search.error
  if (error) throw error
  const loading = (q ? search.isPending : list.isPending) || details.some((d) => d.isPending)
  // A failed refetch keeps the old data, so a row whose details now fail (a deleted product) is left out.
  const rows: Row[] = details.flatMap((d) => (d.data && !d.error ? [{ ...d.data.product, stock: d.data.stock }] : []))
  const categoryName = (slug: string) => categories.find((c) => c.slug === slug)?.name ?? slug

  const update = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    next.delete('page')
    setParams(next)
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Products</h1>
        <Button asChild>
          <Link to="/admin/products/new">
            <Plus />
            New product
          </Link>
        </Button>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <form
          role="search"
          className="relative sm:w-72"
          onSubmit={(e) => {
            e.preventDefault()
            update({ q: String(new FormData(e.currentTarget).get('q')).trim() })
          }}
        >
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            key={q}
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Search by name or brand"
            aria-label="Search products"
            className="pl-8"
          />
        </form>
        {!q && (
          <Select value={category || all} onValueChange={(v) => update({ category: v === all ? '' : v })}>
            <SelectTrigger className="sm:w-56" aria-label="Category">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={all}>All categories</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c.slug} value={c.slug}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {loading ? (
        <Skeleton className="h-96" aria-busy="true" />
      ) : rows.length === 0 ? (
        <p className="text-muted-foreground">{q ? `No products match "${q}".` : 'No products in this category.'}</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead className="hidden md:table-cell">Category</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead className="text-right">Stock</TableHead>
              <TableHead className="w-20">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="whitespace-normal">
                  <Link to={`/admin/products/${row.id}`} className="font-medium hover:underline">
                    {row.name}
                  </Link>
                  <div className="text-xs text-muted-foreground">{row.sku}</div>
                </TableCell>
                <TableCell className="hidden md:table-cell">{categoryName(row.categorySlug)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatPrice(row.price, row.currency)}</TableCell>
                <TableCell>
                  <StockInput key={row.stock} row={row} />
                </TableCell>
                <TableCell>
                  <div className="flex justify-end">
                    <Button asChild variant="ghost" size="icon-sm">
                      <Link to={`/admin/products/${row.id}`} aria-label={`Edit ${row.name}`}>
                        <Pencil />
                      </Link>
                    </Button>
                    <DeleteProduct row={row} onDeleted={(id) => setDeleted((d) => [...d, id])} />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {!q && list.data && (
        <Pagination
          page={page}
          total={list.data.totalPages}
          onChange={(p) => {
            params.set('page', String(p))
            setParams(params)
          }}
        />
      )}
    </div>
  )
}
