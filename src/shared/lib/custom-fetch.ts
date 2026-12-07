'use server'
import { authOptions } from '@/app/authOptions'
import { type ApiResponse } from '@/shared/model/types'
import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { apiFetch, type ApiMethod } from './api-fetch'
import { createErrorResponse } from './error-handler'
import { SESSION_EXPIRED_PATH } from './session-expiry'

const ALLOWED_METHODS: readonly string[] = ['GET', 'POST', 'PUT', 'DELETE']

function isAllowedMethod(method: string): method is ApiMethod {
  return ALLOWED_METHODS.includes(method)
}

function isAllowedBody(body: unknown): body is string | FormData | undefined {
  return (
    body === undefined || typeof body === 'string' || body instanceof FormData
  )
}

/**
 * 後台瀏覽器端呼叫 API 的入口（經過 shared/lib/http.ts）。
 *
 * 這是 server action，等於一個公開的 HTTP 端點：任何人拿到 action ID（寫在前端的 JS 裡）
 * 都能用任意參數呼叫，而且 production 的後台走內網連 API，不經過 nginx。
 * 所以參數一律當成外部輸入處理（見 todo.md #13）：
 * - 沒登入就不轉發，直接導回登入頁
 * - 只接受 API 的相對路徑（apiFetch 會再檢查 origin）和 GET／POST／PUT／DELETE
 * - body 只能是字串（JSON）或 FormData（上傳）
 * - 呼叫端傳來的 header 和其他 RequestInit 選項都不採用，避免偽造 X-Forwarded-For、Content-Encoding 等
 *
 * 登入（還沒有 session）不經過這裡，直接在伺服器端用 apiFetch，見 shared/api/login.ts。
 */
export default async function customFetch<T = unknown>(
  url: string,
  requestInit?: RequestInit
): Promise<ApiResponse<T>> {
  const session = await getServerSession(authOptions)
  const token = session?.user?.token
  // middleware 不檢查 server action 的請求，要在這裡擋。正常操作時 middleware 已經確保有登入，
  // 走到這裡還沒有 token，代表 cookie 不見了，或是有人在外部直接呼叫這個 action
  if (!token) redirect(SESSION_EXPIRED_PATH)

  const method = String(requestInit?.method ?? 'GET').toUpperCase()
  const body = requestInit?.body ?? undefined
  if (!isAllowedMethod(method) || !isAllowedBody(body)) {
    return createErrorResponse<T>(400, 'BAD_REQUEST', '不允許的請求')
  }

  return apiFetch<T>(url, { method, body, token })
}
