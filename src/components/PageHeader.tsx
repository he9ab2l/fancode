import type { ReactNode } from 'react'
import { cn } from '../lib/utils'

export default function PageHeader({
  title,
  actions,
  tabs,
  className,
}: {
  title: string
  actions?: ReactNode
  tabs?: ReactNode
  className?: string
}) {
  return (
    <header className={cn('mb-5', className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h1 className="min-w-0 text-[23px] font-semibold leading-tight tracking-[-0.025em] text-[var(--ink)]">
          {title}
        </h1>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {tabs && (
        <nav className="mt-3 flex items-center gap-0.5 overflow-x-auto border-b border-[var(--line)]">
          {tabs}
        </nav>
      )}
    </header>
  )
}
