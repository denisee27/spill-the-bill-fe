import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const API = process.env.VITE_DEV_API_TARGET || 'http://localhost:3001';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': { target: API, changeOrigin: true, secure: false },
      '/uploads': { target: API, changeOrigin: true, secure: false },
      '/socket.io': { target: API, changeOrigin: true, ws: true },
    },
  },
  build: {
    chunkSizeWarningLimit: 900,
    // .vite/manifest.json lets the backend add <link rel="modulepreload"> for the page's own
    // chunk to the first HTML response, so it downloads alongside the main bundle.
    manifest: true,
    rollupOptions: {
      output: {
        // All icons in one small file instead of one request per icon per page.
        manualChunks: (id) => (id.includes('/node_modules/lucide-react/') ? 'icons' : undefined),
      },
    },
  },
});
