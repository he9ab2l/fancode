import type { ReactNode } from 'react'
import { cn } from '../lib/utils'

export default function PageHeader({
  title,
  description,
  actions,
  tabs,
  className,
}: {
  title: string
  description?: string
  actions?: ReactNode
  tabs?: ReactNode
  className?: string
}) {
  return (
    <header className={cn('mb-5 border-b border-[var(--line)] pb-3.5', tabs && 'pb-0', className)}>
      <div className={cn('flex flex-wrap items-start justify-between gap-3', tabs && 'pb-3')}>
        <div className="min-w-0">
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[var(--ink)]">{title}</h1>
          {description && <p className="mt-0.5 text-[13px] text-[var(--muted)]">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {tabs && <nav className="flex items-center gap-1 overflow-x-auto">{tabs}</nav>}
    </header>
  )
}
