import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base './' lets the built site run from any folder (GitHub Pages project sites included); routing uses #/ hashes.
export default defineConfig({
  base: './',
  plugins: [react()],
})
