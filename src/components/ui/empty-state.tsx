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
      <p className="text-[13.5px] font-medium text-[var(--ink-2)]">{title}</p>
      {description && <p className="mt-1 max-w-sm text-[12.5px] text-[var(--muted)]">{description}</p>}
      {action && <div className="mt-3.5">{action}</div>}
    </div>
  )
}
