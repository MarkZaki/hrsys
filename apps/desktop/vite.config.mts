import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'node:url';

const configDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  // Keep Vite's optimizer cache out of node_modules so Windows file locks from
  // editors, scanners, or other Vite runs cannot block dependency updates.
  cacheDir: process.env.VITE_CACHE_DIR || path.resolve(configDir, '../../.dev/vite-cache'),
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(configDir, 'src'),
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    allowedHosts: true,
    proxy: {
      // Keep API traffic under /api so reloads on routes such as /branches
      // fall through to the SPA instead of being sent to Fastify.
      '/api': {
        target: process.env.VITE_API_URL || 'http://localhost:3000',
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
  optimizeDeps: {
    // Keep automatic discovery enabled for CommonJS interop; explicitly seed
    // the styling stack so its nested helpers are optimized on the first run.
    include: [
      '@emotion/react',
      '@emotion/styled',
      '@emotion/cache',
      '@mui/material',
      '@mui/stylis-plugin-rtl',
      'cssjanus',
      'html-parse-stringify',
      'hoist-non-react-statics',
      'i18next',
      'react-i18next',
      'void-elements',
    ],
  },
});
