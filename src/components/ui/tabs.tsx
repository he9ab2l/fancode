import * as React from 'react'
import * as TabsPrimitive from '@radix-ui/react-tabs'
import { cn } from '../../lib/utils'

export const Tabs = TabsPrimitive.Root

export const TabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    className={cn(
      'inline-flex items-center gap-1 border-b border-[var(--line)] text-[12.5px] text-[var(--muted)]',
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
      'relative inline-flex items-center gap-1.5 whitespace-nowrap px-2.5 py-2 text-[12.5px] font-medium text-[var(--muted)] transition-colors duration-[var(--m-in)] hover:text-[var(--ink)] cursor-pointer data-[state=active]:text-[var(--ink)] after:absolute after:inset-x-0 after:bottom-[-1px] after:h-[1.5px] after:bg-transparent after:transition-colors after:duration-[var(--m-in)] data-[state=active]:after:bg-[var(--ink)]',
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

/** 通用可访问下划线标签栏（替代各页面零散手写 tab） */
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
  return (
    <div role="tablist" aria-label={ariaLabel} className={cn('inline-flex items-center gap-1', className)}>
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
              'relative inline-flex items-center gap-1.5 whitespace-nowrap font-medium transition-colors duration-[var(--m-in)] cursor-pointer after:absolute after:inset-x-0 after:bottom-0 after:h-[1.5px] after:transition-colors after:duration-[var(--m-in)]',
              size === 'sm' ? 'px-2 py-1.5 text-[12px]' : 'px-2.5 py-2 text-[13px]',
              active
                ? 'text-[var(--ink)] after:bg-[var(--ink)]'
                : 'text-[var(--muted)] hover:text-[var(--ink)] after:bg-transparent',
            )}
          >
            <span>{item.label}</span>
            {item.count !== undefined && (
              <span className="num text-[11px] font-normal text-[var(--faint)]">{item.count}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}
