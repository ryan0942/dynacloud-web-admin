import { getToken } from 'next-auth/jwt'
import { cookies } from 'next/headers'

// authOptions 把 session cookie 的名稱固定成這個；
// getToken 在 https 網址預設會找 __Secure- 前綴的名稱，所以要明確指定
const SESSION_COOKIE = 'next-auth.session-token'

/**
 * 在伺服器端從 session cookie（加密、httpOnly）解出 API 的 JWT，沒登入時回傳 undefined。
 *
 * API JWT 只能留在伺服器端：不要放進 session callback，session 的內容會從 /api/auth/session
 * 和頁面的 HTML 送到瀏覽器，後台只要有一個 XSS 就會被拿走（見 todo.md #12）。
 * 不要在這個檔案加上 'use server'，否則瀏覽器就能直接呼叫它拿到 JWT。
 */
export async function getApiToken(): Promise<string | undefined> {
  // getToken 只會讀 cookies 和 authorization header；header 給空的，只接受 cookie
  const req = { cookies: await cookies(), headers: new Headers() }
  const jwt = await getToken({
    req: req as unknown as Parameters<typeof getToken>[0]['req'],
    secret: process.env.NEXTAUTH_SECRET,
    cookieName: SESSION_COOKIE
  })
  return jwt?.token
}
