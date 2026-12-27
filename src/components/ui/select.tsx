import * as SelectPrimitive from '@radix-ui/react-select'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '../../lib/utils'

export interface SelectOption {
  value: string
  label: string
}

const EMPTY_VALUE_SENTINEL = '__fc_select_empty__'

function encodeValue(val: string): string {
  return val === '' ? EMPTY_VALUE_SENTINEL : val
}

function decodeValue(val: string): string {
  return val === EMPTY_VALUE_SENTINEL ? '' : val
}

export function Select({
  value,
  onValueChange,
  items,
  placeholder = '选择…',
  className,
  'aria-label': ariaLabel,
  id,
  size = 'sm',
}: {
  value: string
  onValueChange: (val: string) => void
  items: SelectOption[]
  placeholder?: string
  className?: string
  'aria-label'?: string
  id?: string
  size?: 'xs' | 'sm'
}) {
  return (
    <SelectPrimitive.Root value={encodeValue(value)} onValueChange={(v) => onValueChange(decodeValue(v))}>
      <SelectPrimitive.Trigger
        id={id}
        aria-label={ariaLabel}
        className={cn(
          'inline-flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] transition-[border-color,box-shadow,background-color] duration-[var(--m-in)] ease-[var(--m-ease)] hover:border-[var(--line-2)] focus-visible:border-[var(--accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/20 cursor-pointer whitespace-nowrap',
          size === 'xs' ? 'h-7 px-2 text-[length:var(--text-xs)]' : 'h-8 px-3 text-[length:var(--text-sm)]',
          className,
        )}
      >
        <SelectPrimitive.Value placeholder={placeholder} />
        <SelectPrimitive.Icon>
          <ChevronDown className="h-3.5 w-3.5 text-[var(--muted)]" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={4}
          className="fc-pop z-[var(--z-popover)] max-h-64 min-w-[var(--radix-select-trigger-width)] overflow-y-auto overscroll-contain rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface-overlay)] p-1 text-[var(--ink)] shadow-[var(--shadow-overlay)]"
        >
          <SelectPrimitive.Viewport>
            {items.map((item) => {
              const encoded = encodeValue(item.value)
              return (
                <SelectPrimitive.Item
                  key={encoded}
                  value={encoded}
                  className="relative flex cursor-pointer select-none items-center justify-between gap-2 rounded-[var(--radius-sm)] py-1.5 pl-3 pr-8 text-[length:var(--text-sm)] outline-none transition-colors duration-[var(--m-in)] data-[highlighted]:bg-[var(--surface-2)] data-[state=checked]:font-medium data-[state=checked]:text-[var(--ink)]"
                >
                  <SelectPrimitive.ItemText>{item.label}</SelectPrimitive.ItemText>
                  <SelectPrimitive.ItemIndicator className="absolute right-2 flex items-center">
                    <Check className="h-3.5 w-3.5 text-[var(--accent-ink)]" />
                  </SelectPrimitive.ItemIndicator>
                </SelectPrimitive.Item>
              )
            })}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  )
}
