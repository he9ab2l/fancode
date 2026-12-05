import type { ReactNode } from 'react'

interface PageHeaderProps {
  title: string
  description?: string
  eyebrow?: string
  actions?: ReactNode
  tabs?: ReactNode
}

export default function PageHeader({ title, description, eyebrow, actions, tabs }: PageHeaderProps) {
  return (
    <header className="page-head">
      <div className="page-titlebar">
        <div className="page-title-copy">
          {eyebrow && <p className="page-eyebrow">{eyebrow}</p>}
          <h1>{title}</h1>
          {description && <p className="page-desc">{description}</p>}
        </div>
        {actions && <div className="page-actions">{actions}</div>}
      </div>
      {tabs && <div className="page-tabs">{tabs}</div>}
    </header>
  )
}
