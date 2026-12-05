import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// host: true открывает сайт для других устройств в сети (например, для телефона по Wi-Fi)
export default defineConfig({ plugins: [react()], server: { host: true } })
