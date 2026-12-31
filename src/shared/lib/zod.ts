import { z } from 'zod'

// zod 預設會用 new Function() 測試能不能產生較快的驗證程式。後台的 CSP 不允許 eval，
// 每次測試都會產生一筆違規紀錄，所以關掉；驗證結果不變。
// 要在建立 schema 之前設定，所以表單一律從這裡 import z，不要直接 import 'zod'
z.config({ jitless: true })

export { z }
