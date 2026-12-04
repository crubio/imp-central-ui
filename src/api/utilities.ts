import { authedFetch } from './client.ts'

export interface SyntaxDiagnostic {
  line: number       // from meta.row (1-based)
  column: number     // from meta.column (1-based)
  message: string    // from meta.text
  severity: 'error' | 'warning'  // from meta.type
  target: 'device_code' | 'agent_code'
}

// Local interface for the 400 error body shape
interface SyntaxErrorMeta {
  row: number
  column: number
  text: string
  type: 'error' | 'warning'
  file?: string
}

interface SyntaxErrorBody {
  errors?: {
    code?: string
    detail?: string
    meta?: SyntaxErrorMeta[]
  }[]
}

export const utilitiesApi = {
  syntaxCheck: async (
    target: 'device_code' | 'agent_code',
    code: string,
  ): Promise<SyntaxDiagnostic[]> => {
    const res = await authedFetch('/utilities/syntax_check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/vnd.api+json' },
      body: JSON.stringify({ data: { type: target, attributes: { code } } }),
    })

    if (res.status === 204) return []

    if (res.status === 400) {
      const body: SyntaxErrorBody = await res.json().catch(() => ({}))
      const meta = body?.errors?.[0]?.meta
      if (!Array.isArray(meta) || meta.length === 0) return []
      return meta.map((item) => ({
        line: item.row,
        column: item.column,
        message: item.text,
        severity: item.type === 'warning' ? 'warning' : 'error',
        target,
      }))
    }

    // Any other non-ok status
    if (!res.ok) {
      const body: SyntaxErrorBody = await res.json().catch(() => ({}))
      throw new Error(body?.errors?.[0]?.detail ?? `HTTP ${res.status}`)
    }

    return []
  },
}
