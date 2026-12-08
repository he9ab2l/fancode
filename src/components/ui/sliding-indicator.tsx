import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

export interface IndicatorRect {
  offset: number
  size: number
  visible: boolean
  animated: boolean
}

const ACTIVE_SELECTOR = '[aria-current="page"], [aria-current="true"], [data-active="true"], [data-state="active"]'

/**
 * 测量容器内当前激活项的位置与尺寸，驱动横向/竖向滑动高亮指示器。
 * 首次挂载直接落位不闪烁，之后每次切换走 GPU transform 丝滑过渡。
 */
export function useSlidingIndicator(
  axis: 'horizontal' | 'vertical',
  deps: readonly unknown[],
  selector: string = ACTIVE_SELECTOR,
) {
  const containerRef = useRef<HTMLElement | null>(null)
  const mountedRef = useRef(false)
  const [rect, setRect] = useState<IndicatorRect>({
    offset: 0,
    size: 0,
    visible: false,
    animated: false,
  })

  const measure = useCallback(
    (allowAnimate: boolean) => {
      const container = containerRef.current
      if (!container) return
      const active = container.querySelector<HTMLElement>(selector)
      if (!active) {
        setRect((prev) => (prev.visible ? { ...prev, visible: false } : prev))
        return
      }
      const offset = axis === 'horizontal' ? active.offsetLeft : active.offsetTop
      const size = axis === 'horizontal' ? active.offsetWidth : active.offsetHeight
      if (size <= 0) return
      setRect((prev) => {
        if (prev.visible && prev.offset === offset && prev.size === size) return prev
        return {
          offset,
          size,
          visible: true,
          animated: allowAnimate && mountedRef.current,
        }
      })
      mountedRef.current = true
    },
    [axis, selector],
  )

  useLayoutEffect(() => {
    measure(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measure, ...deps])

  useEffect(() => {
    const container = containerRef.current
    if (!container || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => measure(false))
    ro.observe(container)
    return () => ro.disconnect()
  }, [measure])

  const style: React.CSSProperties =
    axis === 'horizontal'
      ? {
          width: rect.size,
          transform: `translate3d(${rect.offset}px, 0, 0)`,
          opacity: rect.visible ? 1 : 0,
          transition: rect.animated
            ? 'transform 220ms var(--ease-spring), width 220ms var(--ease-spring), opacity 150ms ease'
            : 'none',
        }
      : {
          height: rect.size,
          transform: `translate3d(0, ${rect.offset}px, 0)`,
          opacity: rect.visible ? 1 : 0,
          transition: rect.animated
            ? 'transform 220ms var(--ease-spring), height 220ms var(--ease-spring), opacity 150ms ease'
            : 'none',
        }

  return { containerRef, rect, style }
}
