import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiUrl = process.env.VITE_API_URL || env.VITE_API_URL
  const googleClientId = process.env.VITE_GOOGLE_CLIENT_ID || env.VITE_GOOGLE_CLIENT_ID

  if (mode === 'production' && (!apiUrl?.trim() || !googleClientId?.trim())) {
    throw new Error('VITE_API_URL e VITE_GOOGLE_CLIENT_ID são obrigatórias para o build de produção.')
  }

  return {
    plugins: [tailwindcss(), react()],
    resolve: { alias: { '@': path.resolve(process.cwd(), 'src') } },
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: 'http://localhost:7000',
          changeOrigin: true,
          secure: false,
        }
      }
    }
  }
})
