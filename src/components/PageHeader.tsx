import type { ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { cn } from '../lib/utils'
import { useSlidingIndicator } from './ui/sliding-indicator'

export default function PageHeader({
  title,
  actions,
  tabs,
  tabKey,
  className,
}: {
  title: string
  actions?: ReactNode
  tabs?: ReactNode
  /** 当 tabs 依赖本地 state 而非路由时传入，确保滑动指示条随切换即时更新 */
  tabKey?: string
  className?: string
}) {
  const { pathname } = useLocation()
  const { containerRef, style } = useSlidingIndicator('horizontal', [pathname, tabKey, Boolean(tabs)])

  return (
    <header className={cn('mb-6', className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h1 className="min-w-0 text-[22px] font-semibold leading-tight tracking-[-0.025em] text-[var(--ink)]">
          {title}
        </h1>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {tabs && (
        <nav
          ref={containerRef as React.RefObject<HTMLElement>}
          className="relative mt-3.5 flex items-center gap-1 overflow-x-auto overflow-y-hidden border-b border-[var(--line)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {tabs}
          <span
            aria-hidden="true"
            style={style}
            className="pointer-events-none absolute bottom-0 left-0 h-[2px] rounded-full bg-[var(--ink)]"
          />
        </nav>
      )}
    </header>
  )
}
