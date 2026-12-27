import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { Loader2 } from 'lucide-react'
import { cn } from '../../lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap font-medium transition-[background-color,border-color,color,transform,opacity] duration-[var(--m-in)] ease-[var(--m-ease)] active:scale-[0.975] disabled:pointer-events-none disabled:opacity-45 cursor-pointer select-none',
  {
    variants: {
      variant: {
        primary:
          'bg-[var(--accent)] text-[var(--on-accent)] border border-transparent hover:opacity-92 shadow-[var(--shadow-raised)]',
        secondary:
          'bg-[var(--surface-2)] text-[var(--ink)] border border-[var(--line)] hover:bg-[var(--surface-3)] hover:border-[var(--line-2)]',
        outline:
          'bg-transparent text-[var(--ink-2)] border border-[var(--line)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] hover:border-[var(--line-2)]',
        ghost:
          'bg-transparent text-[var(--ink-2)] border border-transparent hover:bg-[var(--surface-2)] hover:text-[var(--ink)]',
        danger:
          'bg-[var(--bad-soft)] text-[var(--bad)] border border-transparent hover:bg-[var(--bad)] hover:text-white',
      },
      size: {
        xs: 'h-7 px-2 text-[length:var(--text-xs)] rounded-[var(--radius-sm)]',
        sm: 'h-8 px-3 text-[length:var(--text-sm)] rounded-[var(--radius-md)]',
        md: 'h-9 px-4 text-[length:var(--text-sm)] rounded-[var(--radius-md)]',
        lg: 'h-10 px-4 text-[length:var(--text-base)] rounded-[var(--radius-md)]',
        icon: 'h-8 w-8 rounded-[var(--radius-md)] p-0',
        'icon-sm': 'h-7 w-7 rounded-[var(--radius-sm)] p-0',
      },
    },
    defaultVariants: {
      variant: 'outline',
      size: 'sm',
    },
  },
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
  loading?: boolean
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading = false, disabled, children, ...props }, ref) => {
    if (asChild) {
      return (
        <Slot ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props}>
          {children}
        </Slot>
      )
    }
    return (
      <button
        ref={ref}
        type={props.type ?? 'button'}
        className={cn(buttonVariants({ variant, size }), className)}
        disabled={disabled || loading}
        {...props}
      >
        {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
        {children}
      </button>
    )
  },
)
Button.displayName = 'Button'
