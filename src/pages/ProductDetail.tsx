import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router'
import { useProduct } from '../hooks/useProducts.ts'
import { useDeviceGroups, useCreateDeviceGroup } from '../hooks/useDeviceGroups.ts'
import { zoneClass, zoneLabel } from '../utils/zones.ts'
import type { DeviceGroupType } from '../api/types.ts'

const GROUP_TYPE_OPTIONS: { value: DeviceGroupType; label: string }[] = [
  { value: 'development_devicegroup', label: 'Development' },
  { value: 'pre_production_devicegroup', label: 'Pre-production' },
  { value: 'production_devicegroup', label: 'Production' },
  { value: 'pre_factoryfixture_devicegroup', label: 'Factory prep' },
  { value: 'factoryfixture_devicegroup', label: 'Factory' },
  { value: 'pre_dut_devicegroup', label: 'DUT staging' },
  { value: 'dut_devicegroup', label: 'Device under test' },
]

function CreateGroupModal({
  productId,
  onClose,
}: {
  productId: string
  onClose: () => void
}) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [type, setType] = useState<DeviceGroupType>('development_devicegroup')
  const [error, setError] = useState<string | null>(null)
  const createGroup = useCreateDeviceGroup(productId)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setError(null)
    try {
      await createGroup.mutateAsync({ name: name.trim(), description: description.trim() || undefined, type })
      onClose()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal__header">
          <span>New Group</span>
          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: 'inherit',
              opacity: 0.5,
              fontSize: '1rem',
            }}
          >
            ×
          </button>
        </div>
        <form onSubmit={handleSubmit} className="modal__body">
          {error && (
            <div style={{ color: '#ffb74d', fontSize: '0.8rem', marginBottom: '0.75rem' }}>
              {error}
            </div>
          )}
          <label className="form-label">
            Group name
            <input
              autoFocus
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Production fleet"
              className="form-input"
              required
            />
          </label>
          <label className="form-label" style={{ marginTop: '0.75rem' }}>
            Type
            <select
              value={type}
              onChange={(e) => setType(e.target.value as DeviceGroupType)}
              className="form-input"
            >
              {GROUP_TYPE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className="form-label" style={{ marginTop: '0.75rem' }}>
            Description (optional)
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="form-input"
            />
          </label>
          <div style={{ marginTop: '1.25rem', display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
            <button
              type="button"
              // @ts-expect-error webTUI
              box-=""
              size-="small"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="submit"
              // @ts-expect-error webTUI
              box-=""
              size-="small"
              disabled={createGroup.isPending || !name.trim()}
            >
              {createGroup.isPending ? 'Creating…' : 'Create group'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function ProductDetail() {
  const { productId } = useParams<{ productId: string }>()
  const navigate = useNavigate()
  const { data: productData, isLoading, error } = useProduct(productId!)
  const { data: groupsData } = useDeviceGroups(productId!)
  const [showCreateGroup, setShowCreateGroup] = useState(false)

  if (isLoading) return <div className="page state-loading">loading…</div>
  if (error) return <div className="page state-error">Error: {(error as Error).message}</div>

  const product = productData?.data
  if (!product) return null

  const groups = groupsData?.data ?? []

  return (
    <div className="page">
      {showCreateGroup && (
        <CreateGroupModal productId={productId!} onClose={() => setShowCreateGroup(false)} />
      )}

      <Link to="/" className="back-link">← Projects</Link>

      <div className="page-header">
        <div>
          <h1 style={{ margin: '0 0 0.25rem', fontSize: '1.3rem', fontWeight: 700 }}>
            {product.attributes.name}
          </h1>
          <div style={{ fontFamily: 'monospace', fontSize: '0.72rem', opacity: 0.4 }}>
            {product.id.slice(0, 8)}
          </div>
          {product.attributes.description && (
            <div style={{ marginTop: '0.4rem', fontSize: '0.85rem', opacity: 0.6, fontStyle: 'italic' }}>
              {product.attributes.description}
            </div>
          )}
        </div>
        <button
          // @ts-expect-error webTUI
          box-=""
          size-="small"
          onClick={() => setShowCreateGroup(true)}
        >
          + New group
        </button>
      </div>

      {groups.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '3rem 2rem' }}>
          <div style={{ opacity: 0.4, marginBottom: '0.75rem', fontSize: '0.875rem' }}>
            No groups yet.
          </div>
          <button
            // @ts-expect-error webTUI
            box-=""
            size-="small"
            onClick={() => setShowCreateGroup(true)}
          >
            Create a group
          </button>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
            gap: '1rem',
          }}
        >
          {groups.map((group) => {
            const cls = zoneClass(group.attributes.type)
            const label = zoneLabel(group.attributes.type)
            return (
              <div
                key={group.id}
                className={`zone-card zone-card--${cls}`}
                style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}
                onClick={() => navigate(`/products/${productId}/groups/${group.id}`)}
              >
                <div className="zone-card__label">{label}</div>
                <div className="zone-card__name">{group.attributes.name}</div>
                <div className="zone-card__meta">
                  {group.attributes.devices?.total ?? 0} devices
                  {group.relationships?.current_deployment?.data && (
                    <span style={{ marginLeft: '0.75rem', opacity: 0.7 }}>· deployment active</span>
                  )}
                </div>
                <button
                  // @ts-expect-error webTUI
                  box-=""
                  size-="small"
                  style={{ marginTop: '0.5rem', alignSelf: 'flex-start' }}
                  onClick={(e) => {
                    e.stopPropagation()
                    navigate(`/products/${productId}/groups/${group.id}/editor`)
                  }}
                >
                  Edit code
                </button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
