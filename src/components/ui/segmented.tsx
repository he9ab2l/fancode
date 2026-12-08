import { useLayoutEffect, useRef, useState } from 'react'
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
  const containerRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<Map<string, HTMLButtonElement>>(new Map())
  const [pill, setPill] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  })
  const hasMeasuredRef = useRef(false)

  useLayoutEffect(() => {
    const activeEl = itemRefs.current.get(value)
    if (!activeEl) return
    const next = { left: activeEl.offsetLeft, width: activeEl.offsetWidth, ready: hasMeasuredRef.current }
    hasMeasuredRef.current = true
    setPill(next)
  }, [value, items])

  return (
    <div
      ref={containerRef}
      role="group"
      aria-label={ariaLabel}
      className={cn(
        'relative inline-flex items-center rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface-2)] p-0.5',
        className,
      )}
    >
      {pill.width > 0 && (
        <span
          aria-hidden="true"
          style={{
            width: pill.width,
            transform: `translateX(${pill.left - 2}px)`,
            transition: pill.ready
              ? 'transform 220ms var(--ease-spring), width 220ms var(--ease-spring)'
              : 'none',
          }}
          className="pointer-events-none absolute bottom-0.5 left-0.5 top-0.5 rounded-[calc(var(--radius-md)-2px)] bg-[var(--surface)] shadow-[var(--shadow-btn)]"
        />
      )}
      {items.map((item) => {
        const active = item.value === value
        return (
          <button
            key={item.value}
            ref={(el) => {
              if (el) itemRefs.current.set(item.value, el)
              else itemRefs.current.delete(item.value)
            }}
            type="button"
            aria-pressed={active}
            onClick={() => onValueChange(item.value)}
            className={cn(
              'relative z-10 h-6 flex-1 rounded-[calc(var(--radius-md)-2px)] px-2.5 text-[12px] font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap',
              active
                ? 'text-[var(--ink)]'
                : 'text-[var(--muted)] hover:text-[var(--ink)]',
              pill.width === 0 && active && 'bg-[var(--surface)] shadow-[var(--shadow-btn)]',
            )}
          >
            {item.label}
          </button>
        )
      })}
    </div>
  )
}
