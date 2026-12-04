import { authRequest, setTokens, clearTokens } from './client.ts'
import type { AuthResponse } from './client.ts'
import { api } from './client.ts'
import type { JsonApiResponse, Account } from './types.ts'

export type LoginResult =
  | { type: 'success' }
  | { type: 'otp_required'; loginToken: string }

export async function login(id: string, password: string): Promise<LoginResult> {
  const data: AuthResponse = await authRequest({ id, password })

  if (data.access_token) {
    setTokens(data.access_token, data.refresh_token)
    return { type: 'success' }
  }

  if (data.login_token) {
    // MFA required — caller must call loginWithOtp next
    return { type: 'otp_required', loginToken: data.login_token }
  }

  throw new Error('Unexpected auth response')
}

export async function loginWithOtp(otp: string, loginToken: string): Promise<void> {
  const data: AuthResponse = await authRequest(
    { login_token: loginToken },
    { 'X-Electricimp-OTP-Token': otp },
  )
  if (!data.access_token) throw new Error('OTP login failed')
  setTokens(data.access_token, data.refresh_token)
}

export function logout(): void {
  clearTokens()
}

export async function getMe(): Promise<Account> {
  const res = await api.get<JsonApiResponse<Account>>('/accounts/me')
  return res.data
}
