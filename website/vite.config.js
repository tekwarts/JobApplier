// The JobFiller website: one HTML page per URL (no client-side router), so any static host serves
// /privacy.html, /terms.html, /thanks.html and /account.html directly; the extension and Stripe link to those.
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const pages = ['index', 'privacy', 'terms', 'thanks', 'account', 'welcome', 'about', 'careers', 'contact', 'admin'];
export default defineConfig({
  plugins: [react()],
  // The admin question lab runs the extension's own question engine (../extension).
  server: { fs: { allow: ['..'] } },
  build: { outDir: 'dist', rollupOptions: { input: Object.fromEntries(pages.map(p => [p, resolve(import.meta.dirname, `${p}.html`)])) } },
});
