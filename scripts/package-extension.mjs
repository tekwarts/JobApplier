#!/usr/bin/env node
// Builds the Chrome Web Store upload: dist/jobfiller-<version>-<env>.zip.
//
//   node scripts/package-extension.mjs            # dev  → extension/config.js as it is (Supabase jobfiller-dev)
//   node scripts/package-extension.mjs --env prod # prod → backend settings from deploy/prod.json
//
// deploy/<env>.json holds only public values: { "supabaseUrl": "...", "supabaseAnonKey": "sb_publishable_..." }.
// Secret keys (Stripe, OpenAI, service role) never go in the extension; they live in Supabase function secrets.
// Steps: build the React UI, run the tests and the extension check, copy extension/ to a staging folder with the
// chosen config.js, refuse anything that looks like a secret, then zip it.
import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const env = process.argv.includes('--env') ? process.argv[process.argv.indexOf('--env') + 1] : 'dev';
const run = cmd => execSync(cmd, { cwd: root, stdio: 'inherit' });
const fail = msg => { console.error(`\n✗ ${msg}`); process.exit(1); };

const manifest = JSON.parse(readFileSync(join(root, 'extension/manifest.json'), 'utf8'));
console.log(`Packaging JobFiller ${manifest.version} (${env})`);

run('npm run build');
run('npm test --silent');
run('node tests/check.cjs');

// Only the newest upload stays in dist/, so an old zip can't be uploaded by mistake.
mkdirSync(join(root, 'dist'), { recursive: true });
for (const name of readdirSync(join(root, 'dist'))) rmSync(join(root, 'dist', name), { recursive: true, force: true });
const stage = join(root, 'dist', `jobfiller-${env}`);
mkdirSync(stage, { recursive: true });
// Not shipped: the pre-React options page (replaced by app/window.html; nothing links to it, its tests still run from
// extension/), the source SVG of the icons, and editor/OS leftovers.
const LEGACY = new Set(['options.html', 'options.js', 'profile-page.js', 'styles.css', 'nav.js', 'tabs.js', 'history-editor.js',
  'answers-editor.js', 'languages-editor.js', 'metadata-editor.js', 'icons/icon.svg']);
cpSync(join(root, 'extension'), stage, { recursive: true, filter: src => {
  const rel = relative(join(root, 'extension'), src);
  return !LEGACY.has(rel) && !/(^|\/)\.DS_Store$|\.map$/.test(src);
} });

// Store builds only accept messages from the live website (localhost is for developing the website).
if (env !== 'dev') {
  const path = join(stage, 'manifest.json'), m = JSON.parse(readFileSync(path, 'utf8'));
  m.externally_connectable.matches = m.externally_connectable.matches.filter(u => !u.includes('localhost'));
  writeFileSync(path, JSON.stringify(m, null, 2) + '\n');
}

// Backend settings for this build.
if (env !== 'dev') {
  const file = join(root, 'deploy', `${env}.json`);
  if (!existsSync(file)) fail(`deploy/${env}.json is missing (see docs/launch-checklist.md).`);
  const cfg = JSON.parse(readFileSync(file, 'utf8'));
  if (!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(cfg.supabaseUrl || '')) fail(`deploy/${env}.json: supabaseUrl must be https://<project-ref>.supabase.co`);
  if (!/^(sb_publishable_|eyJ)/.test(cfg.supabaseAnonKey || '')) fail(`deploy/${env}.json: supabaseAnonKey must be the publishable (anon) key`);
  const path = join(stage, 'config.js');
  let js = readFileSync(path, 'utf8');
  js = js.replace(/supabaseUrl: '[^']*'/, `supabaseUrl: '${cfg.supabaseUrl}'`).replace(/supabaseAnonKey: '[^']*'/, `supabaseAnonKey: '${cfg.supabaseAnonKey}'`);
  if (cfg.storeUrl) js = js.replace(/storeUrl: '[^']*'/, `storeUrl: '${cfg.storeUrl}'`);
  // The API address always comes from deploy/<env>.json (empty: the Supabase Edge Functions), never from the dev config.
  if (cfg.apiUrl && !/^https:\/\/[a-z0-9.-]+\.run\.app$/.test(cfg.apiUrl)) fail(`deploy/${env}.json: apiUrl must be the Cloud Run https://….run.app address`);
  js = js.replace(/apiUrl: '[^']*'/, `apiUrl: '${cfg.apiUrl || ''}'`);
  writeFileSync(path, js);
}

// Nothing secret may ship in the extension.
const SECRET = /\b(sk_(live|test)_[A-Za-z0-9]{10,}|rk_(live|test)_[A-Za-z0-9]{10,}|whsec_[A-Za-z0-9]{10,}|sb_secret_[A-Za-z0-9_-]{10,}|sk-[A-Za-z0-9_-]{30,}|service_role)\b/;
const walk = dir => readdirSync(dir).flatMap(n => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
for (const file of walk(stage)) {
  if (/\.(png|pdf|woff2?|bcmap|pfb)$/i.test(file) || file.includes('/vendor/')) continue;
  const hit = readFileSync(file, 'utf8').match(SECRET);
  if (hit) fail(`${relative(stage, file)} contains something that looks like a secret (${hit[1].slice(0, 12)}…). Not packaging.`);
}
// Every page, script and icon the package refers to must be in it (catches a shipped file that still needs a legacy one).
const shipped = new Set(walk(stage).map(f => relative(stage, f)));
const need = (from, ref) => { const p = join(from, ref).replace(/^\.\//, ''); if (!shipped.has(p)) fail(`${from || '.'}: refers to ${ref}, which is not in the package.`); };
const shippedManifest = JSON.parse(readFileSync(join(stage, 'manifest.json'), 'utf8'));
for (const ref of [shippedManifest.background.service_worker, shippedManifest.options_page, shippedManifest.side_panel?.default_path,
  ...Object.values(shippedManifest.icons), ...Object.values(shippedManifest.action?.default_icon || {})].filter(Boolean)) need('', ref);
for (const file of [...shipped].filter(f => f.endsWith('.html'))) {
  const dir = file.includes('/') ? file.slice(0, file.lastIndexOf('/')) : '';
  for (const [, ref] of readFileSync(join(stage, file), 'utf8').matchAll(/(?:src|href)="([^"#?:]+\.(?:js|css|html))"/g)) need(ref.startsWith('/') ? '' : dir, ref.replace(/^\//, ''));
}
const bg = readFileSync(join(stage, shippedManifest.background.service_worker), 'utf8');
for (const [, list] of bg.matchAll(/importScripts\(([^)]*)\)/g)) for (const [, ref] of list.matchAll(/'([^']+)'/g)) need('', ref);
for (const [, list] of bg.matchAll(/files:\s*\[([^\]]*)\]/g)) for (const [, ref] of list.matchAll(/'([^']+\.js)'/g)) need('', ref);

const cfgOut = readFileSync(join(stage, 'config.js'), 'utf8');
if (/example-ref|preview-only/.test(cfgOut)) fail('config.js still has placeholder backend values.');

const zip = join(root, 'dist', `jobfiller-${manifest.version}-${env}.zip`);
rmSync(zip, { force: true });
execSync(`zip -qr -X "${zip}" .`, { cwd: stage });
const kb = Math.round(statSync(zip).size / 1024);
console.log(`\n✓ ${relative(root, zip)} (${kb} KB) · backend ${cfgOut.match(/supabaseUrl: '([^']*)'/)[1]}`);
