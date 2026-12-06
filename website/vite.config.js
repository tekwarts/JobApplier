// The JobFiller website: one HTML page per URL (no client-side router), so any static host serves
// /privacy.html, /terms.html, /thanks.html and /account.html directly; the extension and Stripe link to those.
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const pages = ['index', 'privacy', 'terms', 'thanks', 'account', 'welcome', 'about', 'careers', 'contact'];
export default defineConfig({
  plugins: [react()],
  build: { outDir: 'dist', rollupOptions: { input: Object.fromEntries(pages.map(p => [p, resolve(import.meta.dirname, `${p}.html`)])) } },
});
