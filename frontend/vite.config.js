import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vercel sets VERCEL=1 during its build. Keep the default build targeted at
// Django's static directory for local integration.
const isVercelBuild = process.env.VERCEL === '1' || process.env.VERCEL === 'true';

export default defineConfig({
  plugins: [react()],
  publicDir: isVercelBuild ? 'public' : false,
  base: isVercelBuild ? '/' : '/static/',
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
