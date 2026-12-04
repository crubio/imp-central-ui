import { createContext, useCallback, useContext, useState } from 'react'
import { login as apiLogin, loginWithOtp as apiLoginWithOtp, logout as apiLogout } from '../api/auth.ts'
import type { LoginResult } from '../api/auth.ts'
import { getToken } from '../api/client.ts'

interface AuthContextValue {
  isAuthenticated: boolean
  login: (username: string, password: string) => Promise<LoginResult>
  loginWithOtp: (otp: string, loginToken: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => !!getToken())

  const login = useCallback(async (username: string, password: string): Promise<LoginResult> => {
    const result = await apiLogin(username, password)
    if (result.type === 'success') setIsAuthenticated(true)
    return result
  }, [])

  const loginWithOtp = useCallback(async (otp: string, loginToken: string): Promise<void> => {
    await apiLoginWithOtp(otp, loginToken)
    setIsAuthenticated(true)
  }, [])

  const logout = useCallback(() => {
    apiLogout()
    setIsAuthenticated(false)
  }, [])

  return (
    <AuthContext.Provider value={{ isAuthenticated, login, loginWithOtp, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
