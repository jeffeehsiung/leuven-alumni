import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// allowedHosts: true —— 允许通过隧道域名（localhost.run / trycloudflare）访问预览
export default defineConfig({
  plugins: [react()],
  base: './',
  server: { port: 5273, strictPort: false, host: true, allowedHosts: true },
  preview: { port: 4173, strictPort: true, host: true, allowedHosts: true },
  build: { outDir: 'dist', sourcemap: false },
})
