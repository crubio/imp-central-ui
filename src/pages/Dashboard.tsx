import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useProducts, useCreateProduct } from '../hooks/useProducts.ts'
import { useDeviceGroups } from '../hooks/useDeviceGroups.ts'
import { zoneClass, zoneLabel } from '../utils/zones.ts'
import type { Product, DeviceGroup } from '../api/types.ts'

function ProductCard({ product, groups }: { product: Product; groups: DeviceGroup[] }) {
  const navigate = useNavigate()

  const totalDevices = groups.reduce(
    (sum, g) => sum + (g.attributes.devices?.total ?? 0),
    0,
  )
  const groupsWithNoDeployment = groups.filter(
    (g) => !g.relationships?.current_deployment?.data,
  )

  return (
    <div
      className="product-card"
      onClick={() => navigate(`/products/${product.id}`)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && navigate(`/products/${product.id}`)}
    >
      <div className="product-card__header">
        <div className="product-card__icon">◈</div>
        <div>
          <div className="product-card__title">{product.attributes.name}</div>
          <div className="product-card__id">
            {product.id.slice(0, 8)}
            <span style={{ opacity: 0.3 }}> · </span>
            {groups.length} group{groups.length !== 1 ? 's' : ''}
            <span style={{ opacity: 0.3 }}> · </span>
            {totalDevices} device{totalDevices !== 1 ? 's' : ''}
          </div>
          {product.attributes.description && (
            <div className="product-card__desc">{product.attributes.description}</div>
          )}
        </div>
      </div>

      {groupsWithNoDeployment.length > 0 && (
        <div
          style={{
            fontSize: '0.72rem',
            color: '#ffb74d',
            padding: '0.3rem 0.5rem',
            border: '1px solid rgba(255,183,77,0.3)',
            background: 'rgba(255,183,77,0.07)',
          }}
        >
          {groupsWithNoDeployment.length} group
          {groupsWithNoDeployment.length !== 1 ? 's' : ''} with no deployment
        </div>
      )}

      <div className="product-card__zones">
        {groups.slice(0, 3).map((group) => {
          const cls = zoneClass(group.attributes.type)
          const label = zoneLabel(group.attributes.type)
          return (
            <div
              key={group.id}
              className={`zone-card zone-card--${cls}`}
              onClick={(e) => {
                e.stopPropagation()
                navigate(`/products/${product.id}/groups/${group.id}`)
              }}
            >
              <div className="zone-card__label">{label}</div>
              <div className="zone-card__name">{group.attributes.name}</div>
              <div className="zone-card__meta">
                {group.attributes.devices?.total ?? 0} devices
              </div>
            </div>
          )
        })}
        {groups.length === 0 && (
          <div
            style={{
              gridColumn: '1/-1',
              fontSize: '0.75rem',
              opacity: 0.4,
              padding: '0.5rem 0',
            }}
          >
            No groups yet
          </div>
        )}
      </div>
    </div>
  )
}

function CreateProjectModal({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState<string | null>(null)
  const createProduct = useCreateProduct()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setError(null)
    try {
      await createProduct.mutateAsync({ name: name.trim(), description: description.trim() || undefined })
      onClose()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal__header">
          <span>New Project</span>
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
            Project name
            <input
              autoFocus
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Smart Thermostat"
              className="form-input"
              required
            />
          </label>
          <label className="form-label" style={{ marginTop: '0.75rem' }}>
            Description (optional)
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What does this project do?"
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
              disabled={createProduct.isPending || !name.trim()}
            >
              {createProduct.isPending ? 'Creating…' : 'Create project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function Dashboard() {
  const { data: productsData, isLoading, error } = useProducts()
  const { data: groupsData } = useDeviceGroups()
  const [showCreate, setShowCreate] = useState(false)

  if (isLoading) return <div className="page state-loading">loading…</div>

  if (error)
    return (
      <div className="page">
        <div style={{ padding: '2rem', color: '#ffb74d', fontSize: '0.875rem' }}>
          <div style={{ fontWeight: 700, marginBottom: '0.5rem' }}>Failed to load projects</div>
          <div style={{ fontFamily: 'monospace', opacity: 0.8 }}>{(error as Error).message}</div>
        </div>
      </div>
    )

  const products = productsData?.data ?? []
  const groups = groupsData?.data ?? []

  return (
    <div className="page">
      {showCreate && <CreateProjectModal onClose={() => setShowCreate(false)} />}

      <div className="page-header">
        <h1 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>Projects</h1>
        <button
          // @ts-expect-error webTUI
          box-=""
          size-="small"
          onClick={() => setShowCreate(true)}
        >
          + New project
        </button>
      </div>

      {products.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '4rem 2rem' }}>
          <div style={{ fontSize: '1.5rem', marginBottom: '0.75rem', opacity: 0.3 }}>◈</div>
          <div style={{ fontWeight: 700, marginBottom: '0.5rem' }}>No projects yet</div>
          <div style={{ opacity: 0.5, fontSize: '0.875rem', marginBottom: '1.5rem' }}>
            A project holds your device groups and deployments.
          </div>
          <button
            // @ts-expect-error webTUI
            box-=""
            onClick={() => setShowCreate(true)}
          >
            Create your first project
          </button>
        </div>
      ) : (
        <div className="grid-cards">
          {products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              groups={groups.filter(
                (g) => g.relationships?.product?.data?.id === product.id,
              )}
            />
          ))}
        </div>
      )}
    </div>
  )
}
