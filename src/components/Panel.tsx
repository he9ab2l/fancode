import type { HTMLAttributes, ReactNode } from 'react'
import { Glass } from 'glisse'

/**
 * A pane of the app's one surface: Liquid Glass, regular so what's on it reads
 * over the page's wash. Shape, rim and bend come from Glisse; the caller owns
 * only layout.
 */
export default function Panel({
  className = '',
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement> & { children?: ReactNode }) {
  return (
    <Glass variant="regular" className={`panel ${className}`.trim()} {...rest}>
      {children}
    </Glass>
  )
}
