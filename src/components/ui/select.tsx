import * as SelectPrimitive from '@radix-ui/react-select'
import { Check, ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../../lib/utils'

export interface SelectOption {
  value: string
  label: string
}

export function Select({
  value,
  onValueChange,
  items,
  placeholder = '选择…',
  className,
  'aria-label': ariaLabel,
  size = 'sm',
  triggerContent,
}: {
  value: string
  onValueChange: (val: string) => void
  items: SelectOption[]
  placeholder?: string
  className?: string
  'aria-label'?: string
  size?: 'xs' | 'sm'
  /** 自定义触发器内容（例如双行标题），传入后替代默认的单行 Value */
  triggerContent?: ReactNode
}) {
  return (
    <SelectPrimitive.Root value={value} onValueChange={onValueChange}>
      <SelectPrimitive.Trigger
        aria-label={ariaLabel}
        className={cn(
          'fc-press inline-flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--line-2)] hover:bg-[var(--surface-2)]/50 focus:border-[var(--muted)] focus:outline-none cursor-pointer whitespace-nowrap',
          size === 'xs' ? 'h-7 px-2 text-xs' : 'h-8 px-2.5 text-[12.5px]',
          className,
        )}
      >
        {triggerContent ?? <SelectPrimitive.Value placeholder={placeholder} />}
        <SelectPrimitive.Icon>
          <ChevronDown className="h-3.5 w-3.5 text-[var(--muted)] transition-transform duration-150" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={4}
          style={{ transformOrigin: 'var(--radix-select-content-transform-origin)' }}
          className="fc-popover z-50 max-h-64 min-w-[var(--radix-select-trigger-width)] overflow-y-auto overscroll-contain rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)] p-1 text-[var(--ink)] shadow-[var(--shadow-pop)]"
        >
          <SelectPrimitive.Viewport>
            {items.map((item) => (
              <SelectPrimitive.Item
                key={item.value}
                value={item.value}
                className="relative flex cursor-pointer select-none items-center justify-between gap-2 rounded-[var(--radius-sm)] py-1.5 pl-2.5 pr-7 text-[12.5px] outline-none data-[highlighted]:bg-[var(--surface-2)] data-[state=checked]:text-[var(--ink)] data-[state=checked]:font-medium"
              >
                <SelectPrimitive.ItemText>{item.label}</SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator className="absolute right-2 flex items-center">
                  <Check className="h-3.5 w-3.5 text-[var(--accent)]" />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  )
}
