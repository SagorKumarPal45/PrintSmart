import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  worker: {
    format: 'es',
  },
  server: {
    port: 5173,
    allowedHosts: ['pdf.innospherebd.com', 'localhost', '127.0.0.1'],
    proxy: {
      '/api': {
        target: 'http://localhost:5788',
        changeOrigin: true,
      },
    },
  },
  preview: {
    port: 5788,
    allowedHosts: ['pdf.innospherebd.com', 'localhost', '127.0.0.1'],
  },
  build: {
    target: 'es2022',
    sourcemap: false,
  },
});
