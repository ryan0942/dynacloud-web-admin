import { getToken } from 'next-auth/jwt'
import { NextRequest, NextResponse } from 'next/server'
import { buildCsp, createNonce, CSP_HEADER } from '@/shared/lib/csp'
import { isApiTokenExpired } from '@/shared/lib/session-expiry'

// authOptions 把 session cookie 的名稱固定為 next-auth.session-token；
// 保留 __Secure- 前綴的版本，以防設定改回 NextAuth 預設值
const SESSION_COOKIES = [
  'next-auth.session-token',
  '__Secure-next-auth.session-token'
]

/** 清掉 session cookie（含 NextAuth 切塊時的 .0、.1…） */
function clearSessionCookies(request: NextRequest, response: NextResponse) {
  for (const { name } of request.cookies.getAll()) {
    if (SESSION_COOKIES.some((c) => name === c || name.startsWith(`${c}.`))) {
      response.cookies.delete(name)
    }
  }
  return response
}

export async function middleware(request: NextRequest) {
  const csp = buildCsp(createNonce())
  // Next.js 從 request 的 CSP header 讀出 nonce，加到它產生的 <script>
  request.headers.set(CSP_HEADER, csp)

  const response = await handleAuth(request)
  response.headers.set(CSP_HEADER, csp)
  return response
}

/** 繼續處理請求，並把 middleware 改過的 request header（CSP nonce）傳給頁面 */
function next(request: NextRequest) {
  return NextResponse.next({ request: { headers: request.headers } })
}

/** 檢查登入狀態，決定放行或導向 */
async function handleAuth(request: NextRequest): Promise<NextResponse> {
  const { pathname, searchParams } = request.nextUrl

  const cookieName = SESSION_COOKIES.find((name) =>
    request.cookies
      .getAll()
      .some((c) => c.name === name || c.name.startsWith(`${name}.`))
  )

  // 有 cookie 時解出內容，確認 API JWT 還沒過期；
  // 解不開（例如 NEXTAUTH_SECRET 換過）也視為失效
  const session = cookieName
    ? await getToken({
        req: request,
        secret: process.env.NEXTAUTH_SECRET,
        cookieName
      })
    : null
  const isAuthenticated =
    !!session?.token && !isApiTokenExpired(session.apiTokenExp)
  const isExpired = !!cookieName && !isAuthenticated

  // 定義公開路徑（不需要認證即可訪問）
  const publicPaths = ['/signin']
  const isPublicPath = publicPaths.some((path) => pathname.startsWith(path))

  // Server action 的請求不在這裡導向（回 307 會讓 action 失敗），
  // 由 customFetch 自己檢查登入，沒登入或收到 API 的 401 時用 redirect() 導回登入頁。
  // 只放行 POST：server action 一定是 POST。GET 帶 next-action header 不是 action，
  // 放行的話未登入也能看到後台頁面（見 todo.md #13）
  if (request.method === 'POST' && request.headers.has('next-action')) {
    return next(request)
  }

  // 情況 1: 登入逾時（customFetch 收到 401 後導到 /signin?expired=1）→ 清掉 cookie，顯示登入頁
  if (isPublicPath && (isExpired || searchParams.get('expired') === '1')) {
    return clearSessionCookies(request, next(request))
  }

  // 情況 2: 已登入用戶訪問登入頁 → 重定向到首頁
  if (isAuthenticated && isPublicPath) {
    const url = request.nextUrl.clone()
    url.pathname = '/'
    url.search = ''
    return NextResponse.redirect(url)
  }

  // 情況 3: 未登入或登入逾時的用戶訪問受保護頁面 → 重定向到登入頁
  if (!isAuthenticated && !isPublicPath) {
    const url = request.nextUrl.clone()
    url.pathname = '/signin'
    url.search = isExpired ? '?expired=1' : ''
    return clearSessionCookies(request, NextResponse.redirect(url))
  }

  // 其他情況：允許訪問
  return next(request)
}

// 配置 matcher，排除靜態資源和 API 路由
export const config = {
  matcher: [
    /*
     * 匹配所有路徑，除了：
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public 資料夾下的檔案 (images, etc.)
     */
    '/((?!api|_next/static|_next/image|favicon.ico|images|.*\\..*|icon-.*\\.png).*)'
  ]
}
