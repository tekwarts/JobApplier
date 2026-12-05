// The Chrome Web Store link, set once here when the listing is live (same value as extension/config.js storeUrl).
const STORE_URL = 'https://chromewebstore.google.com/';
for (const a of document.querySelectorAll('[data-store]')) { a.href = STORE_URL; a.target = '_blank'; a.rel = 'noopener'; }
for (const y of document.querySelectorAll('[data-year]')) y.textContent = new Date().getFullYear();
