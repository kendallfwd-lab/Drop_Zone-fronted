import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api/auth': {
        target: 'http://127.0.0.1:4000',
        changeOrigin: true,
      },
      '/api/admin': {
        target: 'http://127.0.0.1:4000',
        changeOrigin: true,
      },
      '/api/privacy': {
        target: 'http://127.0.0.1:4000',
        changeOrigin: true,
      },
      '/api/store': {
        target: 'http://127.0.0.1:4000',
        changeOrigin: true,
      },
      '/api/promotions': {
        target: 'http://127.0.0.1:4000',
        changeOrigin: true,
      },
      '/api/catalog': {
        target: 'http://127.0.0.1:4000',
        changeOrigin: true,
      },
      '/api': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.js'],
    include: ['src/**/*.{test,spec}.{js,jsx}'],
  },
});
