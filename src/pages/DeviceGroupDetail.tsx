import { useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router'
import { useDeviceGroup, useUpdateDeviceGroup } from '../hooks/useDeviceGroups.ts'
import { useDevices } from '../hooks/useDevices.ts'
import { useDeployment } from '../hooks/useDeployments.ts'
import { zoneClass, zoneLabel } from '../utils/zones.ts'
import { PageHeader } from '../components/PageHeader.tsx'
import { Badge } from '../components/Badge.tsx'
import { Button } from '../components/Button.tsx'
import { DataTable } from '../components/DataTable.tsx'
import { StatusDot } from '../components/StatusDot.tsx'
import { truncateId } from '../utils/format.ts'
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
          <tr style={{ fontSize: '0.7rem', color: 'var(--fg-2)', textAlign: 'left' }}>
            <th className="th">Key</th>
            <th className="th">Value</th>
            <th className="th" style={{ width: '2rem' }} />
          </tr>
        </thead>
        <tbody>
          {vars.map((v, i) => (
            <tr key={i} style={{ fontSize: '0.82rem' }}>
              <td className="td">
                <input
                  value={v.key}
                  onChange={(e) =>
                    setVars((prev) =>
                      prev.map((x, idx) => (idx === i ? { ...x, key: e.target.value } : x)),
                    )
                  }
                  className="form-input mono"
                  style={{ width: '100%' }}
                />
              </td>
              <td className="td">
                <input
                  value={v.value}
                  onChange={(e) =>
                    setVars((prev) =>
                      prev.map((x, idx) => (idx === i ? { ...x, value: e.target.value } : x)),
                    )
                  }
                  className="form-input mono"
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
                    color: 'var(--err)',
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
                className="form-input mono"
                style={{ width: '100%', color: 'var(--fg-2)' }}
              />
            </td>
            <td className="td">
              <input
                placeholder="value"
                value={newValue}
                onChange={(e) => setNewValue(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addRow()}
                className="form-input mono"
                style={{ width: '100%', color: 'var(--fg-2)' }}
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
          box-=""
          size-="small"
          onClick={save}
          disabled={saving}
        >
          {saving ? 'Saving…' : 'Save env vars'}
        </button>
        {saved && (
          <span style={{ fontSize: '0.75rem', color: 'var(--ok)' }}>
            Saved. Changes take effect after the next restart or deploy.
          </span>
        )}
      </div>
    </div>
  )
}


const DEVICE_COLUMNS = [
  { key: 'name', header: 'Name' },
  { key: 'id', header: 'ID', width: '9rem' },
  { key: 'status', header: 'Status', width: '8rem' },
  { key: 'mac', header: 'MAC', width: '11rem' },
  { key: 'actions', header: 'Actions', width: '5rem' },
]

export default function DeviceGroupDetail() {
  const { productId, groupId } = useParams<{ productId: string; groupId: string }>()
  const navigate = useNavigate()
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

  function renderDeviceCell(device: Device, key: string) {
    switch (key) {
      case 'name':
        return device.attributes.name || <span style={{ color: 'var(--fg-2)' }}>(unnamed)</span>
      case 'id':
        return <span className="mono">{truncateId(device.id)}</span>
      case 'status':
        return <StatusDot online={device.attributes.device_online} withLabel />
      case 'mac':
        return <span className="mono">{device.attributes.mac_address ?? '—'}</span>
      case 'actions':
        return (
          <Button size="small" onClick={() => navigate(`/logs?device=${device.id}`)}>
            Logs
          </Button>
        )
      default:
        return null
    }
  }

  return (
    <div className="page">
      <Link to={`/products/${productId}`} className="back-link">
        ← {group.attributes.name}
      </Link>

      <PageHeader
        title={group.attributes.name}
        eyebrow={<Badge tone={cls}>{label}</Badge>}
        meta={
          <>
            <span className="mono">{truncateId(group.id)}</span>
            {group.attributes.description && (
              <span style={{ marginLeft: '0.5rem' }}>{group.attributes.description}</span>
            )}
          </>
        }
        actions={
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <Link to={`/products/${productId}/groups/${groupId}/history`} style={{ textDecoration: 'none' }}>
              <Button size="small">History</Button>
            </Link>
            <Link to={`/products/${productId}/groups/${groupId}/editor`} style={{ textDecoration: 'none' }}>
              <Button size="small">Edit code</Button>
            </Link>
          </div>
        }
      />

      {/* Current deployment */}
      {sha && (
        <div
          style={{
            marginBottom: '1.5rem',
            fontSize: 'var(--t-sm)',
            display: 'flex',
            gap: '1rem',
            alignItems: 'center',
          }}
        >
          <span style={{ color: 'var(--fg-2)' }}>Current deployment</span>
          <span className="mono">{sha}</span>
          {currentDeployment?.attributes.description && (
            <span style={{ color: 'var(--fg-2)' }}>{currentDeployment.attributes.description}</span>
          )}
        </div>
      )}

      {/* Devices */}
      <h2
        style={{
          margin: '0 0 0.75rem',
          fontSize: 'var(--t-sm)',
          fontWeight: 600,
          color: 'var(--fg-2)',
        }}
      >
        Devices ({group.attributes.devices?.total ?? devices.length})
      </h2>

      {devicesLoading ? (
        <div className="state-loading">loading devices…</div>
      ) : (
        <div style={{ marginBottom: '2rem' }}>
          <DataTable
            columns={DEVICE_COLUMNS}
            rows={devices}
            renderCell={renderDeviceCell}
            getRowKey={(d) => d.id}
            empty="No devices in this group."
          />
        </div>
      )}

      {/* env_vars */}
      <div>
        <button
          onClick={() => setShowEnvVars((v) => !v)}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: 'var(--fg-2)',
            padding: 0,
            fontSize: 'var(--t-sm)',
            fontWeight: 600,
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
