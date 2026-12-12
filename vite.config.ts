import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// `npm run build` -> normal multi-file build in dist/
// `npm run build:single` -> one self-contained dist-single/index.html (used for the hosted demo)
// `npm run build:android-web` -> tenant app only (VITE_TARGET=android from .env.android) in dist-android/, wrapped by Capacitor
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), ...(mode === 'single' ? [viteSingleFile()] : [])],
  base: './',
  build: { outDir: mode === 'single' ? 'dist-single' : mode === 'android' ? 'dist-android' : 'dist', chunkSizeWarningLimit: 2000 },
}))
