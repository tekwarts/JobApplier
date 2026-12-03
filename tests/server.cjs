const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  const file = path.resolve(root, '.' + (pathname === '/' ? '/tests/browser.html' : pathname));
  if (!file.startsWith(root + path.sep) || !['.html', '.js', '.css'].includes(path.extname(file))) { res.writeHead(404).end(); return; }
  fs.readFile(file, (error, content) => {
    if (error) { res.writeHead(404).end(); return; }
    if (pathname === '/extension/options.html') content = content.toString().replace('<script src="profile-model.js">', '<script src="/tests/preview-chrome.js"></script><script src="profile-model.js">');
    res.setHeader('Content-Type', types[path.extname(file)]); res.end(content);
  });
}).listen(4173, '127.0.0.1', () => console.log('Test fixture: http://127.0.0.1:4173 · UI preview: /extension/options.html'));
