import { type LoginPayload } from '@/features/auth/model/type'
import { apiFetch } from '../lib/api-fetch'

/**
 * [AC-01]登入
 *
 * 只在 NextAuth 的 authorize（伺服器端）呼叫。這時還沒有 session，
 * 所以不經過 customFetch（它會拒絕沒登入的請求），直接用 apiFetch
 */
export const login = async (payload: LoginPayload) => {
  return apiFetch<{ access_token: string }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}
