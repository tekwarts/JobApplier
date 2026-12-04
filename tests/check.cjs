const { readdirSync, readFileSync, existsSync } = require('node:fs');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const root = path.resolve(__dirname, '..', 'extension');
for (const file of readdirSync(root).filter(name => name.endsWith('.js'))) {
  const result = spawnSync(process.execPath, ['--check', path.join(root, file)], { stdio: 'inherit' });
  if (result.status !== 0) process.exit(1);
}
const manifest = JSON.parse(readFileSync(path.join(root, 'manifest.json'), 'utf8'));
for (const file of [manifest.background.service_worker, manifest.action.default_popup, manifest.options_page, manifest.side_panel.default_path].filter(Boolean)) if (!existsSync(path.join(root, file))) throw new Error(`Missing manifest entry ${file}`);
for (const file of readdirSync(root).filter(name => name.endsWith('.html'))) {
  const html = readFileSync(path.join(root, file), 'utf8');
  for (const match of html.matchAll(/(?:src|href)="([^"#:]+\.(?:js|css))"/g)) if (!existsSync(path.join(root, match[1]))) throw new Error(`Missing asset ${match[1]} in ${file}`);
}
console.log('All extension scripts, manifest entries, and HTML assets checked.');
for(const file of ['vendor/pdfjs/pdf.mjs','vendor/pdfjs/pdf.worker.mjs','vendor/pdfjs/LICENSE'])if(!existsSync(path.join(root,file)))throw Error('Missing bundled PDF asset '+file);
// The dock is built from ui/src (React); its sources are checked, not the minified bundle (which carries React's own warning text).
for(const file of ['../ui/src/dock/index.jsx','../ui/src/dock/Dock.jsx','background.js','auto-bootstrap.js','upload-manager.js','form-engine.js','content.js']){
 const source=readFileSync(path.join(root,file),'utf8');
 if(/\.(?:requestSubmit|submit)\s*\(/.test(source))throw Error('Automatic submission call found in '+file);
}
console.log('Bundled PDF assets and absence of direct submission calls checked.');
