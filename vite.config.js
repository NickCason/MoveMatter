import { defineConfig } from 'vite'
export default defineConfig({ base: './', server: { hmr: !process.env.CI }, build: { target: 'es2022', assetsInlineLimit: 0 } })
