import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router'
import { useProduct } from '../hooks/useProducts.ts'
import { useDeviceGroups, useCreateDeviceGroup } from '../hooks/useDeviceGroups.ts'
import { useDevices } from '../hooks/useDevices.ts'
import { zoneClass, zoneLabel } from '../utils/zones.ts'
import { Button } from '../components/Button.tsx'
import { Modal } from '../components/Modal.tsx'
import { PageHeader } from '../components/PageHeader.tsx'
import { Badge } from '../components/Badge.tsx'
import { truncateId } from '../utils/format.ts'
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
    <Modal title="New Group" onClose={onClose}>
      <form onSubmit={handleSubmit}>
        {error && (
          <div style={{ color: 'var(--err)', fontSize: '0.8rem', marginBottom: '0.75rem' }}>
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
          <Button type="button" size="small" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="small"
            disabled={createGroup.isPending || !name.trim()}
          >
            {createGroup.isPending ? 'Creating…' : 'Create group'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default function ProductDetail() {
  const { productId } = useParams<{ productId: string }>()
  const navigate = useNavigate()
  const { data: productData, isLoading, error } = useProduct(productId!)
  const { data: groupsData } = useDeviceGroups(productId!)
  const { data: devicesData } = useDevices()
  const [showCreateGroup, setShowCreateGroup] = useState(false)

  if (isLoading) return <div className="page state-loading">loading…</div>
  if (error) return <div className="page state-error">Error: {(error as Error).message}</div>

  const product = productData?.data
  if (!product) return null

  const groups = groupsData?.data ?? []
  const devices = devicesData?.data ?? []

  return (
    <div className="page">
      {showCreateGroup && (
        <CreateGroupModal productId={productId!} onClose={() => setShowCreateGroup(false)} />
      )}

      <Link to="/" className="back-link">← Projects</Link>

      <PageHeader
        title={product.attributes.name}
        meta={
          <>
            <span className="mono">{truncateId(product.id)}</span>
            {product.attributes.description && (
              <span style={{ marginLeft: '0.5rem' }}>
                {product.attributes.description}
              </span>
            )}
          </>
        }
        actions={
          <Button size="small" onClick={() => setShowCreateGroup(true)}>
            + New group
          </Button>
        }
      />

      {groups.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '3rem 2rem' }}>
          <div style={{ color: 'var(--fg-2)', marginBottom: '0.75rem', fontSize: '0.875rem' }}>
            No groups yet.
          </div>
          <Button size="small" onClick={() => setShowCreateGroup(true)}>
            Create a group
          </Button>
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
            const deviceCount = devices.filter(
              (d) => d.relationships?.devicegroup?.id === group.id,
            ).length
            return (
              <div
                key={group.id}
                className={`zone-card zone-card--${cls}`}
                style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}
              >
                <Link
                  to={`/products/${productId}/groups/${group.id}`}
                  className="zone-card__link"
                >
                  <div className="zone-card__label">{label}</div>
                  <div className="zone-card__name">{group.attributes.name}</div>
                  <div className="zone-card__meta" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <span>{deviceCount} device{deviceCount !== 1 ? 's' : ''}</span>
                    {group.relationships?.current_deployment && (
                      <Badge tone="ok">deployed</Badge>
                    )}
                  </div>
                </Link>
                <Button
                  size="small"
                  style={{ marginTop: '0.5rem', alignSelf: 'flex-start' }}
                  onClick={() => navigate(`/editor/${group.id}`)}
                >
                  Edit code
                </Button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
