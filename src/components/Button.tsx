import type { ButtonHTMLAttributes, ReactNode } from 'react'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'primary' | 'danger'
  size?: 'small' | 'normal'
  children: ReactNode
}

export function Button({ variant = 'default', size = 'normal', className, children, ...rest }: ButtonProps) {
  const cls = [
    'btn',
    variant !== 'default' ? `btn--${variant}` : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <button
      {...rest}
      box-=""
      size-={size === 'small' ? 'small' : undefined}
      className={cls}
    >
      {children}
    </button>
  )
}
