import react from '@vitejs/plugin-react'
import { defineConfig, type ProxyOptions } from 'vite'

const target = 'http://127.0.0.1:4390'
const studio: ProxyOptions = {
  target,
  changeOrigin: true,
  configure(proxy) {
    proxy.on('proxyReq', (outgoing, incoming) => {
      if (incoming.headers.host === '127.0.0.1:5173' && incoming.headers.origin === 'http://127.0.0.1:5173') {
        outgoing.setHeader('Origin', target)
      }
    })
  },
}

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    cors: false,
    proxy: { '/api': studio, '/mcp': studio, '/openapi.json': studio },
  },
})
