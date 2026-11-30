import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// Static demo build for GitHub Pages, served from /mawid-booking-sample/
const shim = (f: string) => path.resolve(__dirname, 'src/shims', f);
export default defineConfig({
  base: '/mawid-booking-sample/',
  plugins: [react()],
  define: { 'process.env': '{}', 'process.argv': '[]', 'process.cwd': 'String' },
  resolve: {
    alias: [
      { find: 'express', replacement: shim('express.ts') },
      { find: 'cors', replacement: shim('cors.ts') },
      { find: 'better-sqlite3', replacement: shim('better-sqlite3.ts') },
      { find: 'jsonwebtoken', replacement: shim('jsonwebtoken.ts') },
      { find: 'node:crypto', replacement: shim('crypto.ts') },
      { find: 'node:fs', replacement: shim('fs.ts') },
      { find: 'node:path', replacement: shim('path.ts') },
      { find: '@/backend-entry', replacement: path.resolve(__dirname, 'src/backend-entry.ts') },
      { find: '@', replacement: path.resolve(__dirname, 'src') },
    ],
  },
  build: { target: 'es2022', outDir: 'dist', emptyOutDir: true },
  test: { environment: 'jsdom', globals: true },
});
