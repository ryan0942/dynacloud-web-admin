import { login } from '@/shared/api/login'
import { getJwtExp } from '@/shared/lib/session-expiry'
import type { AuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'

interface UserWithToken {
  token: string
  [key: string]: unknown
}

export const authOptions: AuthOptions = {
  useSecureCookies: process.env.NODE_ENV === 'production',

  cookies: {
    sessionToken: {
      name: 'next-auth.session-token',
      options: {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        path: '/'
      }
    },
    csrfToken: {
      name: 'next-auth.csrf-token',
      options: {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        path: '/'
      }
    },
    callbackUrl: {
      name: 'next-auth.callback-url',
      options: {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        path: '/'
      }
    }
  },

  secret: process.env.NEXTAUTH_SECRET,

  providers: [
    CredentialsProvider({
      id: 'login',
      name: '帳號密碼',
      credentials: {
        account: { label: 'account', type: 'text' },
        password: { label: 'Password', type: 'password' }
      },
      async authorize(credentials) {
        const payload = {
          account: credentials?.account || '',
          password: credentials?.password || ''
        }
        const res = await login(payload)

        if (res.success && res.result?.access_token) {
          return {
            id: 'admin',
            token: res.result.access_token
          }
        }

        // 帳密錯誤（401）回 null → NextAuth 給 CredentialsSignin，表單顯示「帳號或密碼錯誤」
        if (res.code === 401) return null

        // 其他錯誤用 throw：NextAuth 會把訊息放進 signIn() 回傳的 error，SignInForm 直接顯示
        // 429 有兩種：同一帳號連續失敗被鎖定（API 訊息「登入失敗次數過多，請 N 分鐘後再試」，原樣顯示），
        // 或同一 IP 太頻繁（ThrottlerException，英文訊息，換成中文）
        if (res.code === 429) {
          throw new Error(
            res.message?.startsWith('登入失敗次數過多')
              ? res.message
              : '嘗試次數太多，請稍後再試'
          )
        }
        throw new Error('登入時發生錯誤，請稍後再試')
      }
    })
  ],

  session: {
    strategy: 'jwt',
    maxAge: 86400 // 1天
  },

  jwt: {
    maxAge: 86400 // 1天
  },

  callbacks: {
    async jwt({ token, user }) {
      // 步驟 1：登入成功時保存 token
      if (user) {
        token.token = (user as unknown as UserWithToken).token
        token.apiTokenExp = getJwtExp(token.token)
        delete token.userInfo
      }

      // 舊的 session（加上 apiTokenExp 之前登入的）補上 API JWT 的到期時間
      if (token.token && !token.apiTokenExp) {
        token.apiTokenExp = getJwtExp(token.token)
      }

      // 步驟 2：只要 token 存在，就嘗試從 JWT 解碼獲取 userInfo
      if (token.token && !token.userInfo) {
        try {
          const res = await fetch(`${process.env.SERVICE_URL}/admin/me`, {
            headers: {
              authorization: `Bearer ${token.token}`
            }
          })
          const data = await res.json()
          token.userInfo = data.result
        } catch (error) {
          console.error('❌ JWT 解碼失敗:', error)
        }
      }

      return token
    },

    async session({ session, token }) {
      // 直接使用已經在 jwt callback 中解碼的資訊
      session.user.token = token.token
      session.user.userInfo = token.userInfo
      session.user.apiTokenExp = token.apiTokenExp

      return session
    }
  },

  pages: {
    signIn: '/signin',
    error: '/signin'
  }
}
