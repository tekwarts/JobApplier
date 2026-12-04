// The dock on job pages: one classic script (content scripts can't load modules) that sets globalThis.ApplyKitCapsule.
// Its Tailwind CSS is inlined and adopted into the dock's shadow root, so nothing leaks into the employer's page.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
export default defineConfig({
  root: __dirname,
  plugins: [react()],
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    outDir: resolve(__dirname, '../extension'), emptyOutDir: false, sourcemap: false, copyPublicDir: false,
    lib: { entry: resolve(__dirname, 'src/dock/index.jsx'), formats: ['iife'], name: 'ApplyKitDockBundle', fileName: () => 'dock.js' },
  },
});
