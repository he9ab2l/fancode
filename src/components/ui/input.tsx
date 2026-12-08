import * as React from 'react'
import { Search, X } from 'lucide-react'
import { cn } from '../../lib/utils'

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, type, ...props }, ref) => {
  return (
    <input
      ref={ref}
      type={type}
      className={cn(
        'flex h-8 w-full rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-[13px] text-[var(--ink)] placeholder:text-[var(--faint)] transition-[border-color,background-color] duration-150 ease-[var(--ease-out)] hover:border-[var(--line-2)] focus:border-[var(--muted)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  )
})
Input.displayName = 'Input'

export interface SearchInputProps extends Omit<InputProps, 'onChange'> {
  value: string
  onValueChange: (val: string) => void
}

export const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(
  ({ className, value, onValueChange, placeholder = '搜索…', ...props }, ref) => {
    return (
      <div className={cn('relative flex items-center', className)}>
        <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[var(--faint)]" aria-hidden="true" />
        <Input
          ref={ref}
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          placeholder={placeholder}
          className="pl-8 pr-7"
          {...props}
        />
        {value && (
          <button
            type="button"
            aria-label="清空搜索"
            onClick={() => onValueChange('')}
            className="absolute right-1.5 flex h-5 w-5 items-center justify-center rounded-[var(--radius-sm)] text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>
    )
  },
)
SearchInput.displayName = 'SearchInput'
