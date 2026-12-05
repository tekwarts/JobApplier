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

const stage = join(root, 'dist', `jobfiller-${env}`);
rmSync(stage, { recursive: true, force: true });
mkdirSync(stage, { recursive: true });
cpSync(join(root, 'extension'), stage, { recursive: true, filter: src => !/(^|\/)\.DS_Store$|\.map$/.test(src) });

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
const cfgOut = readFileSync(join(stage, 'config.js'), 'utf8');
if (/example-ref|preview-only/.test(cfgOut)) fail('config.js still has placeholder backend values.');

const zip = join(root, 'dist', `jobfiller-${manifest.version}-${env}.zip`);
rmSync(zip, { force: true });
execSync(`zip -qr -X "${zip}" .`, { cwd: stage });
const kb = Math.round(statSync(zip).size / 1024);
console.log(`\n✓ ${relative(root, zip)} (${kb} KB) · backend ${cfgOut.match(/supabaseUrl: '([^']*)'/)[1]}`);
