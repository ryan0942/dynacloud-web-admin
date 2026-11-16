FROM node:22.23.5-alpine

WORKDIR /app

COPY package*.json ./
# 如果是純靜態輸出 (output: export)，這裡可能要改用 nginx image
# 但如果你是用標準 Next.js server 模式，用下面這樣即可：

RUN npm install

COPY . .

# 打包
# 設定（含 NEXTAUTH_SECRET）全部在執行時由 compose 的 environment 提供，不寫進 image：
# 不要在這裡加 ARG/ENV 傳 secret，值會留在 docker history 與 image 設定裡。
# build 時沒有這些值，所以跳過 environment.ts 的檢查；容器執行時仍會檢查。
RUN SKIP_ENV_VALIDATION=1 npm run build

# 開放 Port (容器內部通常用 3000)
EXPOSE 3000

# 啟動
CMD ["npm", "start"]
