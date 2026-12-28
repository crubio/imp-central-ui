import type { ReactNode } from 'react'

export interface PageHeaderProps {
  title: string
  eyebrow?: ReactNode
  meta?: ReactNode
  actions?: ReactNode
}

export function PageHeader({ title, eyebrow, meta, actions }: PageHeaderProps) {
  return (
    <div className="page-header">
      <div className="page-header__left">
        {eyebrow && <div className="page-header__eyebrow">{eyebrow}</div>}
        <h1 className="page-header__title">{title}</h1>
        {meta && <div className="page-header__meta">{meta}</div>}
      </div>
      {actions && <div className="page-header__actions">{actions}</div>}
    </div>
  )
}
