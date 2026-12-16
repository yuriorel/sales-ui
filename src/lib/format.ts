import type { components } from '@/api/schema'

type Address = components['schemas']['PostalAddress']

export function formatPrice(price: number, currency: string) {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(price)
}

export function formatDate(iso: string, time = true) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: time ? 'short' : undefined }).format(
    new Date(iso),
  )
}

/// The address as lines for display.
export function addressLines(a: Address) {
  return [a.line1, a.line2, [a.postalCode, a.city, a.region].filter(Boolean).join(' '), a.countryCode].filter(
    (line): line is string => !!line,
  )
}

/// The address entered in `AddressFields`.
export function addressFromForm(form: FormData): Address {
  const text = (name: keyof Address) => String(form.get(name) ?? '').trim()
  return {
    line1: text('line1'),
    line2: text('line2') || undefined,
    city: text('city'),
    region: text('region') || undefined,
    postalCode: text('postalCode'),
    countryCode: text('countryCode').toUpperCase(),
  }
}
