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

function formatDate(iso: string) {
  return new Date(iso).toLocaleString()
}

function sha8(deployment: Deployment) {
  return (deployment.attributes.sha ?? deployment.id).slice(0, 8)
}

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

  if (isLoading) return <div className="page state-loading">loading…</div>
  if (error) return <div className="page state-error">Error: {(error as Error).message}</div>

  return (
    <div className="page">
      <Link to={`/products/${productId}/groups/${groupId}`} className="back-link">
        ← {group?.attributes.name ?? 'Group'}
      </Link>

      <div className="page-header">
        <div>
          <h1 style={{ margin: '0 0 0.25rem', fontSize: '1.3rem', fontWeight: 700 }}>
            Deployment History
          </h1>
          <div style={{ fontSize: '0.8rem', opacity: 0.5 }}>{group?.attributes.name}</div>
        </div>
        <Link
          to={`/products/${productId}/groups/${groupId}/editor`}
          style={{ textDecoration: 'none' }}
        >
          <button box-="" size-="small">
            Edit code
          </button>
        </Link>
      </div>

      {actionError && (
        <div
          style={{
            marginBottom: '1rem',
            padding: '0.5rem 0.75rem',
            background: 'rgba(255, 183, 77, 0.1)',
            border: '1px solid #ffb74d',
            color: '#ffb74d',
            fontSize: '0.8rem',
          }}
        >
          {actionError}
        </div>
      )}

      {deployments.length === 0 ? (
        <div className="state-empty">No deployments yet.</div>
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
              <th className="th">SHA</th>
              <th className="th">Date</th>
              <th className="th">Description</th>
              <th className="th">Tags</th>
              <th className="th">Status</th>
              <th className="th">Actions</th>
            </tr>
          </thead>
          <tbody>
            {deployments.map((d) => {
              const isCurrent = d.id === currentDeploymentId
              const isFloor = d.id === minSupportedId
              const canDelete = !d.attributes.flagged && !isCurrent

              return (
                <tr
                  key={d.id}
                  style={{
                    fontSize: '0.85rem',
                    background: isCurrent ? 'rgba(79,195,247,0.05)' : 'transparent',
                  }}
                >
                  <td className="td" style={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>
                    {sha8(d)}
                  </td>
                  <td className="td" style={{ opacity: 0.6, fontSize: '0.75rem', whiteSpace: 'nowrap' }}>
                    {formatDate(d.attributes.created_at)}
                  </td>
                  <td className="td" style={{ maxWidth: '240px', opacity: 0.8 }}>
                    {d.attributes.description || <span style={{ opacity: 0.3 }}>—</span>}
                  </td>
                  <td className="td">
                    {d.attributes.tags?.map((t) => (
                      <span key={t} className="tag">
                        {t}
                      </span>
                    ))}
                  </td>
                  <td className="td">
                    <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                      {isCurrent && <span className="badge badge--dev">current</span>}
                      {isFloor && <span className="badge badge--test">floor</span>}
                      {d.attributes.flagged && (
                        <span className="badge badge--prod">pinned</span>
                      )}
                    </div>
                  </td>
                  <td className="td">
                    <div style={{ display: 'flex', gap: '0.4rem' }}>
                      <button
                        // @ts-expect-error webTUI
                        box-=""
                        size-="small"
                        onClick={() => handlePin(d)}
                        title={d.attributes.flagged ? 'Unpin this deployment' : 'Pin to prevent deletion'}
                      >
                        {d.attributes.flagged ? 'Unpin' : 'Pin'}
                      </button>
                      {!isCurrent && (
                        <button
                          // @ts-expect-error webTUI
                          box-=""
                          size-="small"
                          onClick={() => handleRollback(d)}
                        >
                          Rollback
                        </button>
                      )}
                      {canDelete ? (
                        confirmDelete === d.id ? (
                          <>
                            <button
                              // @ts-expect-error webTUI
                              box-=""
                              size-="small"
                              style={{ color: '#ff7043' }}
                              onClick={() => handleDelete(d)}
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
                            style={{ opacity: 0.5 }}
                            onClick={() => setConfirmDelete(d.id)}
                          >
                            Delete
                          </button>
                        )
                      ) : (
                        <span
                          style={{ fontSize: '0.7rem', opacity: 0.3, alignSelf: 'center' }}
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
