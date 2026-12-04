// Extension pages (window, side panel): React + Tailwind, built into extension/app/ with relative paths (MV3 has no server).
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
const pages = Object.fromEntries(['window', 'panel'].filter(n => existsSync(resolve(__dirname, n + '.html'))).map(n => [n, resolve(__dirname, n + '.html')]));
export default defineConfig({
  root: __dirname,
  base: './',
  plugins: [react()],
  build: {
    outDir: resolve(__dirname, '../extension/app'), emptyOutDir: true, sourcemap: false, modulePreload: false,
    rollupOptions: { input: pages },
  },
});
