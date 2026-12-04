import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type ProxyOptions } from 'vite'

const broker = 'https://localhost:8443'

// The backends use self-signed certificates and send no CORS headers, so the UI reaches them through this proxy.
const proxy: Record<string, ProxyOptions> = {
  '/api': { target: 'https://localhost:9443', secure: false },
  '/oauth': { target: broker, secure: false, rewrite: (path) => path.replace(/^\/oauth/, '') },
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: { port: 8080, strictPort: true, proxy },
  preview: { port: 8080, strictPort: true, proxy },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
