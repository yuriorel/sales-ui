import { useMutation, useQuery } from '@tanstack/react-query'
import { Pencil, Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { api, data } from '@/api/client'
import type { components } from '@/api/schema'
import { FieldError } from '@/components/FieldError'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { ConfirmDelete } from '@/features/admin/ConfirmDelete'
import { problemText, useRefreshCatalog } from '@/features/admin/queries'
import { categoriesQuery } from '@/features/catalog/queries'

type Category = components['schemas']['Category']

/// Create (no `category`) or edit a category in a dialog.
function CategoryDialog({ category }: { category?: Category }) {
  const [open, setOpen] = useState(false)
  const refresh = useRefreshCatalog()
  const save = useMutation({
    mutationFn: (body: components['schemas']['CategoryData']) =>
      category
        ? data(api.PUT('/api/v1/categories/{id}', { params: { path: { id: category.id } }, body }))
        : data(api.POST('/api/v1/categories', { body })),
    onSuccess: async (saved) => {
      await refresh()
      toast.success(category ? 'Category saved' : 'Category created', { description: saved.name })
      setOpen(false)
    },
  })

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const text = (name: string) => String(form.get(name)).trim()
    save.mutate({ slug: text('slug').toLowerCase(), name: text('name'), description: text('description') || undefined })
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value)
        save.reset()
      }}
    >
      <DialogTrigger asChild>
        {category ? (
          <Button variant="ghost" size="icon-sm" aria-label={`Edit ${category.name}`}>
            <Pencil />
          </Button>
        ) : (
          <Button>
            <Plus />
            New category
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{category ? `Edit ${category.name}` : 'New category'}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="category-name">Name</Label>
            <Input id="category-name" name="name" defaultValue={category?.name} required maxLength={100} />
            <FieldError error={save.error} name="name" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="category-slug">Slug (used in links)</Label>
            <Input
              id="category-slug"
              name="slug"
              defaultValue={category?.slug}
              required
              pattern="[a-zA-Z0-9\-]{1,60}"
              title="Up to 60 letters, digits or '-'"
            />
            <FieldError error={save.error} name="slug" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="category-description">Description (optional)</Label>
            <Textarea id="category-description" name="description" defaultValue={category?.description} rows={3} />
          </div>
          {save.error && (
            <p role="alert" className="text-sm text-destructive">
              {problemText(save.error, 'Another category already has this slug.')}
            </p>
          )}
          <DialogFooter>
            <Button type="submit" disabled={save.isPending}>
              {category ? 'Save category' : 'Create category'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function DeleteCategory({ category }: { category: Category }) {
  const refresh = useRefreshCatalog()
  const remove = useMutation({
    mutationFn: () => api.DELETE('/api/v1/categories/{id}', { params: { path: { id: category.id } } }),
    onSuccess: async () => {
      await refresh()
      toast.success('Category deleted', { description: category.name })
    },
    onError: (error) =>
      toast.error(problemText(error, `${category.name} still has products. Move or delete them first.`)),
  })
  return <ConfirmDelete name={category.name} onConfirm={() => remove.mutate()} disabled={remove.isPending} />
}

export function CategoriesPage() {
  const { data: categories, isPending, error } = useQuery(categoriesQuery)
  if (error) throw error

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Categories</h1>
        <CategoryDialog />
      </div>
      {isPending ? (
        <Skeleton className="h-64" aria-busy="true" />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Slug</TableHead>
              <TableHead className="hidden md:table-cell">Description</TableHead>
              <TableHead className="w-20">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {categories.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="font-medium">{c.name}</TableCell>
                <TableCell className="text-muted-foreground">{c.slug}</TableCell>
                <TableCell className="hidden whitespace-normal text-muted-foreground md:table-cell">
                  {c.description}
                </TableCell>
                <TableCell>
                  <div className="flex justify-end">
                    <CategoryDialog category={c} />
                    <DeleteCategory category={c} />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  )
}
