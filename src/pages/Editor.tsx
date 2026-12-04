import { useState, useEffect, useMemo } from 'react'
import { useParams, Link, useNavigate } from 'react-router'
import { useDeviceGroup, useDeviceGroups, useRestartDevices, useConditionalRestartDevices } from '../hooks/useDeviceGroups.ts'
import { useDeployment, useCreateDeployment } from '../hooks/useDeployments.ts'
import { useProducts } from '../hooks/useProducts.ts'
import CodeEditor from '../components/CodeEditor.tsx'
import { Button } from '../components/Button.tsx'
import { MenuButton } from '../components/MenuButton.tsx'
import { utilitiesApi } from '../api/utilities.ts'
import type { SyntaxDiagnostic } from '../api/utilities.ts'

export default function Editor() {
  const { groupId } = useParams<{ groupId?: string }>()
  const navigate = useNavigate()

  // Picker state (used only when no groupId)
  const [selectedProductId, setSelectedProductId] = useState('')

  const { data: productsData } = useProducts()
  const { data: groupsData } = useDeviceGroups(selectedProductId || undefined)

  // Hydrated state (used only when groupId is present)
  const { data: groupData, isLoading } = useDeviceGroup(groupId ?? '')
  // The live code lives on the group's current deployment — fetch it by id.
  // The deployments LIST omits device_code/agent_code; only GET returns them.
  const currentDeploymentId =
    groupData?.data?.relationships?.current_deployment?.id ??
    groupData?.data?.attributes?.current_deployment ??
    undefined
  const { data: currentDeployment } = useDeployment(currentDeploymentId ?? '')
  const createDeployment = useCreateDeployment(groupId ?? '', groupData?.data?.attributes?.type)
  const restart = useRestartDevices(groupId ?? '')
  const conditionalRestart = useConditionalRestartDevices(groupId ?? '')

  const [deviceCode, setDeviceCode] = useState('')
  const [agentCode, setAgentCode] = useState('')
  const [description, setDescription] = useState('')
  const [lastDeploySha, setLastDeploySha] = useState<string | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [statusError, setStatusError] = useState<string | null>(null)
  const [loadedDeviceCode, setLoadedDeviceCode] = useState('')
  const [loadedAgentCode, setLoadedAgentCode] = useState('')
  const [confirmRestartAll, setConfirmRestartAll] = useState(false)
  const [checking, setChecking] = useState(false)
  const [diagnostics, setDiagnostics] = useState<SyntaxDiagnostic[]>([])

  // Load the current deployment's code once the GET resolves
  useEffect(() => {
    const dep = currentDeployment?.data
    if (!dep) return
    setDeviceCode(dep.attributes.device_code ?? '')
    setAgentCode(dep.attributes.agent_code ?? '')
    setLoadedDeviceCode(dep.attributes.device_code ?? '')
    setLoadedAgentCode(dep.attributes.agent_code ?? '')
  }, [currentDeployment])

  const deviceDiagnostics = useMemo(
    () =>
      diagnostics
        .filter((d) => d.target === 'device_code')
        .map(({ line, column, message, severity }) => ({ line, column, message, severity })),
    [diagnostics],
  )

  const agentDiagnostics = useMemo(
    () =>
      diagnostics
        .filter((d) => d.target === 'agent_code')
        .map(({ line, column, message, severity }) => ({ line, column, message, severity })),
    [diagnostics],
  )

  const dirty = deviceCode !== loadedDeviceCode || agentCode !== loadedAgentCode
  const busy = createDeployment.isPending || restart.isPending || conditionalRestart.isPending || checking

  async function runSyntaxCheck(): Promise<{ diagnostics: SyntaxDiagnostic[]; hasError: boolean; failed: string[] }> {
    const checks: Promise<SyntaxDiagnostic[]>[] = []
    if (deviceCode) checks.push(utilitiesApi.syntaxCheck('device_code', deviceCode))
    if (agentCode) checks.push(utilitiesApi.syntaxCheck('agent_code', agentCode))
    const settled = await Promise.allSettled(checks)
    const diagnostics: SyntaxDiagnostic[] = []
    const failed: string[] = []
    for (const result of settled) {
      if (result.status === 'fulfilled') {
        diagnostics.push(...result.value)
      } else {
        failed.push((result.reason as Error).message)
      }
    }
    return { diagnostics, hasError: diagnostics.some((d) => d.severity === 'error'), failed }
  }

  const group = groupData?.data
  // Derive productId from the group's flat relationship shape (not from URL)
  const productId = group?.relationships?.product?.id

  async function handleDeploy() {
    setStatusError(null)
    setStatusMsg(null)
    setLastDeploySha(null)
    setChecking(true)
    try {
      const { diagnostics: diags, hasError, failed } = await runSyntaxCheck()
      setDiagnostics(diags)
      if (hasError) {
        const errorCount = diags.filter((d) => d.severity === 'error').length
        setStatusError(`Can't deploy — ${errorCount} ${errorCount === 1 ? 'error' : 'errors'}`)
        return
      }
      if (failed.length > 0) {
        setStatusError(`Can't deploy — check failed: ${failed[0]}`)
        return
      }
      setDiagnostics([])
      const result = await createDeployment.mutateAsync({
        device_code: deviceCode,
        agent_code: agentCode,
        description: description || undefined,
      })
      setLastDeploySha(result.data.attributes.sha ?? result.data.id.slice(0, 8))
      setDescription('')
    } catch (e) {
      setStatusError((e as Error).message)
    } finally {
      setChecking(false)
    }
  }

  async function handleCheck() {
    setStatusError(null)
    setStatusMsg(null)
    setLastDeploySha(null)
    setChecking(true)
    try {
      const { diagnostics: diags, hasError, failed } = await runSyntaxCheck()
      setDiagnostics(diags)
      if (failed.length > 0) {
        setStatusError(`Check failed: ${failed[0]}`)
      } else {
        const errorCount = diags.filter((d) => d.severity === 'error').length
        const warnCount = diags.filter((d) => d.severity === 'warning').length
        if (hasError) {
          setStatusMsg(`${errorCount} ${errorCount === 1 ? 'error' : 'errors'}`)
        } else if (warnCount > 0) {
          setStatusMsg(`No errors — ${warnCount} ${warnCount === 1 ? 'warning' : 'warnings'}`)
        } else {
          setStatusMsg('No syntax errors')
        }
      }
    } catch (e) {
      setStatusError((e as Error).message)
    } finally {
      setChecking(false)
    }
  }

  async function handleGraceful() {
    setStatusError(null)
    setStatusMsg(null)
    setLastDeploySha(null)
    try {
      await conditionalRestart.mutateAsync()
      setStatusMsg('Graceful restart sent')
    } catch (e) {
      setStatusError((e as Error).message)
    }
  }

  async function handleRestartAll() {
    setStatusError(null)
    setStatusMsg(null)
    setLastDeploySha(null)
    setConfirmRestartAll(false)
    try {
      await restart.mutateAsync()
      setStatusMsg('Restarting all devices')
    } catch (e) {
      setStatusError((e as Error).message)
    }
  }

  // --- Picker (no groupId) ---
  if (!groupId) {
    const products = productsData?.data ?? []
    const groups = groupsData?.data ?? []

    return (
      <div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
        {/* Toolbar placeholder to maintain consistent chrome */}
        <div className="editor-toolbar">
          <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Editor</span>
        </div>

        {/* Picker */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '1.25rem',
          }}
        >
          <p style={{ color: 'var(--fg-2)', fontSize: 'var(--t-sm)', margin: 0 }}>
            Select a product and group to open the code editor.
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
            <select
              className="form-input"
              value={selectedProductId}
              onChange={(e) => {
                setSelectedProductId(e.target.value)
              }}
            >
              <option value="">— Product —</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.attributes.name}
                </option>
              ))}
            </select>

            <select
              className="form-input"
              value=""
              disabled={!selectedProductId}
              onChange={(e) => {
                if (e.target.value) navigate(`/editor/${e.target.value}`)
              }}
            >
              <option value="">— Group —</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.attributes.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    )
  }

  // --- Hydrated (groupId present) ---
  if (isLoading) return <div className="page state-loading">loading…</div>
  if (!group) return null

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
      {/* Toolbar */}
      <div className="editor-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <Link
            to={`/products/${productId}/groups/${groupId}`}
            style={{ fontSize: '0.8rem', color: 'var(--fg-2)', textDecoration: 'none' }}
          >
            ← {group.attributes.name}
          </Link>
          <span style={{ color: 'var(--line)' }}>|</span>
          <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{group.attributes.name}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginLeft: 'auto' }}>
          {/* Stable status region — fixed width prevents toolbar reflow */}
          <div style={{ width: '260px', fontSize: 'var(--t-xs)', color: 'var(--fg-2)', textAlign: 'right' }}>
            {confirmRestartAll ? (
              <span style={{ display: 'inline-flex', gap: '0.4rem', alignItems: 'center' }}>
                <span>Restart all devices?</span>
                <Button size="small" variant="danger" onClick={handleRestartAll}>
                  Confirm
                </Button>
                <Button size="small" onClick={() => setConfirmRestartAll(false)}>
                  Cancel
                </Button>
              </span>
            ) : statusError ? (
              <span style={{ color: 'var(--err)' }}>{statusError}</span>
            ) : lastDeploySha ? (
              <span>
                Deployed{' '}
                <code style={{ fontFamily: 'var(--font-mono)' }}>{lastDeploySha.slice(0, 8)}</code>
                {' · '}
                <button
                  onClick={() => navigate(`/products/${productId}/groups/${groupId}/history`)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--accent)',
                    cursor: 'pointer',
                    padding: 0,
                    fontSize: 'var(--t-xs)',
                    textDecoration: 'underline',
                    fontFamily: 'inherit',
                  }}
                >
                  View history
                </button>
              </span>
            ) : statusMsg ? (
              <span>{statusMsg}</span>
            ) : null}
          </div>
          <input
            type="text"
            placeholder="Description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="form-input"
            style={{ width: '220px', padding: '0.3rem 0.6rem' }}
          />
          <Button
            variant="default"
            onClick={handleCheck}
            disabled={busy || (!deviceCode && !agentCode)}
          >
            {checking ? 'Checking…' : 'Check'}
          </Button>
          <Button
            variant="primary"
            onClick={handleDeploy}
            disabled={!dirty || busy}
            style={{ minWidth: '90px' }}
          >
            {createDeployment.isPending ? 'Deploying…' : 'Deploy'}
          </Button>
          <MenuButton
            label="Restart"
            variant="default"
            disabled={busy}
            actions={[
              {
                label: 'Graceful restart',
                description: 'Lets devices decide when to reboot',
                onSelect: handleGraceful,
              },
              {
                label: 'Restart all devices',
                description: 'Reboots every device now',
                onSelect: () => setConfirmRestartAll(true),
              },
            ]}
          />
        </div>
      </div>

      {/* Split pane */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        <div
          style={{
            flex: 1,
            borderRight: '1px solid var(--line)',
            overflow: 'hidden',
          }}
        >
          <CodeEditor
            label="Device code"
            value={deviceCode}
            onChange={setDeviceCode}
            diagnostics={deviceDiagnostics}
          />
        </div>
        <div style={{ flex: 1, overflow: 'hidden' }}>
          <CodeEditor
            label="Agent code"
            value={agentCode}
            onChange={setAgentCode}
            diagnostics={agentDiagnostics}
          />
        </div>
      </div>
    </div>
  )
}
