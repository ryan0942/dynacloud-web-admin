import { type ApiResponse } from '@/shared/model/types'
import { redirect, unstable_rethrow } from 'next/navigation'
import { env } from './environment'
import { createErrorResponse } from './error-handler'
import { SESSION_EXPIRED_PATH } from './session-expiry'

export type ApiMethod = 'GET' | 'POST' | 'PUT' | 'DELETE'

export interface ApiFetchOptions {
  method: ApiMethod
  /** 字串會當成 JSON 送出；FormData 用在上傳 */
  body?: string | FormData
  /** API 的 JWT，有值時帶上 Authorization: Bearer */
  token?: string
}

/**
 * 把 API 的相對路徑接到 SERVICE_URL 後面。
 * 只接受以 / 開頭的路徑，組出來的網址也必須還在 SERVICE_URL 的 origin 底下，
 * 否則回傳 null。直接把字串接起來時，`1/x` 會改到 port、`@evil/x` 會改到主機；
 * SERVICE_URL 沒有 port 時，`.evil/x` 也會改到主機（見 todo.md #13）
 */
export function resolveApiUrl(path: string): string | null {
  if (typeof path !== 'string' || !path.startsWith('/')) return null
  try {
    const base = new URL(env.SERVICE_URL)
    const target = new URL(`${env.SERVICE_URL}${path}`)
    if (target.origin !== base.origin || target.username || target.password) {
      return null
    }
    return target.toString()
  } catch {
    return null
  }
}

/**
 * 在伺服器端呼叫 API。
 *
 * 這不是 server action，瀏覽器呼叫不到，參數都來自伺服器端自己的程式：
 * - customFetch（瀏覽器的入口，已經檢查過登入和參數）
 * - NextAuth 的 authorize（登入，這時還沒有 session）
 * 不要在這個檔案加上 'use server'，也不要從瀏覽器端的程式 import。
 */
export async function apiFetch<T = unknown>(
  path: string,
  { method, body, token }: ApiFetchOptions
): Promise<ApiResponse<T>> {
  const url = resolveApiUrl(path)
  if (!url) {
    return createErrorResponse<T>(400, 'BAD_REQUEST', '不允許的 API 路徑')
  }

  const headers: Record<string, string> = { Accept: 'application/json' }
  // FormData 不設 Content-Type，讓 fetch 自己帶上 multipart 的 boundary
  if (typeof body === 'string') headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  try {
    const response = await fetch(url, {
      method,
      headers,
      body,
      signal: AbortSignal.timeout(+env.SERVICE_TIMEOUT || 15000)
    })

    // 檢查回應的 Content-Type
    const contentType = response.headers.get('content-type')
    if (!contentType?.includes('application/json')) {
      return createErrorResponse<T>(
        response.status,
        'INVALID_CONTENT_TYPE',
        `預期 JSON 回應，但收到 ${contentType || 'unknown'}`
      )
    }

    let json: ApiResponse<T>
    try {
      json = await response.json()
    } catch {
      return createErrorResponse<T>(
        response.status,
        'JSON_PARSE_ERROR',
        '無法解析回應為 JSON 格式'
      )
    }

    // ** 錯誤處理流程
    if (!response.ok) {
      // 優先使用後端返回的 message，如果沒有才使用前端 mapping
      const backendMessage = json.message

      // 帶著 token 還被 API 拒絕 = 登入逾時（API JWT 過期、被撤銷或 secret 換過）→ 導回登入頁。
      // 沒帶 token 的 401 是登入時帳密錯誤（POST /auth/login），照常回傳錯誤訊息。
      // redirect() 會丟出例外，由下面 catch 裡的 unstable_rethrow 交還給 Next.js 處理
      if (response.status === 401 && token) {
        redirect(SESSION_EXPIRED_PATH)
      }
      if (backendMessage) {
        // 後端有返回 message，直接使用
        return {
          code: response.status,
          success: false,
          result: null as T,
          message: backendMessage
        }
      }

      // 後端沒有返回 message，使用前端 mapping
      return createErrorResponse<T>(
        response.status,
        getErrorCodeByStatus(response.status)
      )
    }

    return json
  } catch (error) {
    // redirect() 等 Next.js 內部用的例外要原樣丟出，不能被當成一般錯誤吞掉
    unstable_rethrow(error)

    // 處理 AbortSignal 超時錯誤
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      return createErrorResponse<T>(504, 'TIMEOUT', `請求超時，請稍後再試`)
    }

    // 處理 AbortSignal 取消錯誤
    if (error instanceof DOMException && error.name === 'AbortError') {
      return createErrorResponse<T>(0, 'ABORTED', `請求已被取消`)
    }

    // 處理網路連線錯誤
    if (error instanceof TypeError && error.message.includes('fetch')) {
      return createErrorResponse<T>(
        0,
        'NETWORK_ERROR',
        `網路連線失敗，請檢查您的網路連線`
      )
    }

    // 處理其他未知錯誤
    return createErrorResponse<T>(
      500,
      'UNKNOWN_ERROR',
      `發生未知錯誤，請稍後再試`
    )
  }
}

// 根據 HTTP 狀態碼取得錯誤代碼
function getErrorCodeByStatus(status: number): string {
  const statusMap: Record<number, string> = {
    400: 'BAD_REQUEST',
    401: 'UNAUTHORIZED',
    403: 'FORBIDDEN',
    404: 'NOT_FOUND',
    405: 'METHOD_NOT_ALLOWED',
    409: 'CONFLICT',
    422: 'VALIDATION_ERROR',
    429: 'RATE_LIMITED',
    500: 'INTERNAL_SERVER_ERROR',
    502: 'BAD_GATEWAY',
    503: 'SERVICE_UNAVAILABLE',
    504: 'GATEWAY_TIMEOUT'
  }
  return statusMap[status] || 'UNKNOWN_HTTP_ERROR'
}
