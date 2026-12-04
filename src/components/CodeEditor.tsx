import { useEffect, useRef } from 'react'
import { EditorView, basicSetup } from 'codemirror'
import { javascript } from '@codemirror/lang-javascript'
import { oneDark } from '@codemirror/theme-one-dark'
import { EditorState } from '@codemirror/state'
import { lintGutter, setDiagnostics, type Diagnostic } from '@codemirror/lint'

export interface EditorDiagnostic {
  line: number
  column: number
  message: string
  severity: 'error' | 'warning'
}

interface Props {
  value: string
  onChange: (value: string) => void
  label: string
  diagnostics?: EditorDiagnostic[]
}

export default function CodeEditor({ value, onChange, label, diagnostics }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<EditorView | null>(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  useEffect(() => {
    if (!containerRef.current) return

    const view = new EditorView({
      state: EditorState.create({
        doc: value,
        extensions: [
          basicSetup,
          javascript(),
          oneDark,
          lintGutter(),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              onChangeRef.current(update.state.doc.toString())
              update.view.dispatch(setDiagnostics(update.state, []))
            }
          }),
          EditorView.theme({
            '&': { height: '100%', fontSize: '13px' },
            '.cm-scroller': { overflow: 'auto' },
          }),
        ],
      }),
      parent: containerRef.current,
    })

    viewRef.current = view

    return () => {
      view.destroy()
      viewRef.current = null
    }
    // Only create editor once — value changes from parent are handled below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Apply diagnostics from parent whenever the prop changes
  useEffect(() => {
    const view = viewRef.current
    if (!view) return

    const converted: Diagnostic[] = (diagnostics ?? []).map((d) => {
      const lineNo = Math.min(Math.max(d.line, 1), view.state.doc.lines)
      const lineInfo = view.state.doc.line(lineNo)
      const from = Math.min(lineInfo.from + Math.max(d.column - 1, 0), lineInfo.to)
      const to = Math.min(from + 1, lineInfo.to)
      return { from, to, severity: d.severity, message: d.message }
    })

    view.dispatch(setDiagnostics(view.state, converted))
  }, [diagnostics])

  // Sync value from parent only if it differs (e.g. after a load)
  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    const current = view.state.doc.toString()
    if (current !== value) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
      })
    }
  }, [value])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div
        style={{
          padding: '0.3rem 0.75rem',
          fontSize: '0.7rem',
          fontWeight: 600,
          color: 'var(--fg-2)',
          borderBottom: '1px solid var(--line)',
          flexShrink: 0,
        }}
      >
        {label}
      </div>
      <div ref={containerRef} style={{ flex: 1, overflow: 'hidden' }} />
    </div>
  )
}
