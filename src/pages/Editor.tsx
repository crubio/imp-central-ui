import { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router'
import { useDeviceGroup } from '../hooks/useDeviceGroups.ts'
import { useDeployments, useCreateDeployment } from '../hooks/useDeployments.ts'
import CodeEditor from '../components/CodeEditor.tsx'

export default function Editor() {
  const { productId, groupId } = useParams<{ productId: string; groupId: string }>()
  const navigate = useNavigate()

  const { data: groupData, isLoading } = useDeviceGroup(groupId!)
  const { data: deploymentsData } = useDeployments(groupId!)
  const createDeployment = useCreateDeployment(groupId!)

  const [deviceCode, setDeviceCode] = useState('')
  const [agentCode, setAgentCode] = useState('')
  const [description, setDescription] = useState('')
  const [lastDeploySha, setLastDeploySha] = useState<string | null>(null)
  const [deployError, setDeployError] = useState<string | null>(null)

  // Load latest deployment code when deployments are fetched
  useEffect(() => {
    const deployments = deploymentsData?.data
    if (!deployments || deployments.length === 0) return
    // Most recent first (API returns desc order)
    const latest = deployments[0]
    if (latest.attributes.device_code !== undefined)
      setDeviceCode(latest.attributes.device_code ?? '')
    if (latest.attributes.agent_code !== undefined)
      setAgentCode(latest.attributes.agent_code ?? '')
  }, [deploymentsData])

  const group = groupData?.data

  async function handleDeploy() {
    setDeployError(null)
    try {
      const result = await createDeployment.mutateAsync({
        device_code: deviceCode,
        agent_code: agentCode,
        description: description || undefined,
      })
      setLastDeploySha(result.data.attributes.sha ?? result.data.id.slice(0, 8))
      setDescription('')
    } catch (e) {
      setDeployError((e as Error).message)
    }
  }

  if (isLoading) return <div className="page state-loading">loading…</div>
  if (!group) return null

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
      {/* Toolbar */}
      <div className="editor-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <Link
            to={`/products/${productId}/groups/${groupId}`}
            style={{ fontSize: '0.8rem', opacity: 0.6, textDecoration: 'none', color: 'inherit' }}
          >
            ← {group.attributes.name}
          </Link>
          <span style={{ opacity: 0.3 }}>|</span>
          <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{group.attributes.name}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginLeft: 'auto' }}>
          {lastDeploySha && (
            <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>
              Deployed{' '}
              <code style={{ fontFamily: 'monospace' }}>{lastDeploySha.slice(0, 8)}</code>
              {' · '}
              <button
                onClick={() => navigate(`/products/${productId}/groups/${groupId}/history`)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'inherit',
                  cursor: 'pointer',
                  padding: 0,
                  opacity: 0.8,
                  fontSize: '0.75rem',
                  textDecoration: 'underline',
                }}
              >
                View history
              </button>
            </span>
          )}
          {deployError && (
            <span style={{ fontSize: '0.75rem', color: '#ffb74d' }}>{deployError}</span>
          )}
          <input
            type="text"
            placeholder="Description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            style={{
              background: 'var(--background1, #1a1a1a)',
              border: '1px solid var(--foreground2, #444)',
              color: 'inherit',
              padding: '0.3rem 0.6rem',
              fontSize: '0.8rem',
              width: '220px',
            }}
          />
          <button
            // @ts-expect-error webTUI attribute
            box-=""
            onClick={handleDeploy}
            disabled={createDeployment.isPending}
            style={{ minWidth: '90px' }}
          >
            {createDeployment.isPending ? 'Deploying…' : 'Deploy'}
          </button>
        </div>
      </div>

      {/* Split pane */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        <div
          style={{
            flex: 1,
            borderRight: '1px solid var(--foreground2, #444)',
            overflow: 'hidden',
          }}
        >
          <CodeEditor label="Device code" value={deviceCode} onChange={setDeviceCode} />
        </div>
        <div style={{ flex: 1, overflow: 'hidden' }}>
          <CodeEditor label="Agent code" value={agentCode} onChange={setAgentCode} />
        </div>
      </div>
    </div>
  )
}
