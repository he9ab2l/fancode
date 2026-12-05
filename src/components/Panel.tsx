import type { HTMLAttributes, ReactNode } from 'react'

/** A pane of the app's one surface: a solid plane with a hairline edge. */
export default function Panel({
  className = '',
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement> & { children?: ReactNode }) {
  return (
    <div className={`panel ${className}`.trim()} {...rest}>
      {children}
    </div>
  )
}
