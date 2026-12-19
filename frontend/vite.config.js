import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Vite 开发服务器配置
// 关键：把前端的 /api 和 /uploads 请求代理到后端（Go/Gin，监听 8080），
// 这样浏览器侧始终请求同源地址，既不触发 CORS，也不用在代码里写死后端地址。
// 生产环境部署时，由 Nginx 负责同样的转发规则。
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8080',
        changeOrigin: true
      },
      // 后端静态上传目录（M3 图片上传会用到）一并代理
      '/uploads': {
        target: 'http://127.0.0.1:8080',
        changeOrigin: true
      }
    }
  }
})
