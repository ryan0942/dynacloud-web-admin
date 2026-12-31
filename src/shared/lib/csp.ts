/**
 * 後台的 Content Security Policy（見根目錄 plan-security-headers-2026-12.md 步驟 8）。
 *
 * 目前是 Report-Only：違規只會出現在瀏覽器的 console，不會擋。
 * 確認沒有誤擋後，把 CSP_HEADER 改成 'Content-Security-Policy' 就是強制模式。
 * 新增第三方 script、iframe 或瀏覽器端直接呼叫的網域時，要一起加進來。
 *
 * script-src 用 nonce + 'strict-dynamic'：
 * - Next.js 會從 request 的 CSP header 讀出 nonce，自動加到它產生的 <script>
 * - 帶 nonce 的 script 再載入的 script（Next.js 的 chunk、CKEditor）也會放行
 * - 'unsafe-inline' 和 https: 只給不支援 'strict-dynamic' 的舊瀏覽器；新瀏覽器會忽略它們
 */
export const CSP_HEADER = 'Content-Security-Policy-Report-Only'

export function createNonce(): string {
  return btoa(crypto.randomUUID())
}

export function buildCsp(nonce: string): string {
  const isDev = process.env.NODE_ENV === 'development'

  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': [
      `'nonce-${nonce}'`,
      "'strict-dynamic'",
      'https:',
      "'unsafe-inline'",
      // next dev 的 HMR 需要 eval
      ...(isDev ? ["'unsafe-eval'"] : [])
    ],
    // CKEditor、HeroUI、framer-motion 會寫 <style> 和 style 屬性，沒辦法用 nonce
    'style-src': ["'self'", "'unsafe-inline'"],
    // blob: 是上傳前的預覽。文章裡可能有從別的網站貼上的圖片，所以放行所有 https
    'img-src': ["'self'", 'data:', 'blob:', 'https:'],
    'font-src': ["'self'", 'data:'],
    // Banner 影片：上傳前的預覽、GCS 上的檔案
    'media-src': ["'self'", 'blob:', 'https://storage.googleapis.com'],
    // API 都由 server action 呼叫，瀏覽器只連後台自己。
    // blob:、data: 是 CKEditor 貼上圖片時，用 fetch 讀出圖片內容再上傳
    'connect-src': ["'self'", 'blob:', 'data:', ...(isDev ? ['ws:'] : [])],
    // CKEditor 的影片嵌入（MediaEmbed）會預覽的四個網站
    'frame-src': [
      'https://www.youtube.com',
      'https://player.vimeo.com',
      'https://www.dailymotion.com',
      'https://geo.dailymotion.com', // www 會轉址到這裡
      'https://open.spotify.com'
    ],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'none'"]
  }

  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(' ')}`)
    .join('; ')
}
