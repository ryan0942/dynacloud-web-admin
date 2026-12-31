import type { NextConfig } from 'next'

// 圖片最佳化（/_next/image）不用登入就能呼叫，所以只放行我們自己的 bucket。
// 不能放行整個 storage.googleapis.com：任何人都能建 bucket 放惡意圖片，讓後台掛掉
// （根目錄 security-updates.md #10）。staging 和 production 用同一個 image，兩個都要列。
const IMAGE_BUCKETS = ['dynacloud-images-prod', 'dynacloud-images-staging']

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      bodySizeLimit: '21mb'
    }
  },
  images: {
    remotePatterns: IMAGE_BUCKETS.map((bucket) => ({
      protocol: 'https',
      hostname: 'storage.googleapis.com',
      port: '',
      pathname: `/${bucket}/**`,
      search: ''
    }))
  },
  output: 'standalone',
  webpack(config) {
    config.module.rules.push({
      test: /\.svg$/,
      use: ['@svgr/webpack']
    })
    return config
  }
}

export default nextConfig
