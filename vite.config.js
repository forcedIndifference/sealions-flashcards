import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: './',
  preview: {
    allowedHosts: ['public-planes-design.loca.lt'],
  },
})
