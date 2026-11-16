/*
 * 登入逾時的共用判斷（middleware 的 edge runtime、server、client 都會用到，不能依賴 Node API）
 *
 * NextAuth 的 session 每次使用都會延長，但 API 的 JWT（POST /auth/login 取得）
 * 固定在簽發後 1 天到期。兩者不同步時，後台看起來還在登入狀態，呼叫 API 卻一直 401。
 * 所以以 API JWT 的 exp 為準：過期就導回登入頁。
 */

/** 逾時後導向的登入頁；middleware 看到 expired=1 會清掉 session cookie */
export const SESSION_EXPIRED_PATH = '/signin?expired=1'

/** 提早幾秒視為過期，避免送出請求的途中剛好到期 */
const EXPIRY_SKEW_SECONDS = 30

/** 讀取 JWT payload 的 exp（秒）。只解碼、不驗證簽章，驗證由 API 負責 */
export function getJwtExp(jwt: string | undefined): number | undefined {
  if (!jwt) return undefined
  try {
    const part = jwt.split('.')[1]
    if (!part) return undefined
    const base64 = part.replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
    const payload = JSON.parse(atob(padded)) as { exp?: unknown }
    return typeof payload.exp === 'number' ? payload.exp : undefined
  } catch {
    return undefined
  }
}

/** exp 未知時視為未過期（交給 API 回 401 處理） */
export function isApiTokenExpired(exp: number | undefined): boolean {
  if (!exp) return false
  return Date.now() / 1000 >= exp - EXPIRY_SKEW_SECONDS
}

/** 距離過期還有幾毫秒（已過期回 0） */
export function msUntilExpiry(exp: number): number {
  return Math.max(0, (exp - EXPIRY_SKEW_SECONDS) * 1000 - Date.now())
}
