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
    <header
      className={cn(
        tabs ? 'mb-6 border-b border-[var(--line)]' : 'mb-6',
        className,
      )}
    >
      <div className={cn('flex flex-wrap items-end justify-between gap-3', tabs && 'pb-3')}>
        <div className="min-w-0">
          <h1 className="text-[length:var(--text-lg)] font-semibold leading-7 tracking-[-0.025em] text-[var(--ink)]">{title}</h1>
          {description && <p className="mt-1 text-[length:var(--text-sm)] leading-5 text-[var(--muted)]">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {tabs && <nav aria-label={`${title}视图切换`} className="flex items-center gap-1 overflow-x-auto">{tabs}</nav>}
    </header>
  )
}
