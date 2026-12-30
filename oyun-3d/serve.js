// Kampüs Patileri 3D & Kampüs Patileri — Yerel Birleşik HTTP Sunucusu
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = parseInt(process.env.PORT || '4173', 10);
const ROOT_3D = __dirname;
const ROOT_APP = path.resolve(__dirname, '..', 'kampus-kedileri');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.hdr': 'application/octet-stream',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.ktx2': 'application/octet-stream',
  '.wasm': 'application/wasm'
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  let base = ROOT_3D;
  let rel = urlPath;
  if (urlPath === '/kampus-patileri' || urlPath.startsWith('/kampus-patileri/')) {
    if (urlPath === '/kampus-patileri') {
      res.writeHead(302, { Location: '/kampus-patileri/' });
      res.end(); return;
    }
    base = ROOT_APP;
    rel = urlPath.slice('/kampus-patileri'.length);
  }
  const safePath = path.normalize(rel).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(base, safePath === path.sep || safePath === '' ? 'index.html' : safePath);
  if (!filePath.startsWith(base) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Kampus Patileri 3D: http://127.0.0.1:${PORT}`);
  console.log(`Kampus Patileri App: http://127.0.0.1:${PORT}/kampus-patileri/`);
});
