import { FormEvent, useState } from 'react'
import { useNavigate } from 'react-router'
import { useAuth } from '../context/AuthContext.tsx'

type Step = { kind: 'credentials' } | { kind: 'otp'; loginToken: string }

export default function Login() {
  const { login, loginWithOtp } = useAuth()
  const navigate = useNavigate()

  const [step, setStep] = useState<Step>({ kind: 'credentials' })
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleCredentials(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const result = await login(username, password)
      if (result.type === 'success') {
        navigate('/')
      } else {
        setStep({ kind: 'otp', loginToken: result.loginToken })
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  async function handleOtp(e: FormEvent) {
    e.preventDefault()
    if (step.kind !== 'otp') return
    setError(null)
    setLoading(true)
    try {
      await loginWithOtp(otp, step.loginToken)
      navigate('/')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid one-time password')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div style={{ width: '100%', maxWidth: '300px', padding: '0 1rem' }}>
        <div style={{ marginBottom: '2rem' }}>
          <div
            style={{
              fontSize: '1.4rem',
              fontWeight: 700,
              letterSpacing: '0.06em',
              color: '#21abd4',
              marginBottom: '0.25rem',
            }}
          >
            ◈ impCentral
          </div>
          <div style={{ fontSize: '0.75rem', opacity: 0.5 }}>
            {step.kind === 'otp' ? 'Two-factor authentication' : 'Sign in to continue'}
          </div>
        </div>

        {step.kind === 'credentials' ? (
          <form onSubmit={handleCredentials} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.78rem', opacity: 0.7 }}>
              username or email
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                autoFocus
                required
                disabled={loading}
              />
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.78rem', opacity: 0.7 }}>
              password
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
                disabled={loading}
              />
            </label>

            {error && (
              <p style={{ fontSize: '0.78rem', color: '#ffb74d', margin: 0 }}>{error}</p>
            )}

            <button type="submit" disabled={loading} style={{ marginTop: '0.25rem' }}>
              {loading ? 'signing in…' : 'sign in'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleOtp} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <p style={{ fontSize: '0.8rem', opacity: 0.7, margin: 0 }}>
              Enter the one-time password from your authenticator app.
            </p>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.78rem', opacity: 0.7 }}>
              one-time password
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                autoComplete="one-time-code"
                autoFocus
                required
                disabled={loading}
              />
            </label>

            {error && (
              <p style={{ fontSize: '0.78rem', color: '#ffb74d', margin: 0 }}>{error}</p>
            )}

            <button type="submit" disabled={loading}>
              {loading ? 'verifying…' : 'verify'}
            </button>

            <button
              type="button"
              // @ts-expect-error webTUI attribute
              box-=""
              size-="small"
              onClick={() => { setStep({ kind: 'credentials' }); setError(null) }}
              disabled={loading}
            >
              ← back
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
