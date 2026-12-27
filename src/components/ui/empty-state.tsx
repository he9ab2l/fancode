import type { ReactNode } from 'react'
import { cn } from '../../lib/utils'

export function EmptyState({
  title,
  description,
  action,
  className,
}: {
  title: string
  description?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-4 py-10 text-center', className)}>
      <p className="text-[length:var(--text-base)] font-medium leading-5 text-[var(--ink-2)]">{title}</p>
      {description && <p className="mt-1 max-w-sm text-[length:var(--text-xs)] leading-5 text-[var(--muted)]">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
