import { useState } from 'react'
import { Link } from 'react-router'
import { useProducts, useCreateProduct } from '../hooks/useProducts.ts'
import { useDeviceGroups } from '../hooks/useDeviceGroups.ts'
import { useDevices } from '../hooks/useDevices.ts'
import { zoneClass, zoneLabel } from '../utils/zones.ts'
import { Button } from '../components/Button.tsx'
import { Badge } from '../components/Badge.tsx'
import { StatusDot } from '../components/StatusDot.tsx'
import { Modal } from '../components/Modal.tsx'
import { PageHeader } from '../components/PageHeader.tsx'
import type { Product, DeviceGroup, Device } from '../api/types.ts'

function FleetSignalStrip({
  devices,
  groups,
}: {
  devices: Device[]
  groups: DeviceGroup[]
}) {
  const onlineCount = devices.filter((d) => d.attributes.device_online).length
  const offlineCount = devices.length - onlineCount
  const groupsNoDeploy = groups.filter(
    (g) => !g.relationships?.current_deployment?.data,
  ).length

  return (
    <div className="signal-strip">
      <span className="signal-strip__label">FLEET</span>
      <span className="signal-strip__stat">
        <StatusDot online={true} />
        {onlineCount} online
      </span>
      <span className="signal-strip__stat">
        <StatusDot online={false} />
        {offlineCount} offline
      </span>
      <span className="signal-strip__rule" aria-hidden="true" />
      {groupsNoDeploy > 0 && (
        <span className="signal-strip__attention">
          {groupsNoDeploy} group{groupsNoDeploy !== 1 ? 's' : ''} have no deployment
        </span>
      )}
    </div>
  )
}

function ProjectCard({
  product,
  groups,
  devices,
}: {
  product: Product
  groups: DeviceGroup[]
  devices: Device[]
}) {
  const projectDevices = devices.filter(
    (d) => d.relationships?.product?.data?.id === product.id,
  )
  const onlineCount = projectDevices.filter((d) => d.attributes.device_online).length
  const offlineCount = projectDevices.length - onlineCount

  const groupsWithNoDeployment = groups.filter(
    (g) => !g.relationships?.current_deployment?.data,
  )

  return (
    <Link to={`/products/${product.id}`} className="project-card" aria-label={product.attributes.name}>
      <div className="project-card__header">
        <div className="project-card__icon">◈</div>
        <div className="project-card__info">
          <div className="project-card__title">{product.attributes.name}</div>
          {product.attributes.description && (
            <div className="project-card__desc">{product.attributes.description}</div>
          )}
        </div>
      </div>

      <div className="project-card__meta">
        <span className="project-card__meta-item">
          <span className="project-card__meta-label">Groups</span>
          <span className="project-card__meta-value">{groups.length}</span>
        </span>
        <span className="project-card__meta-sep" aria-hidden="true" />
        <span className="project-card__meta-item">
          <StatusDot online={true} />
          <span className="project-card__meta-value">{onlineCount}</span>
        </span>
        <span className="project-card__meta-item">
          <StatusDot online={false} />
          <span className="project-card__meta-value">{offlineCount}</span>
        </span>
      </div>

      {groupsWithNoDeployment.length > 0 && (
        <div className="project-card__warn">
          {groupsWithNoDeployment.length} group
          {groupsWithNoDeployment.length !== 1 ? 's' : ''} with no deployment
        </div>
      )}

      <div className="project-card__zones">
        {groups.slice(0, 3).map((group) => {
          const cls = zoneClass(group.attributes.type)
          const label = zoneLabel(group.attributes.type)
          return (
            <Badge key={group.id} tone={cls as 'dev' | 'test' | 'prod' | 'dut'}>
              {label} · {group.attributes.name}
            </Badge>
          )
        })}
        {groups.length === 0 && (
          <span className="project-card__no-groups">No groups yet</span>
        )}
      </div>
    </Link>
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
    <Modal title="New Project" onClose={onClose}>
      <form onSubmit={handleSubmit}>
        {error && (
          <div style={{ color: 'var(--err)', fontSize: '0.8rem', marginBottom: '0.75rem' }}>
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
          <Button type="button" size="small" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="small"
            disabled={createProduct.isPending || !name.trim()}
          >
            {createProduct.isPending ? 'Creating…' : 'Create project'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default function Dashboard() {
  const { data: productsData, isLoading, error } = useProducts()
  const { data: groupsData } = useDeviceGroups()
  const { data: devicesData } = useDevices()
  const [showCreate, setShowCreate] = useState(false)

  if (isLoading) return <div className="page state-loading">loading…</div>

  if (error)
    return (
      <div className="page">
        <div style={{ padding: '2rem', color: 'var(--warn)', fontSize: '0.875rem' }}>
          <div style={{ fontWeight: 700, marginBottom: '0.5rem' }}>Failed to load projects</div>
          <div style={{ fontFamily: 'monospace', color: 'var(--fg-2)' }}>{(error as Error).message}</div>
        </div>
      </div>
    )

  const products = productsData?.data ?? []
  const groups = groupsData?.data ?? []
  const devices = devicesData?.data ?? []

  return (
    <div className="page">
      {showCreate && <CreateProjectModal onClose={() => setShowCreate(false)} />}

      <PageHeader
        title="Projects"
        actions={
          <Button size="small" onClick={() => setShowCreate(true)}>
            + New project
          </Button>
        }
      />

      {products.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '4rem 2rem' }}>
          <div style={{ fontSize: '1.5rem', marginBottom: '0.75rem', color: 'var(--fg-2)' }}>◈</div>
          <div style={{ fontWeight: 700, marginBottom: '0.5rem' }}>No projects yet</div>
          <div style={{ color: 'var(--fg-2)', fontSize: '0.875rem', marginBottom: '1.5rem' }}>
            A project holds your device groups and deployments.
          </div>
          <Button onClick={() => setShowCreate(true)}>
            Create your first project
          </Button>
        </div>
      ) : (
        <>
          <FleetSignalStrip devices={devices} groups={groups} />
          <div className="grid-cards">
            {products.map((product) => (
              <ProjectCard
                key={product.id}
                product={product}
                groups={groups.filter(
                  (g) => g.relationships?.product?.data?.id === product.id,
                )}
                devices={devices}
              />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
