import { useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router'
import { useDeviceGroup } from '../hooks/useDeviceGroups.ts'
import {
  useDeployments,
  useUpdateDeployment,
  useDeleteDeployment,
  useCreateDeployment,
} from '../hooks/useDeployments.ts'
import type { Deployment } from '../api/types.ts'
import { PageHeader } from '../components/PageHeader.tsx'
import { DataTable } from '../components/DataTable.tsx'
import { Badge } from '../components/Badge.tsx'
import { Button } from '../components/Button.tsx'
import { sha8, formatDateTime } from '../utils/format.ts'

const COLUMNS = [
  { key: 'sha', header: 'SHA', width: '7rem' },
  { key: 'date', header: 'Date', width: '12rem' },
  { key: 'description', header: 'Description' },
  { key: 'tags', header: 'Tags', width: '10rem' },
  { key: 'status', header: 'Status', width: '10rem' },
  { key: 'actions', header: 'Actions', width: '14rem' },
]

export default function DeploymentHistory() {
  const { productId, groupId } = useParams<{ productId: string; groupId: string }>()
  const navigate = useNavigate()

  const { data: groupData } = useDeviceGroup(groupId!)
  const { data: deploymentsData, isLoading, error } = useDeployments(groupId!)
  const updateDeployment = useUpdateDeployment()
  const deleteDeployment = useDeleteDeployment(groupId!)
  const createDeployment = useCreateDeployment(groupId!)

  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const group = groupData?.data
  const deployments = deploymentsData?.data ?? []
  const currentDeploymentId = group?.relationships?.current_deployment?.data?.id
  const minSupportedId = group?.relationships?.min_supported_deployment?.data?.id

  async function handlePin(d: Deployment) {
    setActionError(null)
    try {
      await updateDeployment.mutateAsync({ id: d.id, attrs: { flagged: !d.attributes.flagged } })
    } catch (e) {
      setActionError((e as Error).message)
    }
  }

  async function handleDelete(d: Deployment) {
    setActionError(null)
    try {
      if (d.attributes.flagged) {
        await updateDeployment.mutateAsync({ id: d.id, attrs: { flagged: false } })
      }
      await deleteDeployment.mutateAsync(d.id)
      setConfirmDelete(null)
    } catch (e) {
      setActionError((e as Error).message)
    }
  }

  async function handleRollback(d: Deployment) {
    setActionError(null)
    try {
      await createDeployment.mutateAsync({
        device_code: d.attributes.device_code ?? '',
        agent_code: d.attributes.agent_code ?? '',
        description: `Rollback to ${sha8(d)}`,
      })
      navigate(`/products/${productId}/groups/${groupId}/editor`)
    } catch (e) {
      setActionError((e as Error).message)
    }
  }

  function renderCell(d: Deployment, key: string) {
    const isCurrent = d.id === currentDeploymentId
    const isFloor = d.id === minSupportedId
    const canDelete = !d.attributes.flagged && !isCurrent

    if (key === 'sha') {
      return <span className="mono">{sha8(d)}</span>
    }
    if (key === 'date') {
      return (
        <span style={{ color: 'var(--fg-2)', fontSize: 'var(--t-xs)', whiteSpace: 'nowrap' }}>
          {formatDateTime(d.attributes.created_at)}
        </span>
      )
    }
    if (key === 'description') {
      return d.attributes.description ? (
        d.attributes.description
      ) : (
        <span style={{ color: 'var(--fg-2)' }}>—</span>
      )
    }
    if (key === 'tags') {
      return (
        <>
          {d.attributes.tags?.map((t) => (
            <span key={t} className="tag">
              {t}
            </span>
          ))}
        </>
      )
    }
    if (key === 'status') {
      return (
        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
          {isCurrent && <Badge tone="current">current</Badge>}
          {isFloor && <Badge tone="floor">floor</Badge>}
          {d.attributes.flagged && <Badge tone="pinned">pinned</Badge>}
        </div>
      )
    }
    if (key === 'actions') {
      return (
        <div style={{ display: 'flex', gap: '0.4rem' }}>
          <Button
            size="small"
            onClick={() => handlePin(d)}
            title={d.attributes.flagged ? 'Unpin this deployment' : 'Pin to prevent deletion'}
          >
            {d.attributes.flagged ? 'Unpin' : 'Pin'}
          </Button>
          {!isCurrent && (
            <Button size="small" onClick={() => handleRollback(d)}>
              Rollback
            </Button>
          )}
          {canDelete ? (
            confirmDelete === d.id ? (
              <>
                <Button size="small" variant="danger" onClick={() => handleDelete(d)}>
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
                onClick={() => setConfirmDelete(d.id)}
              >
                Delete
              </Button>
            )
          ) : (
            <span
              style={{ fontSize: 'var(--t-xs)', color: 'var(--fg-2)', alignSelf: 'center' }}
              title={
                isCurrent
                  ? 'Cannot delete the current deployment'
                  : 'Unpin before deleting'
              }
            >
              {isCurrent ? 'Current' : 'Pinned'}
            </span>
          )}
        </div>
      )
    }
    return null
  }

  if (isLoading) return <div className="page state-loading">loading…</div>
  if (error) return <div className="page state-error">Error: {(error as Error).message}</div>

  return (
    <div className="page">
      <Link to={`/products/${productId}/groups/${groupId}`} className="back-link">
        ← {group?.attributes.name ?? 'Group'}
      </Link>

      <PageHeader
        title="Deployment History"
        meta={group?.attributes.name}
        actions={
          <Link
            to={`/products/${productId}/groups/${groupId}/editor`}
            style={{ textDecoration: 'none' }}
          >
            <Button size="small">Edit code</Button>
          </Link>
        }
      />

      {actionError && (
        <div
          style={{
            marginBottom: '1rem',
            padding: '0.5rem 0.75rem',
            background: 'color-mix(in srgb, var(--warn) 7%, transparent)',
            border: '1px solid color-mix(in srgb, var(--warn) 30%, transparent)',
            color: 'var(--warn)',
            fontSize: 'var(--t-xs)',
          }}
        >
          {actionError}
        </div>
      )}

      <DataTable
        columns={COLUMNS}
        rows={deployments}
        renderCell={renderCell}
        getRowKey={(d) => d.id}
        getRowClassName={(d) => (d.id === currentDeploymentId ? 'row--current' : undefined)}
        empty="No deployments yet."
      />
    </div>
  )
}
