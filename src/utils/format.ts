export function truncateId(id: string): string {
  return id.slice(0, 8)
}

export function sha8(d: { attributes: { sha?: string }; id: string }): string {
  return (d.attributes.sha ?? d.id).slice(0, 8)
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString()
}
