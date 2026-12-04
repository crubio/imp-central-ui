import { useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router'
import { useDeviceGroup, useUpdateDeviceGroup } from '../hooks/useDeviceGroups.ts'
import { useDevices } from '../hooks/useDevices.ts'
import { useDeployment } from '../hooks/useDeployments.ts'
import { zoneClass, zoneLabel } from '../utils/zones.ts'
import type { Device } from '../api/types.ts'

function EnvVarsEditor({
  initial,
  onSave,
}: {
  initial: Record<string, string>
  onSave: (vars: Record<string, string>) => Promise<void>
}) {
  const [vars, setVars] = useState<{ key: string; value: string }[]>(
    Object.entries(initial).map(([key, value]) => ({ key, value })),
  )
  const [newKey, setNewKey] = useState('')
  const [newValue, setNewValue] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  function addRow() {
    if (!newKey.trim()) return
    setVars((prev) => [...prev, { key: newKey.trim(), value: newValue }])
    setNewKey('')
    setNewValue('')
  }

  function removeRow(i: number) {
    setVars((prev) => prev.filter((_, idx) => idx !== i))
  }

  async function save() {
    setSaving(true)
    const obj = Object.fromEntries(vars.map((v) => [v.key, v.value]))
    await onSave(obj)
    setSaving(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div>
      <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '0.75rem' }}>
        <thead>
          <tr style={{ fontSize: '0.7rem', opacity: 0.5, textAlign: 'left' }}>
            <th className="th">Key</th>
            <th className="th">Value</th>
            <th className="th" style={{ width: '2rem' }} />
          </tr>
        </thead>
        <tbody>
          {vars.map((v, i) => (
            <tr key={i} style={{ fontSize: '0.82rem' }}>
              <td className="td" style={{ fontFamily: 'monospace' }}>
                <input
                  value={v.key}
                  onChange={(e) =>
                    setVars((prev) =>
                      prev.map((x, idx) => (idx === i ? { ...x, key: e.target.value } : x)),
                    )
                  }
                  className="form-input"
                  style={{ width: '100%' }}
                />
              </td>
              <td className="td" style={{ fontFamily: 'monospace' }}>
                <input
                  value={v.value}
                  onChange={(e) =>
                    setVars((prev) =>
                      prev.map((x, idx) => (idx === i ? { ...x, value: e.target.value } : x)),
                    )
                  }
                  className="form-input"
                  style={{ width: '100%' }}
                />
              </td>
              <td className="td">
                <button
                  onClick={() => removeRow(i)}
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#ff7043',
                    opacity: 0.6,
                  }}
                >
                  ×
                </button>
              </td>
            </tr>
          ))}
          <tr>
            <td className="td">
              <input
                placeholder="KEY"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addRow()}
                className="form-input"
                style={{ width: '100%', fontFamily: 'monospace', opacity: 0.6 }}
              />
            </td>
            <td className="td">
              <input
                placeholder="value"
                value={newValue}
                onChange={(e) => setNewValue(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addRow()}
                className="form-input"
                style={{ width: '100%', fontFamily: 'monospace', opacity: 0.6 }}
              />
            </td>
            <td className="td">
              <button
                onClick={addRow}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: 'var(--zone-dev)',
                  opacity: 0.7,
                }}
              >
                +
              </button>
            </td>
          </tr>
        </tbody>
      </table>
      <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
        <button
          // @ts-expect-error webTUI
          box-=""
          size-="small"
          onClick={save}
          disabled={saving}
        >
          {saving ? 'Saving…' : 'Save env vars'}
        </button>
        {saved && (
          <span style={{ fontSize: '0.75rem', color: 'var(--zone-prod)', opacity: 0.8 }}>
            Saved. Changes take effect after the next restart or deploy.
          </span>
        )}
      </div>
    </div>
  )
}

function DeviceRow({ device }: { device: Device }) {
  const navigate = useNavigate()

  return (
    <tr style={{ fontSize: '0.85rem' }}>
      <td className="td">{device.attributes.name || <span style={{ opacity: 0.4 }}>(unnamed)</span>}</td>
      <td className="td" style={{ fontFamily: 'monospace', fontSize: '0.72rem', opacity: 0.6 }}>
        {device.id.slice(0, 8)}
      </td>
      <td className="td">
        <span
          className={`status-dot status-dot--${device.attributes.device_online ? 'online' : 'offline'}`}
        />
        {device.attributes.device_online ? 'Online' : 'Offline'}
      </td>
      <td className="td" style={{ fontFamily: 'monospace', fontSize: '0.72rem', opacity: 0.5 }}>
        {device.attributes.mac_address ?? '—'}
      </td>
      <td className="td">
        <button
          // @ts-expect-error webTUI
          box-=""
          size-="small"
          onClick={() => navigate(`/logs?device=${device.id}`)}
        >
          Logs
        </button>
      </td>
    </tr>
  )
}

export default function DeviceGroupDetail() {
  const { productId, groupId } = useParams<{ productId: string; groupId: string }>()
  const { data: groupData, isLoading, error } = useDeviceGroup(groupId!)
  const { data: devicesData, isLoading: devicesLoading } = useDevices(groupId!)
  const updateGroup = useUpdateDeviceGroup()
  const [showEnvVars, setShowEnvVars] = useState(false)

  const group = groupData?.data
  const currentDeploymentId = group?.relationships?.current_deployment?.data?.id
  const { data: currentDeploymentData } = useDeployment(currentDeploymentId ?? '')

  if (isLoading) return <div className="page state-loading">loading…</div>
  if (error) return <div className="page state-error">Error: {(error as Error).message}</div>
  if (!group) return null

  const devices = devicesData?.data ?? []
  const cls = zoneClass(group.attributes.type)
  const label = zoneLabel(group.attributes.type)
  const currentDeployment = currentDeploymentData?.data
  const sha = currentDeployment
    ? (currentDeployment.attributes.sha ?? currentDeployment.id).slice(0, 8)
    : null

  async function saveEnvVars(vars: Record<string, string>) {
    await updateGroup.mutateAsync({ id: groupId!, attrs: { env_vars: vars } })
  }

  return (
    <div className="page">
      <Link to={`/products/${productId}`} className="back-link">
        ← {group.attributes.name}
      </Link>

      <div className="page-header">
        <div>
          <div style={{ fontSize: '0.72rem', opacity: 0.5, marginBottom: '0.2rem' }}>
            <span className={`zone-badge zone-badge--${cls}`}>{label}</span>
          </div>
          <h1 style={{ margin: '0 0 0.2rem', fontSize: '1.3rem', fontWeight: 700 }}>
            {group.attributes.name}
          </h1>
          <div style={{ fontFamily: 'monospace', fontSize: '0.72rem', opacity: 0.4 }}>
            {group.id.slice(0, 8)}
          </div>
          {group.attributes.description && (
            <div style={{ marginTop: '0.4rem', fontSize: '0.85rem', opacity: 0.6, fontStyle: 'italic' }}>
              {group.attributes.description}
            </div>
          )}
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start' }}>
          <Link
            to={`/products/${productId}/groups/${groupId}/history`}
            style={{ textDecoration: 'none' }}
          >
            <button
              // @ts-expect-error webTUI
              box-=""
              size-="small"
            >
              History
            </button>
          </Link>
          <Link
            to={`/products/${productId}/groups/${groupId}/editor`}
            style={{ textDecoration: 'none' }}
          >
            <button
              // @ts-expect-error webTUI
              box-=""
              size-="small"
            >
              Edit code
            </button>
          </Link>
        </div>
      </div>

      {/* Current deployment */}
      {sha && (
        <div
          style={{
            marginBottom: '1.5rem',
            padding: '0.6rem 0.9rem',
            border: '1px solid var(--foreground2, #333)',
            fontSize: '0.8rem',
            display: 'flex',
            gap: '1rem',
            alignItems: 'center',
          }}
        >
          <span style={{ opacity: 0.5 }}>Current deployment</span>
          <code style={{ fontFamily: 'monospace', opacity: 0.9 }}>{sha}</code>
          {currentDeployment?.attributes.description && (
            <span style={{ opacity: 0.6 }}>{currentDeployment.attributes.description}</span>
          )}
        </div>
      )}

      {/* Devices */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '0.75rem',
        }}
      >
        <h2
          style={{
            margin: 0,
            fontSize: '0.8rem',
            fontWeight: 600,
            opacity: 0.5,
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
          }}
        >
          Devices ({group.attributes.devices?.total ?? devices.length})
        </h2>
      </div>

      {devicesLoading ? (
        <div className="state-loading">loading devices…</div>
      ) : devices.length === 0 ? (
        <div className="state-empty">No devices in this group.</div>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '2rem' }}>
          <thead>
            <tr
              style={{
                fontSize: '0.7rem',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                opacity: 0.5,
                textAlign: 'left',
              }}
            >
              <th className="th">Name</th>
              <th className="th">ID</th>
              <th className="th">Status</th>
              <th className="th">MAC</th>
              <th className="th">Actions</th>
            </tr>
          </thead>
          <tbody>
            {devices.map((device) => (
              <DeviceRow key={device.id} device={device} />
            ))}
          </tbody>
        </table>
      )}

      {/* env_vars */}
      <div>
        <button
          onClick={() => setShowEnvVars((v) => !v)}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: 'inherit',
            padding: 0,
            fontSize: '0.8rem',
            fontWeight: 600,
            opacity: 0.5,
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            marginBottom: '0.75rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
          }}
        >
          {showEnvVars ? '▾' : '▸'} Environment Variables
        </button>
        {showEnvVars && (
          <EnvVarsEditor
            initial={group.attributes.env_vars ?? {}}
            onSave={saveEnvVars}
          />
        )}
      </div>
    </div>
  )
}
