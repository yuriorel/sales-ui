import { Minus, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/// A quantity stepper from 1 to `max`; `item` names what is counted when there are several steppers on a page.
export function Quantity({
  value,
  max,
  onChange,
  disabled,
  item,
  size = 'icon-lg',
}: {
  value: number
  max: number
  onChange: (value: number) => void
  disabled?: boolean
  item?: string
  size?: 'icon-lg' | 'icon-sm'
}) {
  const of = item ? ` of ${item}` : ''
  return (
    <div className="flex w-fit items-center rounded-lg border">
      <Button
        variant="ghost"
        size={size}
        onClick={() => onChange(value - 1)}
        disabled={disabled || value <= 1}
        aria-label={`Decrease quantity${of}`}
      >
        <Minus />
      </Button>
      <span
        className={cn('text-center tabular-nums', size === 'icon-lg' ? 'w-8' : 'w-6 text-sm')}
        aria-label={`Quantity${of}`}
      >
        {value}
      </span>
      <Button
        variant="ghost"
        size={size}
        onClick={() => onChange(value + 1)}
        disabled={disabled || value >= max}
        aria-label={`Increase quantity${of}`}
      >
        <Plus />
      </Button>
    </div>
  )
}
