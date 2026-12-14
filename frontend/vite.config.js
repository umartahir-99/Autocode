import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: './',
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    cors: false,
    hmr: false,
    ws: false,
  },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'offline-shell',
      apply: 'build',
      // A local file can load classic scripts without a module server.
      transformIndexHtml(html) {
        return html.replace('type="module"', 'defer').replaceAll(' crossorigin', '')
      },
    },
  ],
  build: {
    modulePreload: false,
    cssCodeSplit: false,
    rolldownOptions: {
      output: { format: 'iife' },
      // The offline page uses one classic script. Router helpers cannot rely on ESM metadata.
      transform: {
        define: {
          'import.meta.url': 'document.baseURI',
          'import.meta.resolve': 'undefined',
          'import.meta.hot': 'undefined',
        },
      },
    },
  },
})
