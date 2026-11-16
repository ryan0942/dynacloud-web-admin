'use client'

import {
  isApiTokenExpired,
  msUntilExpiry,
  SESSION_EXPIRED_PATH
} from '@/shared/lib/session-expiry'
import { useSession } from 'next-auth/react'
import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

/**
 * 停在頁面上不動時，API JWT 一到期就導回登入頁。
 * - 換頁由 middleware 檢查，API 回 401 由 customFetch 處理，這裡補「沒有任何操作」的情況
 * - 用整頁跳轉（location.replace）而不是 router.push：讓 middleware 清掉 cookie，
 *   也一併重置 NextAuth / React Query 在瀏覽器裡的狀態
 */
export function SessionExpiryGuard() {
  const { data: session, status } = useSession()
  const pathname = usePathname()
  const exp = session?.user?.apiTokenExp
  const isSignInPage = pathname?.startsWith('/signin')

  useEffect(() => {
    if (isSignInPage) return
    const goSignIn = () => window.location.replace(SESSION_EXPIRED_PATH)

    // NextAuth 自己的 session 已經失效（refetch 時發現）
    if (status === 'unauthenticated') {
      goSignIn()
      return
    }
    if (!exp) return
    if (isApiTokenExpired(exp)) {
      goSignIn()
      return
    }

    const timer = window.setTimeout(goSignIn, msUntilExpiry(exp))
    // 電腦睡眠時計時器會暫停，回到頁面時再檢查一次
    const onVisible = () => {
      if (document.visibilityState === 'visible' && isApiTokenExpired(exp))
        goSignIn()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [exp, status, isSignInPage])

  return null
}
