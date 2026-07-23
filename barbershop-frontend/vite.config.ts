import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiUrl = process.env.VITE_API_URL || env.VITE_API_URL

  if (mode === 'production' && !apiUrl?.trim()) {
    throw new Error('VITE_API_URL é obrigatória para o build de produção.')
  }

  return {
    plugins: [tailwindcss(), react()],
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
