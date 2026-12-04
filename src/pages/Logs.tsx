import { useState, useEffect, useRef, useCallback } from 'react'
import { useSearchParams } from 'react-router'
import { logStreamsApi } from '../api/logStreams.ts'
import { devicesApi } from '../api/devices.ts'
import { useDevices } from '../hooks/useDevices.ts'

interface LogLine {
  deviceId: string
  message: string
  ts: number
  type: string
}

const DEVICE_COLORS = [
  '#4fc3f7', // blue
  '#81c784', // green
  '#ffb74d', // amber
  '#ce93d8', // purple
  '#f48fb1', // pink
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
        try {
          const payload = JSON.parse(e.data)
          setLines((prev) => [
            ...prev,
            {
              deviceId: payload.device_id ?? 'unknown',
              message: payload.message ?? e.data,
              ts: payload.ts ?? Date.now(),
              type: payload.type ?? 'message',
            },
          ])
        } catch {
          setLines((prev) => [
            ...prev,
            { deviceId: 'unknown', message: e.data, ts: Date.now(), type: 'raw' },
          ])
        }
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

  return (
    <div className="page" style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 48px)' }}>
      <div className="page-header">
        <h1 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>Live Logs</h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span
            style={{
              fontSize: '0.7rem',
              opacity: 0.6,
              display: 'flex',
              alignItems: 'center',
              gap: '0.3rem',
            }}
          >
            <span
              style={{
                width: '0.4rem',
                height: '0.4rem',
                borderRadius: '50%',
                display: 'inline-block',
                background:
                  status === 'open'
                    ? 'var(--zone-prod)'
                    : status === 'connecting'
                    ? '#ffb74d'
                    : '#666',
              }}
            />
            {status === 'open' ? 'Connected' : status === 'connecting' ? 'Connecting…' : status === 'closed' ? 'Disconnected' : 'Idle'}
          </span>
          {status === 'closed' && (
            <button box-="" size-="small" onClick={openStream}>
              Reconnect
            </button>
          )}
        </div>
      </div>

      {error && (
        <div
          style={{
            marginBottom: '0.75rem',
            padding: '0.5rem 0.75rem',
            background: 'rgba(255,183,77,0.1)',
            border: '1px solid #ffb74d',
            color: '#ffb74d',
            fontSize: '0.8rem',
          }}
        >
          {error}
        </div>
      )}

      {/* Device chips */}
      <div
        style={{
          display: 'flex',
          gap: '0.5rem',
          flexWrap: 'wrap',
          alignItems: 'center',
          marginBottom: '0.75rem',
        }}
      >
        {activeDeviceIds.map((id) => (
          <span
            key={id}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.3rem',
              padding: '0.2rem 0.5rem',
              border: `1px solid ${getColor(id)}`,
              color: getColor(id),
              fontSize: '0.75rem',
            }}
          >
            {deviceName(id)}
            <button
              onClick={() => restartDevice(id)}
              disabled={restartingId === id}
              title="Restart device"
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: 'inherit',
                padding: '0 0.1rem',
                lineHeight: 1,
                opacity: restartingId === id ? 0.4 : 0.6,
                fontSize: '0.7rem',
              }}
            >
              {restartingId === id ? '…' : '↺'}
            </button>
            <button
              onClick={() => removeDevice(id)}
              title="Remove from stream"
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: 'inherit',
                padding: 0,
                lineHeight: 1,
                opacity: 0.7,
              }}
            >
              ×
            </button>
          </span>
        ))}
        {activeDeviceIds.length < 5 && (
          <div style={{ display: 'flex', gap: '0.35rem' }}>
            <select
              value={addDeviceId}
              onChange={(e) => setAddDeviceId(e.target.value)}
              style={{
                background: 'var(--background1, #1a1a1a)',
                border: '1px solid var(--foreground2, #444)',
                color: 'inherit',
                padding: '0.2rem 0.4rem',
                fontSize: '0.75rem',
              }}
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
            <button
              // @ts-expect-error webTUI
              box-=""
              size-="small"
              onClick={() => addDevice(addDeviceId)}
              disabled={!addDeviceId}
            >
              Add
            </button>
          </div>
        )}
      </div>

      {/* Filter */}
      <div style={{ marginBottom: '0.5rem', display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
        <input
          type="text"
          placeholder="Filter log output…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          style={{
            flex: 1,
            background: 'var(--background1, #1a1a1a)',
            border: '1px solid var(--foreground2, #444)',
            color: 'inherit',
            padding: '0.3rem 0.6rem',
            fontSize: '0.8rem',
          }}
        />
        <label
          style={{ fontSize: '0.75rem', opacity: 0.6, display: 'flex', gap: '0.3rem', cursor: 'pointer' }}
        >
          <input
            type="checkbox"
            checked={autoScroll}
            onChange={(e) => setAutoScroll(e.target.checked)}
          />
          Auto-scroll
        </label>
        <button
          // @ts-expect-error webTUI
          box-=""
          size-="small"
          onClick={() => setLines([])}
          style={{ opacity: 0.5 }}
        >
          Clear
        </button>
      </div>

      {/* Log output */}
      <div
        style={{
          flex: 1,
          overflow: 'auto',
          fontFamily: 'monospace',
          fontSize: '0.78rem',
          background: 'var(--background1, #0d0d0d)',
          border: '1px solid var(--foreground2, #444)',
          padding: '0.5rem',
          lineHeight: 1.6,
        }}
        onMouseEnter={() => setAutoScroll(false)}
        onMouseLeave={() => setAutoScroll(true)}
      >
        {filtered.length === 0 && (
          <div style={{ opacity: 0.3, padding: '1rem', textAlign: 'center' }}>
            {activeDeviceIds.length === 0
              ? 'Add a device to start streaming logs.'
              : 'Waiting for log output…'}
          </div>
        )}
        {filtered.map((line, i) => (
          <div key={i} style={{ display: 'flex', gap: '0.75rem' }}>
            <span style={{ opacity: 0.3, flexShrink: 0, minWidth: '5rem' }}>
              {new Date(line.ts).toLocaleTimeString()}
            </span>
            <span
              style={{
                color: getColor(line.deviceId),
                flexShrink: 0,
                minWidth: '6rem',
                opacity: 0.8,
              }}
            >
              {deviceName(line.deviceId)}
            </span>
            <span style={{ wordBreak: 'break-all' }}>{line.message}</span>
          </div>
        ))}
        <div ref={logEndRef} />
      </div>
    </div>
  )
}
