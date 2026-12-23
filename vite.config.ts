import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

const apiOrigin = process.env.RUEGE_PREVIEW_API_PORT
  ? `http://127.0.0.1:${process.env.RUEGE_PREVIEW_API_PORT}`
  : 'http://localhost:3000';

export default defineConfig({
  root: 'client',
  publicDir: false,
  plugins: [react()],
  resolve: {
    alias: [
      { find: '@', replacement: path.resolve(__dirname, 'client/src') },
      { find: /^\/shared\//, replacement: `${path.resolve(__dirname, 'shared')}/` },
      { find: '/vendor/marked.js', replacement: path.resolve(__dirname, 'node_modules/marked/lib/marked.esm.js') },
      { find: '/vendor/purify.js', replacement: path.resolve(__dirname, 'node_modules/dompurify/dist/purify.es.mjs') },
      { find: '/vendor/katex.mjs', replacement: path.resolve(__dirname, 'node_modules/katex/dist/katex.mjs') },
    ],
  },
  server: {
    port: 5173,
    proxy: {
      '/api': apiOrigin,
      '/vendor': apiOrigin,
      '/shared': apiOrigin,
      '/avatars': apiOrigin,
      '/fonts': apiOrigin,
      '/favicon.svg': apiOrigin,
      '/logo.png': apiOrigin,
    },
  },
  build: {
    outDir: '../dist/client',
    emptyOutDir: true,
    sourcemap: false,
  },
});
