import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

type Props = {
  to?: string
  href?: string
  icon?: ReactNode
  tone?: 'filled' | 'glass'
  size?: 'sm' | 'md'
  children?: ReactNode
  onClick?: () => void
  ariaLabel?: string
  className?: string
  disabled?: boolean
}

/**
 * A link that is shaped like a Glisse button: navigation stays a real <a>,
 * so it opens in a new tab and is announced as a link.
 */
export default function LinkButton({
  to,
  href,
  icon,
  tone = 'glass',
  size = 'sm',
  children,
  onClick,
  ariaLabel,
  className = '',
  disabled,
}: Props) {
  const cls = `lnkbtn is-${tone} is-${size}${children ? '' : ' is-icon'}${disabled ? ' is-off' : ''} ${className}`.trim()
  const body = (
    <>
      {icon}
      {children && <span>{children}</span>}
    </>
  )

  if (!to && !href) {
    return (
      <button type="button" className={cls} onClick={onClick} aria-label={ariaLabel} disabled={disabled}>
        {body}
      </button>
    )
  }

  if (href) {
    return (
      <a className={cls} href={href} aria-label={ariaLabel} onClick={onClick}>
        {body}
      </a>
    )
  }

  return (
    <Link className={cls} to={to!} aria-label={ariaLabel} onClick={onClick}>
      {body}
    </Link>
  )
}
