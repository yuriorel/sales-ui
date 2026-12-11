import { useQuery } from '@tanstack/react-query'
import { ChevronRight, Minus, Plus } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import Markdown from 'react-markdown'
import { Link, useParams } from 'react-router'
import remarkGfm from 'remark-gfm'
import type { components } from '@/api/schema'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { AssistantChat, type Exchange } from '@/features/assistant/Assistant'
import { useAddToCart } from '@/features/cart/queries'
import { ProductImage, Rating, StockLabel } from '@/features/catalog/ProductCard'
import { guideQuery, productQuery } from '@/features/catalog/queries'
import { formatPrice } from '@/lib/format'
import { cn } from '@/lib/utils'

type Product = components['schemas']['Product']

const anchor = (text: string) => `guide-${text.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`

function Heading({ level, children }: { level: 1 | 2 | 3; children?: ReactNode }) {
  const Tag = `h${level + 1}` as 'h2' | 'h3' | 'h4'
  return (
    <Tag id={typeof children === 'string' ? anchor(children) : undefined} className="scroll-mt-24">
      {children}
    </Tag>
  )
}

function Guide({ id, sections }: { id: number; sections: string[] }) {
  const { data: guide, isPending } = useQuery(guideQuery(id))
  if (isPending) return <Skeleton className="h-40" />
  return (
    <div className="grid gap-8 md:grid-cols-[12rem_1fr]">
      {sections.length > 0 && (
        <nav aria-label="Guide contents" className="flex flex-col gap-1 text-sm md:sticky md:top-24 md:self-start">
          <span className="font-semibold">Contents</span>
          {sections.map((s) => (
            <a key={s} href={`#${anchor(s)}`} className="text-muted-foreground hover:text-foreground">
              {s}
            </a>
          ))}
        </nav>
      )}
      <div className="flex max-w-prose flex-col gap-3 leading-relaxed [&_h2]:mt-4 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:mt-3 [&_h3]:text-lg [&_h3]:font-semibold [&_h4]:font-semibold [&_ol]:list-decimal [&_ol]:pl-6 [&_td]:border [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:bg-muted [&_th]:px-2 [&_th]:py-1 [&_th]:text-left [&_ul]:list-disc [&_ul]:pl-6">
        <Markdown
          remarkPlugins={[remarkGfm]}
          components={{
            h1: ({ children }) => <Heading level={1}>{children}</Heading>,
            h2: ({ children }) => <Heading level={2}>{children}</Heading>,
            h3: ({ children }) => <Heading level={3}>{children}</Heading>,
            table: ({ children }) => (
              <div className="overflow-x-auto">
                <table className="text-sm">{children}</table>
              </div>
            ),
          }}
        >
          {guide}
        </Markdown>
      </div>
    </div>
  )
}

function Gallery({ product }: { product: Product }) {
  const [selected, setSelected] = useState(0)
  const images = product.imageUrls
  return (
    <div className="flex flex-col gap-3">
      <ProductImage src={images[selected]} alt={product.name} />
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto">
          {images.map((src, i) => (
            <button
              key={src}
              onClick={() => setSelected(i)}
              aria-label={`Show image ${i + 1}`}
              aria-pressed={i === selected}
              className={cn(
                'w-16 shrink-0 rounded-lg border-2',
                i === selected ? 'border-primary' : 'border-transparent',
              )}
            >
              <ProductImage src={src} alt="" className="rounded-md" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function Quantity({ value, max, onChange }: { value: number; max: number; onChange: (value: number) => void }) {
  return (
    <div className="flex items-center rounded-lg border">
      <Button
        variant="ghost"
        size="icon-lg"
        onClick={() => onChange(value - 1)}
        disabled={value <= 1}
        aria-label="Decrease quantity"
      >
        <Minus />
      </Button>
      <span className="w-8 text-center tabular-nums" aria-label="Quantity">
        {value}
      </span>
      <Button
        variant="ghost"
        size="icon-lg"
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
        aria-label="Increase quantity"
      >
        <Plus />
      </Button>
    </div>
  )
}

// Seed attributes that would contradict the live stock and price.
const hidden = ['availability', 'discountPercentage']
const label = (key: string) => key.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()

function Specifications({ product }: { product: Product }) {
  const { width, height, depth } = product.dimensions
  const rows: [string, string][] = [
    ['SKU', product.sku],
    ['Brand', product.brand],
    ...Object.entries(product.attributes)
      .filter(([k]) => !hidden.includes(k))
      .map(([k, v]): [string, string] => [label(k), String(v)]),
    ['Dimensions', `${width} x ${height} x ${depth} cm`],
  ]
  return (
    <dl className="grid max-w-xl grid-cols-[10rem_1fr] gap-x-4 gap-y-2 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted-foreground first-letter:uppercase">{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  )
}

function AskAboutProduct({ id }: { id: number }) {
  const [history, setHistory] = useState<Exchange[]>([])
  return (
    <section aria-labelledby="ask-heading" className="flex max-w-2xl flex-col gap-3 rounded-lg border p-4">
      <h2 id="ask-heading" className="font-semibold">
        Ask about this product
      </h2>
      <AssistantChat productId={id} history={history} onAnswer={(e) => setHistory((h) => [...h, e])} />
    </section>
  )
}

function ProductSkeleton() {
  return (
    <div className="grid gap-10 md:grid-cols-2" aria-busy="true">
      <Skeleton className="aspect-square rounded-lg" />
      <div className="flex flex-col gap-4">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-10 w-48" />
      </div>
    </div>
  )
}

export function ProductPage() {
  const id = Number(useParams().id)
  const { data, isPending, error } = useQuery(productQuery(id))
  const [quantity, setQuantity] = useState(1)
  const cart = useAddToCart()

  if (error) throw error
  if (isPending) return <ProductSkeleton />
  const { product, stock, guide } = data

  return (
    <div className="flex flex-col gap-10">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-sm text-muted-foreground">
        <Link to="/" className="hover:text-foreground">
          Home
        </Link>
        <ChevronRight className="size-4" />
        <Link to={`/products?category=${product.categorySlug}`} className="hover:text-foreground">
          {product.categoryName}
        </Link>
        <ChevronRight className="size-4" />
        <span className="truncate text-foreground">{product.name}</span>
      </nav>

      <div className="grid gap-10 md:grid-cols-2">
        <Gallery product={product} />
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-sm text-muted-foreground">{product.brand}</span>
            <h1 className="text-3xl font-semibold tracking-tight">{product.name}</h1>
            <Rating value={product.rating} />
          </div>
          <p className="text-2xl font-semibold">{formatPrice(product.price, product.currency)}</p>
          <StockLabel stock={stock} />
          {stock > 0 && (
            <div className="flex gap-3">
              <Quantity value={quantity} max={stock} onChange={setQuantity} />
              <Button
                size="lg"
                className="h-10 flex-1 sm:flex-none sm:px-8"
                disabled={cart.pending}
                onClick={() => cart.add({ productId: product.id, quantity, name: product.name })}
              >
                Add to cart
              </Button>
            </div>
          )}
        </div>
      </div>

      <Tabs defaultValue="description">
        <TabsList>
          <TabsTrigger value="description">Description</TabsTrigger>
          <TabsTrigger value="specifications">Specifications</TabsTrigger>
          <TabsTrigger value="guide">User guide</TabsTrigger>
        </TabsList>
        <TabsContent value="description" className="max-w-prose pt-4 leading-relaxed">
          {product.description}
        </TabsContent>
        <TabsContent value="specifications" className="pt-4">
          <Specifications product={product} />
        </TabsContent>
        <TabsContent value="guide" className="pt-4">
          <Guide id={product.id} sections={guide.sections} />
        </TabsContent>
      </Tabs>

      <AskAboutProduct key={id} id={id} />
    </div>
  )
}
