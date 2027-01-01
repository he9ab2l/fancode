import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import { cn } from '../../lib/utils'

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => !el.hasAttribute('disabled') && el.getAttribute('aria-hidden') !== 'true',
  )
}

function useDialogFocus({
  open,
  onClose,
  containerRef,
  initialFocusRef,
  skipRestoreFocusRef,
}: {
  open: boolean
  onClose: () => void
  containerRef: RefObject<HTMLDivElement | null>
  initialFocusRef?: RefObject<HTMLElement | null>
  skipRestoreFocusRef?: { current: boolean }
}) {
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return
    const previousActive =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    if (skipRestoreFocusRef) {
      skipRestoreFocusRef.current = false
    }

    // Move initial focus inside dialog
    const focusInitial = () => {
      const target = initialFocusRef?.current
      if (target && containerRef.current?.contains(target)) {
        target.focus()
        return
      }
      if (containerRef.current) {
        const focusables = getFocusableElements(containerRef.current)
        if (focusables.length > 0) {
          focusables[0].focus()
        } else {
          containerRef.current.focus()
        }
      }
    }
    focusInitial()

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing) return
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        onCloseRef.current()
        return
      }
      if (e.key === 'Tab' && containerRef.current) {
        const focusables = getFocusableElements(containerRef.current)
        if (focusables.length === 0) {
          e.preventDefault()
          containerRef.current.focus()
          return
        }
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        const active = document.activeElement as HTMLElement | null
        if (e.shiftKey) {
          if (!active || active === first || !containerRef.current.contains(active)) {
            e.preventDefault()
            last.focus()
          }
        } else if (!active || active === last || !containerRef.current.contains(active)) {
          e.preventDefault()
          first.focus()
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      if (!skipRestoreFocusRef?.current && previousActive && previousActive.isConnected) {
        previousActive.focus()
      }
    }
  }, [open, containerRef, initialFocusRef, skipRestoreFocusRef])
}

export function useDrawerFocus({
  open,
  onClose,
  containerRef,
  initialFocusRef,
}: {
  open: boolean
  onClose: () => void
  containerRef: RefObject<HTMLElement | null>
  initialFocusRef?: RefObject<HTMLElement | null>
}) {
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return
    const previousActive =
      document.activeElement instanceof HTMLElement ? document.activeElement : null

    const target = initialFocusRef?.current
    if (target && containerRef.current?.contains(target)) {
      target.focus()
    } else if (containerRef.current) {
      const focusables = getFocusableElements(containerRef.current)
      if (focusables.length > 0) {
        focusables[0].focus()
      } else {
        containerRef.current.focus()
      }
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing || e.key !== 'Escape') return
      // Let modal dialogs handle Escape first when any dialog is mounted
      if (document.querySelector('[role="dialog"]')) return
      e.preventDefault()
      e.stopPropagation()
      onCloseRef.current()
    }

    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      const active = document.activeElement
      const shouldRestore =
        !active ||
        active === document.body ||
        (containerRef.current && containerRef.current.contains(active))
      if (shouldRestore && previousActive && previousActive.isConnected) {
        previousActive.focus()
      }
    }
  }, [open, containerRef, initialFocusRef])
}

export function WincModalShell({
  open,
  onClose,
  ariaLabel,
  ariaLabelledBy,
  align = 'center',
  backdropClassName,
  panelClassName,
  initialFocusRef,
  skipRestoreFocusRef,
  children,
}: {
  open: boolean
  onClose: () => void
  ariaLabel?: string
  ariaLabelledBy?: string
  align?: 'center' | 'top'
  backdropClassName?: string
  panelClassName?: string
  initialFocusRef?: RefObject<HTMLElement | null>
  skipRestoreFocusRef?: { current: boolean }
  children: ReactNode
}) {
  const containerRef = useRef<HTMLDivElement>(null)

  useDialogFocus({
    open,
    onClose,
    containerRef,
    initialFocusRef,
    skipRestoreFocusRef,
  })

  if (!open) return null

  return (
    <div
      className={cn(
        'fixed inset-0 z-50 flex justify-center',
        align === 'top' ? 'items-start bg-black/40 pt-[12vh]' : 'items-center bg-black/50 p-4',
        backdropClassName,
      )}
      onClick={onClose}
    >
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className={cn(
          'overflow-hidden rounded-[10px] border border-[var(--popup-border)] bg-[var(--popup)] shadow-[var(--shadow-popup)] focus:outline-none',
          panelClassName,
        )}
      >
        {children}
      </div>
    </div>
  )
}
