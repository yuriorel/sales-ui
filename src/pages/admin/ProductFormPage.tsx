import { useMutation, useQuery } from '@tanstack/react-query'
import type { FormEvent, ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { api, data } from '@/api/client'
import { FieldError } from '@/components/FieldError'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { emptyProduct, productFromForm, productToForm, type ProductFormValues } from '@/features/admin/productForm'
import { problemText, useRefreshCatalog } from '@/features/admin/queries'
import { categoriesQuery, guideQuery, productQuery } from '@/features/catalog/queries'
import { cn } from '@/lib/utils'

function Field({
  name,
  label,
  error,
  className,
  children,
}: {
  name: string
  label: string
  error: unknown
  className?: string
  children: ReactNode
}) {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <Label htmlFor={name}>{label}</Label>
      {children}
      <FieldError error={error} name={name} />
    </div>
  )
}

function ProductForm({ id, values }: { id?: number; values: ProductFormValues }) {
  const { data: categories = [] } = useQuery(categoriesQuery)
  const navigate = useNavigate()
  const refresh = useRefreshCatalog()
  const save = useMutation({
    mutationFn: (body: ReturnType<typeof productFromForm>) =>
      id === undefined
        ? data(api.POST('/api/v1/products', { body }))
        : data(api.PUT('/api/v1/products/{id}', { params: { path: { id } }, body })),
    onSuccess: async (saved) => {
      await refresh()
      toast.success(id === undefined ? 'Product created' : 'Product saved', { description: saved.product.name })
      navigate('/admin/products')
    },
  })

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = Object.fromEntries(new FormData(event.currentTarget)) as ProductFormValues
    save.mutate(productFromForm(form))
  }
  const error = save.error

  return (
    <form onSubmit={submit} className="flex max-w-4xl flex-col gap-8">
      <section className="grid gap-4 sm:grid-cols-2" aria-labelledby="details-heading">
        <h2 id="details-heading" className="font-semibold sm:col-span-2">
          Details
        </h2>
        <Field name="name" label="Name" error={error} className="sm:col-span-2">
          <Input id="name" name="name" defaultValue={values.name} required maxLength={200} />
        </Field>
        <Field name="sku" label="SKU" error={error}>
          <Input
            id="sku"
            name="sku"
            defaultValue={values.sku}
            required
            pattern="[A-Za-z0-9\-]{4,32}"
            title="4 to 32 letters, digits or '-'"
          />
        </Field>
        <Field name="categoryId" label="Category" error={error}>
          <Select name="categoryId" defaultValue={values.categoryId} required>
            <SelectTrigger id="categoryId" className="w-full">
              <SelectValue placeholder="Choose a category" />
            </SelectTrigger>
            <SelectContent>
              {categories.map((c) => (
                <SelectItem key={c.id} value={String(c.id)}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field name="brand" label="Brand (optional)" error={error}>
          <Input id="brand" name="brand" defaultValue={values.brand} maxLength={100} />
        </Field>
        <Field name="tags" label="Tags (comma separated)" error={error}>
          <Input id="tags" name="tags" defaultValue={values.tags} />
        </Field>
        <div className="grid grid-cols-3 gap-4 sm:col-span-2">
          <Field name="price" label="Price" error={error}>
            <Input id="price" name="price" type="number" min={0} step={0.01} defaultValue={values.price} required />
          </Field>
          <Field name="currency" label="Currency" error={error}>
            <Input
              id="currency"
              name="currency"
              defaultValue={values.currency}
              pattern="[A-Za-z]{3}"
              title="Three letters, for example USD"
            />
          </Field>
          <Field name="rating" label="Rating (0-5)" error={error}>
            <Input id="rating" name="rating" type="number" min={0} max={5} step={0.1} defaultValue={values.rating} />
          </Field>
        </div>
        <Field name="description" label="Description" error={error} className="sm:col-span-2">
          <Textarea id="description" name="description" defaultValue={values.description} required rows={3} />
        </Field>
        <fieldset className="grid grid-cols-3 gap-4 sm:col-span-2">
          <legend className="mb-2 text-sm font-medium">Dimensions in cm (optional)</legend>
          {(['width', 'height', 'depth'] as const).map((d) => (
            <div key={d} className="flex flex-col gap-2">
              <Label htmlFor={d} className="capitalize">
                {d}
              </Label>
              <Input id={d} name={d} type="number" min={0} step={0.01} defaultValue={values[d]} />
            </div>
          ))}
          <div className="col-span-3">
            <FieldError error={error} name="dimensions" />
          </div>
        </fieldset>
        <Field name="imageUrls" label="Image URLs (one per line)" error={error} className="sm:col-span-2">
          <Textarea id="imageUrls" name="imageUrls" defaultValue={values.imageUrls} rows={3} />
        </Field>
        <Field name="attributes" label="Attributes (one 'key: value' per line)" error={error} className="sm:col-span-2">
          <Textarea id="attributes" name="attributes" defaultValue={values.attributes} rows={4} />
        </Field>
      </section>

      <section className="flex flex-col gap-2" aria-labelledby="guide-heading">
        <h2 id="guide-heading" className="font-semibold">
          User guide
        </h2>
        <p className="text-sm text-muted-foreground">
          Markdown. Its <code>##</code> headings become the guide's contents list in the store, and the assistant
          answers from it.
        </p>
        <Field name="userGuide" label="Guide text" error={error}>
          <Textarea
            id="userGuide"
            name="userGuide"
            defaultValue={values.userGuide}
            required
            rows={16}
            className="font-mono text-sm"
          />
        </Field>
      </section>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {problemText(error, 'Another product already has this SKU.')}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={save.isPending}>
          {id === undefined ? 'Create product' : 'Save product'}
        </Button>
        <Button asChild variant="outline">
          <Link to="/admin/products">Cancel</Link>
        </Button>
      </div>
    </form>
  )
}

export function ProductFormPage() {
  const id = useParams().id
  const productId = id === undefined ? undefined : Number(id)
  const product = useQuery({ ...productQuery(productId ?? 0), enabled: productId !== undefined })
  const guide = useQuery({ ...guideQuery(productId ?? 0), enabled: productId !== undefined })

  if (product.error) throw product.error
  if (guide.error) throw guide.error
  const loading = productId !== undefined && (product.isPending || guide.isPending)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Link to="/admin/products" className="text-sm text-muted-foreground hover:text-foreground">
          Products
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">
          {productId === undefined ? 'New product' : (product.data?.product.name ?? 'Edit product')}
        </h1>
      </div>
      {loading ? (
        <Skeleton className="h-96 max-w-4xl" aria-busy="true" />
      ) : (
        <ProductForm
          key={id ?? 'new'}
          id={productId}
          values={
            product.data && guide.data !== undefined ? productToForm(product.data.product, guide.data) : emptyProduct
          }
        />
      )}
    </div>
  )
}
