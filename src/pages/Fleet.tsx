import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useDevices } from '../hooks/useDevices.ts'
import { useProducts } from '../hooks/useProducts.ts'
import { useDeviceGroups } from '../hooks/useDeviceGroups.ts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { devicesApi } from '../api/devices.ts'
import type { Device } from '../api/types.ts'
import { PageHeader } from '../components/PageHeader.tsx'
import { DataTable } from '../components/DataTable.tsx'
import type { ColumnDef } from '../components/DataTable.tsx'
import { StatusDot } from '../components/StatusDot.tsx'
import { CopyButton } from '../components/CopyButton.tsx'
import { Button } from '../components/Button.tsx'
import { truncateId } from '../utils/format.ts'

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
          <span style={{ color: 'var(--fg-2)' }}>{truncateId(device.id)}</span>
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
        className="form-input"
        style={{ width: '140px', padding: '0.1rem 0.3rem', fontSize: 'inherit' }}
      />
    </form>
  )
}

const COLUMNS: ColumnDef[] = [
  { key: 'name', header: 'Name', wrap: true },
  { key: 'id', header: 'Device ID', width: '11rem' },
  { key: 'agent', header: 'Agent' },
  { key: 'group', header: 'Group' },
  { key: 'project', header: 'Project' },
  { key: 'status', header: 'Status', width: '7rem' },
  { key: 'actions', header: 'Actions' },
]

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
      const dgId = d.relationships?.devicegroup?.id
      const group = groups.find((g) => g.id === dgId)
      if (!group) return false
      if (group.relationships?.product?.id !== filterProductId) return false
    }
    return true
  })

  if (isLoading) return <div className="page state-loading">loading…</div>

  function renderCell(device: Device, key: string) {
    const dgId = device.relationships?.devicegroup?.id
    const group = groups.find((g) => g.id === dgId)
    const productId = group?.relationships?.product?.id
    const product = products.find((p) => p.id === productId)

    if (key === 'name') {
      return <InlineName device={device} />
    }

    if (key === 'id') {
      return (
        <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <span className="mono" style={{ color: 'var(--fg-1)', fontSize: 'var(--t-xs)' }}>
            {truncateId(device.id)}
          </span>
          <CopyButton value={device.id} label="Copy ID" />
        </span>
      )
    }

    if (key === 'agent') {
      if (!device.attributes.agent_url) {
        return <span style={{ color: 'var(--fg-2)' }}>—</span>
      }
      return (
        <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <a
            href={device.attributes.agent_url}
            target="_blank"
            rel="noreferrer"
            aria-label="Open agent URL in new tab"
            style={{ color: 'var(--zone-dev)', fontSize: 'var(--t-xs)' }}
          >
            Agent ↗
          </a>
          <CopyButton value={device.attributes.agent_url} label="Copy agent URL" />
        </span>
      )
    }

    if (key === 'group') {
      if (!group) {
        return <span style={{ color: 'var(--fg-2)' }}>Unassigned</span>
      }
      if (!productId) {
        return <span style={{ color: 'var(--fg-1)' }}>{group.attributes.name}</span>
      }
      return (
        <button
          type="button"
          onClick={() => navigate(`/products/${productId}/groups/${group.id}`)}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: 'var(--zone-dev)',
            padding: 0,
            fontSize: 'inherit',
            textDecoration: 'underline',
          }}
        >
          {group.attributes.name}
        </button>
      )
    }

    if (key === 'project') {
      if (!product) {
        return <span style={{ color: 'var(--fg-2)' }}>—</span>
      }
      return (
        <button
          type="button"
          onClick={() => navigate(`/products/${productId}`)}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: 'var(--fg-1)',
            padding: 0,
            fontSize: 'inherit',
          }}
        >
          {product.attributes.name}
        </button>
      )
    }

    if (key === 'status') {
      return <StatusDot online={!!device.attributes.device_online} withLabel />
    }

    if (key === 'actions') {
      return (
        <div style={{ display: 'flex', gap: '0.35rem' }}>
          <Button size="small" onClick={() => restart.mutate(device.id)} title="Hard restart">
            Restart
          </Button>
          <Link
            to={`/logs?device=${device.id}`}
            style={{ color: 'var(--zone-dev)', fontSize: 'var(--t-xs)', alignSelf: 'center' }}
          >
            Logs
          </Link>
          {confirmDelete === device.id ? (
            <>
              <Button
                size="small"
                variant="danger"
                onClick={() => deleteDevice.mutate(device.id)}
              >
                Confirm
              </Button>
              <Button size="small" onClick={() => setConfirmDelete(null)}>
                Cancel
              </Button>
            </>
          ) : (
            <Button
              size="small"
              style={{ color: 'var(--fg-2)' }}
              onClick={() => setConfirmDelete(device.id)}
            >
              Delete
            </Button>
          )}
        </div>
      )
    }

    return null
  }

  return (
    <div className="page">
      <PageHeader
        title="Devices"
        meta={
          <span style={{ color: 'var(--fg-2)', fontSize: 'var(--t-xs)' }}>
            {devices.length} device{devices.length !== 1 ? 's' : ''}
          </span>
        }
        actions={
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <select
              className="form-input"
              value={filterProductId}
              onChange={(e) => setFilterProductId(e.target.value)}
            >
              <option value="">All projects</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.attributes.name}
                </option>
              ))}
            </select>
            <select
              className="form-input"
              value={filterOnline}
              onChange={(e) => setFilterOnline(e.target.value as typeof filterOnline)}
            >
              <option value="all">All status</option>
              <option value="online">Online</option>
              <option value="offline">Offline</option>
            </select>
          </div>
        }
      />

      <DataTable
        columns={COLUMNS}
        rows={devices}
        renderCell={renderCell}
        getRowKey={(d) => d.id}
        empty="No devices match the current filter."
      />
    </div>
  )
}
