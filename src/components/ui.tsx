import {
  forwardRef,
  useEffect,
  useId,
  useRef,
  useState,
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react'
import { createPortal } from 'react-dom'

/* One set of controls for the whole app: solid surfaces, 1px edges, 7px radii. */

type Size = 'sm' | 'md' | 'lg'

/* ------------------------------------------------------------------ Button */

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: ReactNode
  variant?: 'glass' | 'filled'
  destructive?: boolean
  loading?: boolean
  tint?: string
  size?: Size
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { icon, variant = 'glass', destructive, loading, tint, size = 'md', className = '', children, disabled, ...rest },
  ref,
) {
  const iconOnly = Boolean(icon) && (children === undefined || children === null)
  return (
    <button
      ref={ref}
      type="button"
      className={`ui-btn ${className}`.trim()}
      data-variant={variant}
      data-size={size}
      data-icon={iconOnly ? 'only' : undefined}
      data-destructive={destructive ? '' : undefined}
      data-loading={loading ? '' : undefined}
      style={tint && variant === 'glass' ? { color: tint } : undefined}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? <span className="ui-spinner" aria-hidden="true" /> : icon}
      {!iconOnly && <span className="ui-btn-label">{children}</span>}
    </button>
  )
})

/* ------------------------------------------------------------------- Field */

interface InputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'defaultValue' | 'onChange' | 'size'> {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  icon?: ReactNode
  trailing?: ReactNode
  clearable?: boolean
  size?: Size
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { value, defaultValue, onValueChange, icon, trailing, clearable, size = 'md', className = '', ...rest },
  ref,
) {
  const hasValue = value !== undefined ? value.length > 0 : undefined
  return (
    <span className={`ui-field ${className}`.trim()} data-size={size}>
      {icon && <span className="ui-field-icon">{icon}</span>}
      <input
        ref={ref}
        value={value}
        defaultValue={defaultValue}
        onChange={(e) => onValueChange?.(e.target.value)}
        {...rest}
      />
      {trailing && <span className="ui-field-trailing">{trailing}</span>}
      {clearable && hasValue && (
        <button
          type="button"
          className="ui-field-clear"
          aria-label="清空"
          onClick={() => onValueChange?.('')}
        >
          ×
        </button>
      )}
    </span>
  )
})

interface SearchFieldProps extends Omit<InputProps, 'icon' | 'type'> {}

export const SearchField = forwardRef<HTMLInputElement, SearchFieldProps>(function SearchField(
  { placeholder = '搜索', clearable = true, ...rest },
  ref,
) {
  return (
    <Input
      ref={ref}
      type="search"
      placeholder={placeholder}
      clearable={clearable}
      icon={<SearchGlyph />}
      {...rest}
    />
  )
})

function SearchGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" strokeLinecap="round" />
    </svg>
  )
}

/* ------------------------------------------------------------------ Select */

export interface SelectItem {
  value: string
  label: string
  disabled?: boolean
}

interface SelectProps
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'value' | 'defaultValue' | 'onChange' | 'multiple' | 'size'> {
  items: SelectItem[]
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  size?: Size
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { items, value, defaultValue, onValueChange, size = 'md', className = '', ...rest },
  ref,
) {
  return (
    <span className={`ui-select ${className}`.trim()} data-size={size}>
      <select
        ref={ref}
        value={value}
        defaultValue={defaultValue}
        onChange={(e) => onValueChange?.(e.target.value)}
        {...rest}
      >
        {items.map((item) => (
          <option key={item.value} value={item.value} disabled={item.disabled}>
            {item.label}
          </option>
        ))}
      </select>
      <svg className="ui-select-caret" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
        <path d="M2 4l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    </span>
  )
})

/* ------------------------------------------------------------------ Switch */

interface SwitchProps {
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  disabled?: boolean
  'aria-label'?: string
  id?: string
}

export function Switch({ checked, onCheckedChange, disabled, ...rest }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      className="ui-switch"
      aria-checked={checked}
      data-checked={checked ? '' : undefined}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      {...rest}
    >
      <span className="ui-switch-thumb" aria-hidden="true" />
    </button>
  )
}

/* ------------------------------------------------------- SegmentedControl */

export interface SegmentedItem {
  value: string
  label: ReactNode
}

interface SegmentedControlProps {
  items: SegmentedItem[]
  value?: string | null
  onValueChange?: (value: string) => void
  size?: Size
  'aria-label'?: string
  className?: string
}

export function SegmentedControl({
  items,
  value,
  onValueChange,
  size = 'md',
  className = '',
  ...rest
}: SegmentedControlProps) {
  return (
    <div className={`ui-seg ${className}`.trim()} data-size={size} role="group" {...rest}>
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          className="ui-seg-item"
          data-active={item.value === value ? '' : undefined}
          aria-pressed={item.value === value}
          onClick={() => onValueChange?.(item.value)}
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}

/* -------------------------------------------------------------------- Menu */

export interface MenuItem {
  label: ReactNode
  icon?: ReactNode
  onSelect?: () => void
  destructive?: boolean
  disabled?: boolean
}

export type MenuEntry = MenuItem | 'separator'

interface MenuProps {
  items: MenuEntry[]
  'aria-label': string
  icon?: ReactNode
  align?: 'start' | 'end'
  className?: string
  title?: string
  disabled?: boolean
}

export function Menu({ items, icon, align = 'end', className = '', disabled, ...rest }: MenuProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const label = rest['aria-label']
  const title = rest.title

  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    listRef.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={rootRef} className={`ui-menu ${className}`.trim()} data-align={align}>
      <button
        ref={triggerRef}
        type="button"
        className="ui-icon-btn"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        title={title}
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            setOpen(true)
          }
        }}
      >
        {icon ?? <span aria-hidden="true">⋯</span>}
      </button>
      {open && (
        <div ref={listRef} className="ui-menu-list" role="menu" aria-label={label}>
          {items.map((item, index) =>
            item === 'separator' ? (
              <div key={`sep-${index}`} className="ui-menu-sep" role="separator" />
            ) : (
              <button
                key={index}
                type="button"
                role="menuitem"
                className="ui-menu-item"
                data-destructive={item.destructive ? '' : undefined}
                disabled={item.disabled}
                onClick={() => {
                  setOpen(false)
                  item.onSelect?.()
                }}
              >
                {item.icon && <span className="ui-menu-item-icon">{item.icon}</span>}
                <span>{item.label}</span>
              </button>
            ),
          )}
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------- Modal */

interface ModalProps {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  title?: ReactNode
  size?: Size
  closeButton?: boolean
  footer?: ReactNode
  action?: ReactNode
  dismissible?: boolean
  className?: string
  children?: ReactNode
  'aria-label'?: string
}

export function Modal({
  open = false,
  onOpenChange,
  title,
  size = 'md',
  closeButton = true,
  footer,
  action,
  dismissible = true,
  className = '',
  children,
  ...rest
}: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const titleId = useId()

  useEffect(() => {
    if (!open) return
    const previouslyFocused = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panelRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && dismissible) {
        event.stopPropagation()
        onOpenChange?.(false)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = overflow
      document.removeEventListener('keydown', onKey)
      previouslyFocused?.focus?.()
    }
  }, [open, dismissible, onOpenChange])

  if (!open) return null

  return createPortal(
    <div
      className="ui-overlay"
      onPointerDown={(event) => {
        if (!dismissible) return
        if (event.target === event.currentTarget) onOpenChange?.(false)
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={rest['aria-label']}
        tabIndex={-1}
        className={`ui-modal ${className}`.trim()}
        data-size={size}
      >
        {(title || closeButton || action) && (
          <header className="ui-modal-head">
            {title ? <h2 id={titleId}>{title}</h2> : <span />}
            <div className="ui-modal-head-actions">
              {action}
              {closeButton && (
                <button
                  type="button"
                  className="ui-icon-btn"
                  aria-label="关闭"
                  onClick={() => onOpenChange?.(false)}
                >
                  ×
                </button>
              )}
            </div>
          </header>
        )}
        <div className="ui-modal-body">{children}</div>
        {footer && <footer className="ui-modal-foot">{footer}</footer>}
      </div>
    </div>,
    document.body,
  )
}

export function ModalBody({ children, className = '' }: { children?: ReactNode; className?: string }) {
  return <div className={`ui-modal-section ${className}`.trim()}>{children}</div>
}

/* ------------------------------------------------------------------- Sheet */

interface SheetProps {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  title?: ReactNode
  closeButton?: boolean
  fullWidth?: boolean
  action?: ReactNode
  dismissible?: boolean
  children?: ReactNode
  'aria-label'?: string
}

export function Sheet({
  open = false,
  onOpenChange,
  title,
  closeButton,
  action,
  dismissible = true,
  children,
  ...rest
}: SheetProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && dismissible) onOpenChange?.(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, dismissible, onOpenChange])

  if (!open) return null

  return createPortal(
    <div
      className="ui-overlay is-bottom"
      onPointerDown={(event) => {
        if (!dismissible) return
        if (event.target === event.currentTarget) onOpenChange?.(false)
      }}
    >
      <div role="dialog" aria-modal="true" aria-label={rest['aria-label']} className="ui-sheet">
        <span className="ui-sheet-handle" aria-hidden="true" />
        {(title || closeButton || action) && (
          <header className="ui-sheet-head">
            {title ? <h2>{title}</h2> : <span />}
            <div className="ui-modal-head-actions">
              {action}
              {closeButton && (
                <button
                  type="button"
                  className="ui-icon-btn"
                  aria-label="关闭"
                  onClick={() => onOpenChange?.(false)}
                >
                  ×
                </button>
              )}
            </div>
          </header>
        )}
        <div className="ui-sheet-body">{children}</div>
      </div>
    </div>,
    document.body,
  )
}

/* ------------------------------------------------------------------ TabBar */

interface TabItem {
  value: string
  label: string
  icon?: ReactNode
  href: string
}

type TabLink = (props: AnchorHTMLAttributes<HTMLAnchorElement>) => ReactNode

interface TabBarProps {
  items: TabItem[]
  value?: string
  link?: TabLink
  'aria-label': string
}

export function TabBar({ items, value, link, ...rest }: TabBarProps) {
  const LinkComponent = link
  return (
    <nav className="ui-tabbar" aria-label={rest['aria-label']}>
      {items.map((item) => {
        const active = item.value === value
        const content = (
          <>
            {item.icon}
            <span className="ui-tabbar-label">{item.label}</span>
          </>
        )
        return LinkComponent ? (
          <LinkComponent
            key={item.value}
            href={item.href}
            className="ui-tabbar-item"
            data-active={active ? '' : undefined}
          >
            {content}
          </LinkComponent>
        ) : (
          <a
            key={item.value}
            href={item.href}
            className="ui-tabbar-item"
            data-active={active ? '' : undefined}
          >
            {content}
          </a>
        )
      })}
    </nav>
  )
}
