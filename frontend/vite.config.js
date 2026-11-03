import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // 개발 중에 화면(5173)에서 /api 로 시작하는 요청을 보내면 서버(8080)로 넘겨 줍니다
  server: {
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
})