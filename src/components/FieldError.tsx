import { ApiError } from '@/api/client'

/// The API's validation messages for one field (`name`, or a nested field such as `dimensions.width`).
export function FieldError({ error, name }: { error: unknown; name: string }) {
  if (!(error instanceof ApiError)) return null
  const messages = error.errors.filter((e) => e.field === name || e.field.startsWith(`${name}.`))
  if (messages.length === 0) return null
  return (
    <p className="text-sm text-destructive" id={`${name}-error`}>
      {messages.map((m) => m.message).join('; ')}
    </p>
  )
}
