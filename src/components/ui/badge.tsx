import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '../../lib/utils'

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-[var(--radius-sm)] border px-1.5 py-0.5 text-[length:var(--text-micro)] font-medium leading-4 whitespace-nowrap',
  {
    variants: {
      tone: {
        neutral: 'border-[var(--line)] bg-[var(--surface-2)] text-[var(--ink-2)]',
        outline: 'border-[var(--line)] bg-transparent text-[var(--muted)]',
        accent: 'border-transparent bg-[var(--accent-soft)] text-[var(--accent-ink)]',
        ok: 'border-transparent bg-[var(--ok-soft)] text-[var(--ok)]',
        warn: 'border-transparent bg-[var(--warn-soft)] text-[var(--warn)]',
        bad: 'border-transparent bg-[var(--bad-soft)] text-[var(--bad)]',
        info: 'border-transparent bg-[var(--info-soft)] text-[var(--info)]',
      },
    },
    defaultVariants: {
      tone: 'neutral',
    },
  },
)

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />
}
