import { cn } from '../../lib/utils'
import { useSlidingIndicator } from './sliding-indicator'

export interface SegmentedItem {
  value: string
  label: string
}

export function SegmentedControl({
  value,
  onValueChange,
  items,
  'aria-label': ariaLabel,
  fullWidth = false,
  className,
}: {
  value: string
  onValueChange: (val: string) => void
  items: SegmentedItem[]
  'aria-label'?: string
  fullWidth?: boolean
  className?: string
}) {
  const { containerRef, style: indicatorStyle } = useSlidingIndicator('horizontal', [value, items.length, fullWidth])

  return (
    <div
      ref={containerRef}
      role="group"
      aria-label={ariaLabel}
      className={cn(
        'relative inline-flex h-8 items-center rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface-2)] p-0.5',
        fullWidth && 'flex w-full',
        className,
      )}
    >
      <span
        aria-hidden="true"
        style={indicatorStyle}
        className="pointer-events-none absolute inset-y-0.5 left-0 rounded-[var(--radius-sm)] bg-[var(--surface)] shadow-[var(--shadow-raised)]"
      />
      {items.map((item) => {
        const active = item.value === value
        return (
          <button
            key={item.value}
            type="button"
            aria-pressed={active}
            onClick={() => onValueChange(item.value)}
            className={cn(
              'relative z-[1] h-full rounded-[var(--radius-sm)] px-3 text-[length:var(--text-xs)] font-medium transition-colors duration-[var(--m-in)] ease-[var(--m-ease)] cursor-pointer whitespace-nowrap',
              fullWidth && 'flex-1 text-center',
              active ? 'text-[var(--ink)]' : 'text-[var(--muted)] hover:text-[var(--ink)]',
            )}
          >
            {item.label}
          </button>
        )
      })}
    </div>
  )
}
