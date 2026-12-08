import * as React from 'react'
import * as TabsPrimitive from '@radix-ui/react-tabs'
import { cn } from '../../lib/utils'

export const Tabs = TabsPrimitive.Root

export const TabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, children, ...props }, ref) => {
  const localRef = React.useRef<HTMLDivElement | null>(null)
  const mountedRef = React.useRef(false)
  const [bar, setBar] = React.useState({ left: 0, width: 0, visible: false, animated: false })

  const measure = React.useCallback((allowAnimate: boolean) => {
    const el = localRef.current
    if (!el) return
    const active = el.querySelector<HTMLElement>('[data-state="active"]')
    if (!active) {
      setBar((p) => (p.visible ? { ...p, visible: false } : p))
      return
    }
    const left = active.offsetLeft
    const width = active.offsetWidth
    if (width <= 0) return
    setBar((p) => {
      if (p.visible && p.left === left && p.width === width) return p
      return { left, width, visible: true, animated: allowAnimate && mountedRef.current }
    })
    mountedRef.current = true
  }, [])

  React.useLayoutEffect(() => {
    measure(false)
    const el = localRef.current
    if (!el) return
    const mo = new MutationObserver(() => measure(true))
    mo.observe(el, { subtree: true, attributes: true, attributeFilter: ['data-state'] })
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => measure(false)) : null
    ro?.observe(el)
    return () => {
      mo.disconnect()
      ro?.disconnect()
    }
  }, [measure])

  return (
    <TabsPrimitive.List
      ref={(node) => {
        localRef.current = node
        if (typeof ref === 'function') ref(node)
        else if (ref) ref.current = node
      }}
      className={cn(
        'relative inline-flex items-center gap-1 border-b border-[var(--line)] text-[12.5px] text-[var(--muted)]',
        className,
      )}
      {...props}
    >
      {children}
      <span
        aria-hidden="true"
        style={{
          width: bar.width,
          transform: `translate3d(${bar.left}px, 0, 0)`,
          opacity: bar.visible ? 1 : 0,
          transition: bar.animated
            ? 'transform 220ms var(--ease-spring), width 220ms var(--ease-spring), opacity 150ms ease'
            : 'none',
        }}
        className="pointer-events-none absolute bottom-0 left-0 h-[2px] rounded-full bg-[var(--ink)]"
      />
    </TabsPrimitive.List>
  )
})
TabsList.displayName = 'TabsList'

export const TabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(
      'relative inline-flex items-center gap-1.5 whitespace-nowrap px-2.5 py-2 text-[12.5px] font-medium text-[var(--muted)] transition-colors hover:text-[var(--ink)] cursor-pointer data-[state=active]:text-[var(--ink)]',
      className,
    )}
    {...props}
  />
))
TabsTrigger.displayName = 'TabsTrigger'

export const TabsContent = TabsPrimitive.Content
