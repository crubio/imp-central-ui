import type { ReactNode } from 'react'

export type BadgeTone = 'dev' | 'test' | 'prod' | 'dut' | 'ok' | 'warn' | 'current' | 'floor' | 'pinned'

export interface BadgeProps {
  tone: BadgeTone
  children: ReactNode
}

export function Badge({ tone, children }: BadgeProps) {
  return (
    <span className={`badge badge--${tone}`}>
      {children}
    </span>
  )
}
