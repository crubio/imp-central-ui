import { useState, useEffect, useRef, useCallback } from 'react'
import { useSearchParams } from 'react-router'
import { logStreamsApi } from '../api/logStreams.ts'
import { devicesApi } from '../api/devices.ts'
import { useDevices } from '../hooks/useDevices.ts'
import { Button } from '../components/Button.tsx'
import { envZoneClass } from '../utils/zones.ts'

interface LogLine {
  deviceId: string
  message: string
  ts: number
  type: string // log source/type, e.g. 'agent.log', 'server.log', 'server.error', 'status'
  env: string // deployment environment the device is running, e.g. 'development'
}

/**
 * Cap retained lines so a long-running stream doesn't grow the array (and DOM)
 * without bound. Oldest lines drop off the top; for more, tail the logs via the API.
 */
const MAX_LINES = 1000

/**
 * impCentral log-stream lines arrive as a single space-delimited string, not JSON:
 *   <device_id> <ISO-8601 ts> <environment> <type> <message…>
 * e.g. "233a1c2665a841ee 2026-12-04T23:06:30.751Z development agent.log Saving data..."
 * Only the first four fields are split off; the message may contain spaces (and may be
 * empty, e.g. a bare status line). Lines that don't match fall back to raw display.
 */
const LOG_RE = /^(\S+)\s+(\S+)\s+(\S+)\s+(\S+)(?:\s+([\s\S]*))?$/

function parseLogLine(raw: string): LogLine {
  const m = raw.match(LOG_RE)
  if (m) {
    const ts = Date.parse(m[2])
    if (!Number.isNaN(ts)) {
      return { deviceId: m[1], ts, env: m[3], type: m[4], message: m[5] ?? '' }
    }
  }
  return { deviceId: 'unknown', ts: Date.now(), env: '', type: 'raw', message: raw }
}

/** Groups a log type into a style bucket: '.error' types read as errors. */
function logKind(type: string): 'error' | 'normal' {
  return type.endsWith('.error') ? 'error' : 'normal'
}

/**
 * Per-device log colors — mirrors the CSS vars --log-1 … --log-5 defined in
 * index.css. Keep in sync: these are the single source of truth at runtime;
 * the CSS vars are used by any purely-CSS callers.
 */
const DEVICE_COLORS = [
  'var(--log-1)', // blue   #4fc3f7
  'var(--log-2)', // green  #81c784
  'var(--log-3)', // amber  #ffb74d
  'var(--log-4)', // purple #ce93d8
  'var(--log-5)', // pink   #f48fb1
]

export default function Logs() {
  const [searchParams] = useSearchParams()
  const initialDeviceId = searchParams.get('device')

  const { data: devicesData } = useDevices()
  const devices = devicesData?.data ?? []

  const [streamId, setStreamId] = useState<string | null>(null)
  const [activeDeviceIds, setActiveDeviceIds] = useState<string[]>([])
  const [lines, setLines] = useState<LogLine[]>([])
  const [filter, setFilter] = useState('')
  const [autoScroll, setAutoScroll] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<'idle' | 'connecting' | 'open' | 'closed'>('idle')
  const [addDeviceId, setAddDeviceId] = useState('')
  const [restartingId, setRestartingId] = useState<string | null>(null)

  const evsRef = useRef<EventSource | null>(null)
  const logEndRef = useRef<HTMLDivElement>(null)
  const colorMapRef = useRef<Record<string, string>>({})

  function getColor(deviceId: string): string {
    if (!colorMapRef.current[deviceId]) {
      const idx = Object.keys(colorMapRef.current).length % DEVICE_COLORS.length
      colorMapRef.current[deviceId] = DEVICE_COLORS[idx]
    }
    return colorMapRef.current[deviceId]
  }

  const openStream = useCallback(async () => {
    setError(null)
    setStatus('connecting')
    try {
      const res = await logStreamsApi.create()
      const id = res.data.id
      setStreamId(id)

      const evs = logStreamsApi.openSSE(id)
      evsRef.current = evs

      evs.addEventListener('message', (e: MessageEvent) => {
        setLines((prev) => [...prev, parseLogLine(e.data)].slice(-MAX_LINES))
      })

      evs.addEventListener('state_change', (e: MessageEvent) => {
        try {
          const payload = JSON.parse(e.data)
          if (payload.state === 'closed') {
            setStatus('closed')
            evs.close()
          }
        } catch {
          // ignore
        }
      })

      evs.onerror = () => {
        setStatus('closed')
      }

      setStatus('open')

      // Add initial device if provided via URL
      if (initialDeviceId) {
        await logStreamsApi.addDevice(id, initialDeviceId)
        setActiveDeviceIds([initialDeviceId])
      }
    } catch (e) {
      setError((e as Error).message)
      setStatus('idle')
    }
  }, [initialDeviceId])

  // Auto-open stream on mount
  useEffect(() => {
    openStream()
    return () => {
      evsRef.current?.close()
    }
  }, [openStream])

  // Auto-scroll
  useEffect(() => {
    if (autoScroll) logEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [lines, autoScroll])

  async function addDevice(deviceId: string) {
    if (!streamId || !deviceId) return
    if (activeDeviceIds.includes(deviceId)) return
    if (activeDeviceIds.length >= 5) {
      // Drop oldest
      const oldest = activeDeviceIds[0]
      await logStreamsApi.removeDevice(streamId, oldest)
      setActiveDeviceIds((prev) => prev.slice(1))
    }
    await logStreamsApi.addDevice(streamId, deviceId)
    setActiveDeviceIds((prev) => [...prev, deviceId])
    setAddDeviceId('')
  }

  async function removeDevice(deviceId: string) {
    if (!streamId) return
    await logStreamsApi.removeDevice(streamId, deviceId)
    setActiveDeviceIds((prev) => prev.filter((id) => id !== deviceId))
  }

  async function restartDevice(deviceId: string) {
    setRestartingId(deviceId)
    try {
      await devicesApi.restart(deviceId)
    } finally {
      setRestartingId(null)
    }
  }

  const filtered = filter
    ? lines.filter((l) => l.message.toLowerCase().includes(filter.toLowerCase()))
    : lines

  function deviceName(id: string) {
    const d = devices.find((x) => x.id === id)
    return d?.attributes.name || id.slice(0, 8)
  }

  const pillClass = `log-connection-pill log-connection-pill--${status}`

  const statusLabel =
    status === 'open'
      ? 'Connected'
      : status === 'connecting'
      ? 'Connecting…'
      : status === 'closed'
      ? 'Disconnected'
      : 'Idle'

  return (
    <div className="page" style={{ display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
      <div className="page-header">
        <h1 className="page-header__title">Logs</h1>
        <div className="page-header__actions">
          <div aria-live="polite" aria-atomic="true">
            <span className={pillClass}>
              <span className="log-connection-pill__dot" aria-hidden="true" />
              {statusLabel}
            </span>
          </div>
          {status === 'closed' && (
            <Button size="small" onClick={openStream}>
              Reconnect
            </Button>
          )}
        </div>
      </div>

      {error && (
        <div className="log-error-banner">
          {error}
        </div>
      )}

      {/* Device chips */}
      <div
        style={{
          display: 'flex',
          gap: 'var(--sp-2)',
          flexWrap: 'wrap',
          alignItems: 'center',
          marginBottom: 'var(--sp-3)',
        }}
      >
        {activeDeviceIds.map((id) => (
          <span
            key={id}
            className="log-chip"
            style={{ borderColor: getColor(id), color: getColor(id) }}
          >
            {deviceName(id)}
            <button
              className="log-chip__btn"
              onClick={() => restartDevice(id)}
              disabled={restartingId === id}
              aria-label={`Restart ${deviceName(id)}`}
              title="Restart device"
            >
              {restartingId === id ? '…' : '↺'}
            </button>
            <button
              className="log-chip__btn"
              onClick={() => removeDevice(id)}
              aria-label={`Remove ${deviceName(id)} from stream`}
              title="Remove from stream"
            >
              ×
            </button>
          </span>
        ))}
        {activeDeviceIds.length < 5 && (
          <div style={{ display: 'flex', gap: 'var(--sp-1)' }}>
            <select
              className="form-input"
              value={addDeviceId}
              onChange={(e) => setAddDeviceId(e.target.value)}
              style={{ fontSize: 'var(--t-xs)', padding: '0.2rem 0.4rem' }}
            >
              <option value="">Add device…</option>
              {devices
                .filter((d) => !activeDeviceIds.includes(d.id))
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.attributes.name || d.id.slice(0, 8)}
                  </option>
                ))}
            </select>
            <Button
              size="small"
              onClick={() => addDevice(addDeviceId)}
              disabled={!addDeviceId}
            >
              Add
            </Button>
          </div>
        )}
      </div>

      {/* Filter */}
      <div className="log-toolbar">
        <input
          type="text"
          className="form-input"
          placeholder="Filter log output…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          style={{ flex: 1 }}
        />
        <label className="log-autoscroll-label">
          <input
            type="checkbox"
            checked={autoScroll}
            onChange={(e) => setAutoScroll(e.target.checked)}
          />
          Auto-scroll
        </label>
        <Button size="small" onClick={() => setLines([])}>
          Clear
        </Button>
      </div>

      {/* Log output */}
      <div className="log-output">
        {filtered.length === 0 && (
          <div className="log-output__empty">
            {activeDeviceIds.length === 0
              ? 'Add a device to start streaming logs.'
              : 'Waiting for log output…'}
          </div>
        )}
        {filtered.map((line, i) => {
          const zone = line.env ? envZoneClass(line.env) : null
          return (
            <div key={i} className={`log-line log-line--${logKind(line.type)}`}>
              <span className="log-line__ts">
                {new Date(line.ts).toLocaleTimeString()}
              </span>
              <span
                className="log-line__device"
                style={{ color: getColor(line.deviceId) }}
              >
                {deviceName(line.deviceId)}
              </span>
              {line.env && (
                <span
                  className={`log-line__env zone-badge${zone ? ` zone-badge--${zone}` : ''}`}
                >
                  {line.env}
                </span>
              )}
              <span className="log-line__source">{line.type}</span>
              <span className="log-line__msg">{line.message}</span>
            </div>
          )
        })}
        <div ref={logEndRef} />
      </div>
    </div>
  )
}
