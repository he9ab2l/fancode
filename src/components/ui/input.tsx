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
        'flex h-8 w-full rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)] px-3 py-1 text-[length:var(--text-sm)] text-[var(--ink)] placeholder:text-[var(--faint)] transition-[border-color,box-shadow,background-color] duration-[var(--m-in)] ease-[var(--m-ease)] hover:border-[var(--line-2)] focus-visible:border-[var(--accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/20 disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  )
})
Input.displayName = 'Input'

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(({ className, ...props }, ref) => {
  return (
    <textarea
      ref={ref}
      className={cn(
        'flex w-full rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-[length:var(--text-sm)] leading-relaxed text-[var(--ink)] placeholder:text-[var(--faint)] transition-[border-color,box-shadow,background-color] duration-[var(--m-in)] ease-[var(--m-ease)] hover:border-[var(--line-2)] focus-visible:border-[var(--accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/20 disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  )
})
Textarea.displayName = 'Textarea'

export interface SearchInputProps extends Omit<InputProps, 'onChange'> {
  value: string
  onValueChange: (val: string) => void
}

export const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(
  ({ className, value, onValueChange, placeholder = '搜索…', ...props }, ref) => {
    return (
      <div className={cn('relative flex items-center', className)}>
        <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[var(--faint)]" aria-hidden="true" />
        <Input
          ref={ref}
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          placeholder={placeholder}
          className="pl-8 pr-8"
          {...props}
        />
        {value && (
          <button
            type="button"
            aria-label="清空搜索"
            onClick={() => onValueChange('')}
            className="absolute right-1.5 flex h-6 w-6 items-center justify-center rounded-[var(--radius-sm)] text-[var(--muted)] transition-colors duration-[var(--m-in)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    )
  },
)
SearchInput.displayName = 'SearchInput'
