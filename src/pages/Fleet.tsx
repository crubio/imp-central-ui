import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useDevices } from '../hooks/useDevices.ts'
import { useProducts } from '../hooks/useProducts.ts'
import { useDeviceGroups } from '../hooks/useDeviceGroups.ts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { devicesApi } from '../api/devices.ts'
import type { Device } from '../api/types.ts'

function truncateId(id: string) {
  return id.slice(0, 8)
}

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false)
  function copy() {
    navigator.clipboard.writeText(value)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    <button
      onClick={copy}
      title="Copy"
      style={{
        background: 'none',
        border: 'none',
        cursor: 'pointer',
        color: 'inherit',
        opacity: 0.5,
        fontSize: '0.7rem',
        padding: '0 0.2rem',
      }}
    >
      {copied ? '✓' : '⎘'}
    </button>
  )
}

function InlineName({ device }: { device: Device }) {
  const qc = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(device.attributes.name || '')
  const rename = useMutation({
    mutationFn: (name: string) => devicesApi.update(device.id, { name }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['devices'] }),
  })

  if (!editing) {
    return (
      <span
        style={{ cursor: 'text', borderBottom: '1px dashed transparent' }}
        onDoubleClick={() => setEditing(true)}
        title="Double-click to rename"
      >
        {device.attributes.name || (
          <span style={{ opacity: 0.4 }}>{truncateId(device.id)}</span>
        )}
      </span>
    )
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        rename.mutate(value)
        setEditing(false)
      }}
      style={{ display: 'inline' }}
    >
      <input
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={() => {
          rename.mutate(value)
          setEditing(false)
        }}
        style={{
          background: 'var(--background1, #1a1a1a)',
          border: '1px solid var(--foreground2, #444)',
          color: 'inherit',
          padding: '0.1rem 0.3rem',
          fontSize: 'inherit',
          width: '140px',
        }}
      />
    </form>
  )
}

export default function Fleet() {
  const navigate = useNavigate()
  const qc = useQueryClient()

  const { data: devicesData, isLoading } = useDevices()
  const { data: productsData } = useProducts()
  const { data: groupsData } = useDeviceGroups()

  const [filterOnline, setFilterOnline] = useState<'all' | 'online' | 'offline'>('all')
  const [filterProductId, setFilterProductId] = useState('')

  const restart = useMutation({
    mutationFn: (id: string) => devicesApi.restart(id),
  })
  const deleteDevice = useMutation({
    mutationFn: (id: string) => devicesApi.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['devices'] }),
  })

  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  const products = productsData?.data ?? []
  const groups = groupsData?.data ?? []
  const allDevices = devicesData?.data ?? []

  const devices = allDevices.filter((d) => {
    if (filterOnline === 'online' && !d.attributes.device_online) return false
    if (filterOnline === 'offline' && d.attributes.device_online) return false
    if (filterProductId) {
      const dgId = d.relationships?.devicegroup?.data?.id
      const group = groups.find((g) => g.id === dgId)
      if (!group) return false
      if (group.relationships?.product?.data?.id !== filterProductId) return false
    }
    return true
  })

  if (isLoading) return <div className="page state-loading">loading…</div>

  return (
    <div className="page">
      <div className="page-header">
        <h1 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>Devices</h1>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <select
            value={filterProductId}
            onChange={(e) => setFilterProductId(e.target.value)}
            style={{
              background: 'var(--background1, #1a1a1a)',
              border: '1px solid var(--foreground2, #444)',
              color: 'inherit',
              padding: '0.3rem 0.5rem',
              fontSize: '0.8rem',
            }}
          >
            <option value="">All projects</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.attributes.name}
              </option>
            ))}
          </select>
          <select
            value={filterOnline}
            onChange={(e) => setFilterOnline(e.target.value as typeof filterOnline)}
            style={{
              background: 'var(--background1, #1a1a1a)',
              border: '1px solid var(--foreground2, #444)',
              color: 'inherit',
              padding: '0.3rem 0.5rem',
              fontSize: '0.8rem',
            }}
          >
            <option value="all">All status</option>
            <option value="online">Online</option>
            <option value="offline">Offline</option>
          </select>
          <span style={{ fontSize: '0.75rem', opacity: 0.5 }}>
            {devices.length} device{devices.length !== 1 ? 's' : ''}
          </span>
        </div>
      </div>

      {devices.length === 0 ? (
        <div className="state-empty">No devices match the current filter.</div>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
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
              <th className="th">Device ID</th>
              <th className="th">Agent</th>
              <th className="th">Group</th>
              <th className="th">Project</th>
              <th className="th">Status</th>
              <th className="th">Actions</th>
            </tr>
          </thead>
          <tbody>
            {devices.map((device) => {
              const dgId = device.relationships?.devicegroup?.data?.id
              const group = groups.find((g) => g.id === dgId)
              const productId = group?.relationships?.product?.data?.id
              const product = products.find((p) => p.id === productId)

              return (
                <tr key={device.id} style={{ fontSize: '0.85rem' }}>
                  <td className="td">
                    <InlineName device={device} />
                  </td>
                  <td className="td" style={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>
                    <span style={{ opacity: 0.6 }}>{truncateId(device.id)}</span>
                    <CopyButton value={device.id} />
                  </td>
                  <td className="td">
                    {device.attributes.agent_url ? (
                      <span style={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>
                        <a
                          href={device.attributes.agent_url}
                          target="_blank"
                          rel="noreferrer"
                          style={{ color: 'var(--zone-dev)', opacity: 0.8 }}
                        >
                          agent ↗
                        </a>
                        <CopyButton value={device.attributes.agent_url} />
                      </span>
                    ) : (
                      <span style={{ opacity: 0.3 }}>—</span>
                    )}
                  </td>
                  <td className="td">
                    {group ? (
                      <button
                        onClick={() =>
                          navigate(`/products/${productId}/groups/${group.id}`)
                        }
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          color: 'var(--zone-dev)',
                          padding: 0,
                          fontSize: 'inherit',
                          textDecoration: 'underline',
                          opacity: 0.8,
                        }}
                      >
                        {group.attributes.name}
                      </button>
                    ) : (
                      <span style={{ opacity: 0.3 }}>Unassigned</span>
                    )}
                  </td>
                  <td className="td">
                    {product ? (
                      <button
                        onClick={() => navigate(`/products/${productId}`)}
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          color: 'inherit',
                          padding: 0,
                          fontSize: 'inherit',
                          opacity: 0.7,
                        }}
                      >
                        {product.attributes.name}
                      </button>
                    ) : (
                      <span style={{ opacity: 0.3 }}>—</span>
                    )}
                  </td>
                  <td className="td">
                    <span
                      className={`status-dot status-dot--${device.attributes.device_online ? 'online' : 'offline'}`}
                    />
                    {device.attributes.device_online ? 'Online' : 'Offline'}
                  </td>
                  <td className="td">
                    <div style={{ display: 'flex', gap: '0.35rem' }}>
                      <button
                        // @ts-expect-error webTUI
                        box-=""
                        size-="small"
                        onClick={() => restart.mutate(device.id)}
                        title="Hard restart"
                      >
                        Restart
                      </button>
                      <button
                        // @ts-expect-error webTUI
                        box-=""
                        size-="small"
                        onClick={() =>
                          navigate(`/logs?device=${device.id}`)
                        }
                      >
                        Logs
                      </button>
                      {confirmDelete === device.id ? (
                        <>
                          <button
                            // @ts-expect-error webTUI
                            box-=""
                            size-="small"
                            style={{ color: '#ff7043' }}
                            onClick={() => deleteDevice.mutate(device.id)}
                          >
                            Confirm
                          </button>
                          <button
                            // @ts-expect-error webTUI
                            box-=""
                            size-="small"
                            onClick={() => setConfirmDelete(null)}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          // @ts-expect-error webTUI
                          box-=""
                          size-="small"
                          style={{ opacity: 0.4 }}
                          onClick={() => setConfirmDelete(device.id)}
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </div>
  )
}
