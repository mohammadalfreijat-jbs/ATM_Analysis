import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  // On GitHub Pages the repo is served at /ATM_Analysis/ — set base so all
  // asset URLs and import.meta.env.BASE_URL are prefixed correctly.
  // In dev mode (or when VITE_BASE is not set) fall back to '/' so the
  // local dev server keeps working as before.
  base: process.env.VITE_BASE || '/',
  plugins: [react(), tailwindcss()],
  build: {
    rolldownOptions: {
      // downshift@9 references @babel/runtime ESM helpers that rolldown cannot
      // resolve at build time — mark the whole namespace external so the
      // pre-bundled CJS copy (via optimizeDeps) is used instead.
      external: [/^@babel\/runtime\//],
    },
  },
  optimizeDeps: {
    include: ['downshift', '@babel/runtime'],
  },
  server: {
    port: 5173,
    proxy: {
      // Forward all /api/* requests to the Express backend during development
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
}));
