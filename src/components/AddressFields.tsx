import type { components } from '@/api/schema'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

type Address = components['schemas']['PostalAddress']

const fields: {
  name: keyof Address
  label: string
  autoComplete: string
  maxLength: number
  required?: boolean
  pattern?: string
  title?: string
}[] = [
  { name: 'line1', label: 'Address line 1', autoComplete: 'address-line1', maxLength: 200, required: true },
  { name: 'line2', label: 'Address line 2 (optional)', autoComplete: 'address-line2', maxLength: 200 },
  { name: 'city', label: 'City', autoComplete: 'address-level2', maxLength: 100, required: true },
  { name: 'region', label: 'State or region (optional)', autoComplete: 'address-level1', maxLength: 100 },
  { name: 'postalCode', label: 'Postal code', autoComplete: 'postal-code', maxLength: 20, required: true },
  {
    name: 'countryCode',
    label: 'Country code',
    autoComplete: 'country',
    maxLength: 2,
    required: true,
    pattern: '[A-Za-z]{2}',
    title: 'Two letters, for example US',
  },
]

/// Postal address inputs, validated as the API does; read them back with `addressFromForm` from `@/lib/format`.
export function AddressFields({ value }: { value?: Address }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map(({ name, label, ...input }) => (
        <div
          key={name}
          className={name.startsWith('line') ? 'flex flex-col gap-2 sm:col-span-2' : 'flex flex-col gap-2'}
        >
          <Label htmlFor={name}>{label}</Label>
          <Input id={name} name={name} defaultValue={value?.[name] ?? ''} {...input} />
        </div>
      ))}
    </div>
  )
}
