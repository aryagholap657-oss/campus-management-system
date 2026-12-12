import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vercel sets VERCEL=1 during its build. Keep production builds targeted at
// Django's static directory for local integration. Vite serves public assets
// during development so the same brand files preview correctly outside Django.
const isVercelBuild = process.env.VERCEL === '1' || process.env.VERCEL === 'true';
const isViteDevServer = process.env.NODE_ENV === 'development';

export default defineConfig({
  plugins: [react()],
  publicDir: isVercelBuild || isViteDevServer ? 'public' : false,
  base: isVercelBuild || isViteDevServer ? '/' : '/static/main/react/',
  build: {
    outDir: isVercelBuild ? 'dist' : '../main/static/main/react',
    emptyOutDir: isVercelBuild,
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        entryFileNames: 'app.js',
        chunkFileNames: '[name].js',
        assetFileNames: (asset) => asset.name?.endsWith('.css') ? 'app.css' : '[name][extname]',
      },
    },
  },
  server: { proxy: { '/api': 'http://127.0.0.1:8000' } },
});
