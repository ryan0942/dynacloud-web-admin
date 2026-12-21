<div align="center">
  <img src="/src/app/favicon.ico" alt="雲動力資訊管理後台系統" width="108px">
</div>

# 👋 雲動力資訊管理後台系統

## 📖 Overview

本專案是一個基於 Feature‑Sliced Design（FSD）與 Next.js 15 App Router 架構的專案

- **模組化**：按照 FSD 分層，讓功能切片獨立、易於維護
- **高效開發**：結合 TailwindCSS、framer‑motion、React Query 等工具
- **代碼規範**：內建 Husky + lint‑staged + commitlint，確保團隊一致性

---

## ⚡️ Setup

```typescript
// 確認版本號
node -v // 確認版本號 22.19.0
pnpm -v // 確認版本號 10.13.1

// 複製環境變數檔案
cp env.example .env
```

## 🛠️ Commands

```typescript
pnpm i // 安裝依賴

pnpm dev // 啟動環境

pnpm build // 打包

pnpm lint:fix // 修正格式
```

## 🐳 Docker image（build 與部署）

### 原則：image 裡不放任何設定和 secret

- 這 6 個設定全部在**執行時**由 compose 的 `environment` 提供：`APP_TITLE`、`APP_URL`、`SERVICE_URL`、`SERVICE_TIMEOUT`、`NEXTAUTH_URL`、`NEXTAUTH_SECRET`。build 時**不用傳任何 `--build-arg`**。
- Next.js 只有 `NEXT_PUBLIC_` 開頭的變數會在 build 時寫進程式碼，這 6 個都只在 server 端執行時讀取。所以 image 裡沒有寫死的網址，同一個 image 可以用在 staging 和 production。
- Dockerfile 用 `SKIP_ENV_VALIDATION=1 npm run build` 跳過 `src/shared/lib/environment.ts` 的檢查，因為 build 時還沒有這些值。容器執行時仍然會檢查：缺任何一個就印出「環境變數驗證失敗」並結束。
- **不要**在 Dockerfile 用 `ARG` / `ENV` 傳 `NEXTAUTH_SECRET` 或其他 secret：`ARG` 的值會留在 `docker history`，`ENV` 會留在 image 設定裡，任何能 pull 這個 image 的人都看得到。

### 一般做法：用 monorepo 的腳本

腳本放在 monorepo 根目錄的 `deploy/`，**不在這個 repo 裡**。腳本會用 `git archive` 匯出 HEAD 再 build，所以沒 commit 的修改和本機的 `.env` 都不會被打包進去。

事前準備：Docker Desktop、Git Bash（Windows）、gcloud（先執行 `gcloud auth login`、`gcloud auth configure-docker asia-east1-docker.pkg.dev`）。

```bash
# 在 monorepo 根目錄執行
# production：build 並 push 到 Artifact Registry（HEAD 必須已經 push 到 origin/master），結束時會印出上線指令
bash deploy/production/build-images.sh admin
bash deploy/production/release.sh admin=<tag>

# staging：只 build，不 push；需要本機的 deploy/staging/.env（含 secret，不在任何 repo 裡，以 staging VM 的 /var/www/.env 為準）
bash deploy/staging/build-images.sh admin
docker push asia-east1-docker.pkg.dev/dynacloud/web/admin-staging:<tag>
```

- tag 是 commit hash 的前 12 碼。目前 production 用 `admin`、staging 用 `admin-staging` 兩個 image 名稱，內容其實一樣。
- 同一個 commit 重新 build 會覆蓋 registry 上同名的 tag。
- npm install 加上 Next.js build 大約要幾分鐘。image 在 VM 上約 2.1GB（本機 Docker Desktop 顯示約 3GB）。
- 完整步驟（上線、驗證、還原）見 monorepo 的 `deploy/production/DEPLOY.md`、`deploy/staging/README.md`。

### 手動 build（沒有 monorepo 的腳本時）

```bash
# 在這個 repo 的根目錄執行。工作目錄裡沒 commit 的修改也會被打包進去（.env 已被 .dockerignore 排除）
TAG=$(git rev-parse --short=12 HEAD)
docker build --platform linux/amd64 -t asia-east1-docker.pkg.dev/dynacloud/web/admin:$TAG .
docker push asia-east1-docker.pkg.dev/dynacloud/web/admin:$TAG
```

- VM 是 amd64，所以一定要加 `--platform linux/amd64`。
- Dockerfile 用的是 `npm install` 加上 **`package-lock.json`**，不是 pnpm。用 pnpm 改了套件時，也要同步更新 `package-lock.json`，否則 image 裡的套件版本會和本機不同。

本機試跑（`SERVICE_URL` 指到本機的 API）：

```bash
docker run --rm -p 3010:3000 \
  -e APP_TITLE="Dynacloud Admin (Local)" -e APP_URL=http://localhost:3010 \
  -e SERVICE_URL=http://host.docker.internal:4120 -e SERVICE_TIMEOUT=30000 \
  -e NEXTAUTH_URL=http://localhost:3010 -e NEXTAUTH_SECRET=$(openssl rand -hex 32) \
  asia-east1-docker.pkg.dev/dynacloud/web/admin:$TAG
# http://localhost:3010/signin 應該回 200
# http://localhost:3010/api/auth/providers 裡的 callbackUrl 應該是 http://localhost:3010/...（代表執行時的設定有生效）
```

### 新增環境變數時

1. 如果是必要的變數，加進 `src/shared/lib/environment.ts` 的 `requiredEnvironmentVariables`。
2. staging 和 production 的 compose 都要加，並更新 `env.example`。production 的 compose 就是 monorepo 的 `deploy/production/docker-compose.yml`：改這份再傳到 VM；值是 secret 的話寫成 `${變數}`，值放在 VM 的 `/var/www/.env`，並更新 `deploy/production/env.example`。做法見 `deploy/production/DEPLOY.md` 的「改 compose 設定」。
3. 不要用 `NEXT_PUBLIC_` 開頭，除非這個值本來就要公開給瀏覽器。`NEXT_PUBLIC_` 的值會在 build 時寫死，staging 和 production 就不能共用同一個 image。

### build 完之後確認 image 裡沒有 secret

```bash
IMG=asia-east1-docker.pkg.dev/dynacloud/web/admin:<tag>
docker image inspect $IMG --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -E 'SECRET|_URL|APP_TITLE'  # 應該沒有輸出
docker history --no-trunc --format '{{.CreatedBy}}' $IMG | grep -i secret                                        # 應該沒有輸出
```

## 📝 Commit rules

```
'feat',     # 新功能
'fix',       # 修復 bug
'docs',     # 文件更新
'style',    # 程式碼格式（不影響程式碼運行的格式化變動）
'refactor', # 重構（既不是新增功能，也不是修復 bug）
'ui',       # 調整 UI 樣式 不影響程式碼運行的 UI 樣式變動）
'perf',     # 性能優化
'test',     # 增加測試
'chore',    # 構建過程或輔助工具的變動
'revert',   # 回退
'build'     # 打包
```

## 📁 File system

```
/src/app        # 頁面入口 RSC 存放位置
/src/entities   # 業務實體（例如 Area）
/src/features   # 業務層
/src/i18n       # 多語系設定
/src/shared     # 共用邏輯、UI、型別、Hooks
/src/views      # 各頁面
/src/widgets    # 共用大組件（例如 Header、Footer）
```

## 🧩 Plugins

```
- 框架：React + Next15(App Router)
- 樣式：TailwindCSS + Shadcn + OriginUI
- 動畫：framer-motion
- 函數式工具：ramda
- 輪播：swiper
- 資料請求：@tanstack/react-query 搭配 server action
- 表單驗證：react-hook-form + zod
- 狀態管理：zustand
- Git Hooks：husky + lint-staged + commitlint
```

## 🤔 FAQ

```
1. FSD 架構相關

Q: 為什麼選擇 Feature-Sliced Design？
A: FSD 提供清晰的分層架構，讓功能模組獨立且易於維護。特別適合中大型專案的長期發展。

Q: features 和 widgets 的區別是什麼？
A:
- features: 業務邏輯和領域功能（如：用戶認證、商品管理）
- widgets: 自包含的大型 UI 區塊（如：導航欄、側邊欄）

Q: 可以在 features 之間互相引用嗎？
A: 不建議。Features 應該保持獨立，共用邏輯請放在 shared 層。

2. 開發流程相關

Q: 如何新增一個功能模組？
A: 在 features/ 下創建新目錄，包含：
- /api (Server Actions)
- /model (hooks & types)
- /ui (組件)
- index.ts (統一輸出)

Q: Server Action 和 Client Hook 該如何撰寫？
A:
- Server Action: 檔案建置在 features/[feature]/api，並由同一層的 index.ts 統一輸出
- Client Hook: 檔案建置在 features/[feature]/model，並在同一層的 index.ts 統一輸出

Q: Server Action 和 Client Hook 如何命名？
A:
- Server Action: 建議使用 fetch-xxx, create-xxx, update-xxx, delete-xxx
- Client Hook: 建議使用 use-fetch-xxx, use-create-xxx, use-update-xxx, use-delete-xxx

Q: 如何處理全域狀態？
A: 使用 Zustand 在 features/[feature]/model 中管理領域狀態。

3. 技術問題

Q: 如何處理 API 錯誤？
A:
- 使用 ErrorBoundary 捕獲組件錯誤
- React Query 的 onError 處理 API 錯誤
- shared/lib/error-handler 統一錯誤處理


4. 疑難排解
Q: 遇到 "Cannot find module" 錯誤？
A: 檢查 import 路徑是否正確，使用 @/ 作為 src/ 的別名。

Q: TailwindCSS 樣式沒有生效？
A: 確認類名正確且沒有動態拼接。檢查 tailwind.config.js 的 content 設定。
```
