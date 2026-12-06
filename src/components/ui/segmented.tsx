import { cn } from '../../lib/utils'

export interface SegmentedItem {
  value: string
  label: string
}

export function SegmentedControl({
  value,
  onValueChange,
  items,
  'aria-label': ariaLabel,
  className,
}: {
  value: string
  onValueChange: (val: string) => void
  items: SegmentedItem[]
  'aria-label'?: string
  className?: string
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex items-center rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface-2)] p-0.5',
        className,
      )}
    >
      {items.map((item) => {
        const active = item.value === value
        return (
          <button
            key={item.value}
            type="button"
            aria-pressed={active}
            onClick={() => onValueChange(item.value)}
            className={cn(
              'h-6 rounded-[var(--radius-sm)] px-2.5 text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap',
              active
                ? 'bg-[var(--surface)] text-[var(--ink)] shadow-2xs'
                : 'text-[var(--muted)] hover:text-[var(--ink)]',
            )}
          >
            {item.label}
          </button>
        )
      })}
    </div>
  )
}
