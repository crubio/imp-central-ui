export interface StatusDotProps {
  online: boolean
  withLabel?: boolean
}

export function StatusDot({ online, withLabel = false }: StatusDotProps) {
  return (
    <span className="status-dot-wrap">
      <span className={`status-dot status-dot--${online ? 'online' : 'offline'}`} aria-hidden="true" />
      {withLabel && (
        <span className="status-dot__label">{online ? 'Online' : 'Offline'}</span>
      )}
    </span>
  )
}
