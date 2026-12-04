import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

export default function LinkButton({
  to,
  children,
  icon,
  tone = 'plain',
  size = 'md',
  className = '',
}: {
  to: string
  children: ReactNode
  icon?: ReactNode
  tone?: 'plain' | 'filled' | 'ink'
  size?: 'sm' | 'md' | 'lg'
  className?: string
}) {
  return (
    <Link
      to={to}
      className={`lnkbtn is-${size}${tone === 'filled' ? ' is-filled' : tone === 'ink' ? ' is-ink' : ''} ${className}`}
    >
      {icon}
      <span>{children}</span>
    </Link>
  )
}
