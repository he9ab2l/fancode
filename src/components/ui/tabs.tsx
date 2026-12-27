import * as React from 'react'
import * as TabsPrimitive from '@radix-ui/react-tabs'
import { cn } from '../../lib/utils'
import { useSlidingIndicator } from './sliding-indicator'

export const Tabs = TabsPrimitive.Root

export const TabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    className={cn(
      'inline-flex items-center gap-1 border-b border-[var(--line)] text-[length:var(--text-sm)] text-[var(--muted)]',
      className,
    )}
    {...props}
  />
))
TabsList.displayName = 'TabsList'

export const TabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(
      'relative inline-flex items-center gap-1.5 whitespace-nowrap px-3 py-2 text-[length:var(--text-sm)] font-medium text-[var(--muted)] transition-colors duration-[var(--m-in)] hover:text-[var(--ink)] cursor-pointer data-[state=active]:text-[var(--ink)] after:absolute after:inset-x-0 after:bottom-[-1px] after:h-[2px] after:bg-transparent after:transition-colors after:duration-[var(--m-in)] data-[state=active]:after:bg-[var(--accent)]',
      className,
    )}
    {...props}
  />
))
TabsTrigger.displayName = 'TabsTrigger'

export const TabsContent = TabsPrimitive.Content

export interface UnderlineTabItem<T extends string = string> {
  value: T
  label: string
  count?: number
}

/** 通用可访问下划线标签栏（配 GPU 滑动指示条，零 layout thrashing） */
export function UnderlineTabBar<T extends string>({
  items,
  value,
  onValueChange,
  'aria-label': ariaLabel,
  size = 'md',
  className,
}: {
  items: UnderlineTabItem<T>[]
  value: T
  onValueChange: (val: T) => void
  'aria-label'?: string
  size?: 'sm' | 'md'
  className?: string
}) {
  const { containerRef, style: indicatorStyle } = useSlidingIndicator('horizontal', [value, items.length, size])

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      className={cn('relative inline-flex items-center gap-1', className)}
    >
      <span
        aria-hidden="true"
        style={indicatorStyle}
        className="pointer-events-none absolute bottom-0 left-0 h-[2px] rounded-full bg-[var(--accent)]"
      />
      {items.map((item) => {
        const active = item.value === value
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onValueChange(item.value)}
            className={cn(
              'relative inline-flex items-center gap-1.5 whitespace-nowrap font-medium transition-colors duration-[var(--m-in)] cursor-pointer',
              size === 'sm' ? 'px-2 py-2 text-[length:var(--text-xs)]' : 'px-3 py-2 text-[length:var(--text-sm)]',
              active ? 'text-[var(--ink)]' : 'text-[var(--muted)] hover:text-[var(--ink)]',
            )}
          >
            <span>{item.label}</span>
            {item.count !== undefined && (
              <span className="num text-[length:var(--text-micro)] font-normal text-[var(--faint)]">{item.count}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}
