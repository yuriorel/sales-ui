import type { components } from '@/api/schema'

type Product = components['schemas']['Product']
export type ProductData = components['schemas']['ProductData']

/// The form's text for each field of a product.
export type ProductFormValues = Record<
  | 'sku'
  | 'categoryId'
  | 'name'
  | 'brand'
  | 'description'
  | 'price'
  | 'currency'
  | 'rating'
  | 'tags'
  | 'imageUrls'
  | 'width'
  | 'height'
  | 'depth'
  | 'attributes'
  | 'userGuide',
  string
>

export const emptyProduct: ProductFormValues = {
  sku: '',
  categoryId: '',
  name: '',
  brand: '',
  description: '',
  price: '',
  currency: 'USD',
  rating: '',
  tags: '',
  imageUrls: '',
  width: '',
  height: '',
  depth: '',
  attributes: '',
  userGuide: '',
}

/// The form text for a product; brand, rating and dimensions are `null` for products saved without them.
export function productToForm(product: Product, userGuide: string): ProductFormValues {
  const d = product.dimensions as Product['dimensions'] | null
  const text = (value: number | string | null | undefined) => (value == null ? '' : String(value))
  return {
    sku: product.sku,
    categoryId: String(product.categoryId),
    name: product.name,
    brand: text(product.brand),
    description: product.description,
    price: String(product.price),
    currency: product.currency,
    rating: text(product.rating),
    tags: product.tags.join(', '),
    imageUrls: product.imageUrls.join('\n'),
    width: text(d?.width),
    height: text(d?.height),
    depth: text(d?.depth),
    attributes: Object.entries(product.attributes)
      .map(([k, v]) => `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`)
      .join('\n'),
    userGuide,
  }
}

const lines = (text: string) =>
  text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)

/// `key: value` lines; a value that reads as JSON (a number, true, false) keeps that type.
function parseAttributes(text: string) {
  return Object.fromEntries(
    lines(text).flatMap((line) => {
      const at = line.indexOf(':')
      if (at <= 0) return []
      const value = line.slice(at + 1).trim()
      try {
        const parsed: unknown = JSON.parse(value)
        return [[line.slice(0, at).trim(), typeof parsed === 'string' ? value : parsed]]
      } catch {
        return [[line.slice(0, at).trim(), value]]
      }
    }),
  )
}

/// The guide's section titles, used by the store for its contents list: its `##` headings, or its `#` headings
/// when it has none.
export function guideSections(markdown: string) {
  const headings = (level: string) =>
    [...markdown.matchAll(new RegExp(`^${level} +(.+?)\\s*#*$`, 'gm'))].map((m) => m[1].trim())
  const second = headings('##')
  return second.length ? second : headings('#')
}

const number = (text: string) => (text.trim() === '' ? undefined : Number(text))

/// The request body for the form's values. Dimensions are sent only when one of them is filled in.
export function productFromForm(v: ProductFormValues): ProductData {
  const dimensions = [v.width, v.height, v.depth].some((d) => d.trim() !== '')
    ? { width: Number(v.width), height: Number(v.height), depth: Number(v.depth) }
    : undefined
  return {
    sku: v.sku.trim().toUpperCase(),
    categoryId: Number(v.categoryId),
    name: v.name.trim(),
    brand: v.brand.trim() || undefined,
    description: v.description.trim(),
    price: Number(v.price),
    currency: v.currency.trim().toUpperCase() || undefined,
    rating: number(v.rating),
    tags: v.tags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean),
    imageUrls: lines(v.imageUrls),
    dimensions,
    attributes: parseAttributes(v.attributes),
    userGuide: v.userGuide,
    guideSections: guideSections(v.userGuide),
  }
}
