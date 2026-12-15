/**
 * Third independent regression pass: inspect the production export and serve its
 * real static routes over HTTP. Run after `npm run build:web`.
 */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
const html = await readFile(path.join(root, 'index.html'), 'utf8');
const mainJsPath = html.match(/src="(\/_expo\/static\/js\/web\/[^\"]+\.js)"/)?.[1];
assert.ok(mainJsPath, 'production HTML has no main web bundle');
assert.match(html, /<html lang="fa">/, 'web output language is not Persian');
assert.match(html, /rel="manifest" href="\/manifest\.webmanifest"/, 'PWA manifest missing');
assert.match(html, /@font-face[^}]+Vazirmatn/, 'self-hosted Persian font-face missing');
assert.ok(html.includes('font-family: BNazanin; src: url(/fonts/BNazanin.woff2)'), 'B Nazanin web font registration missing');
assert.ok(html.includes('font-family: BTitr; src: url(/fonts/BTitr.woff2)'), 'B Titr web font registration missing');

const bundle = await readFile(path.join(root, mainJsPath.slice(1)), 'utf8');
assert.ok(bundle.includes('submitBehavior'), 'composer Enter-submit support was not bundled');
assert.ok(bundle.includes('StorageAccessFramework'), 'native image-save support was not bundled');
assert.ok(bundle.includes('setImageAsync'), 'image clipboard support was not bundled');
assert.ok(bundle.includes('transferVisual'), 'visual export flow was not bundled');

const mime = (file) => file.endsWith('.js') ? 'text/javascript; charset=utf-8'
  : file.endsWith('.json') || file.endsWith('.webmanifest') ? 'application/json; charset=utf-8'
    : file.endsWith('.woff2') ? 'font/woff2'
      : file.endsWith('.png') ? 'image/png' : 'text/html; charset=utf-8';
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    const pathname = decodeURIComponent(url.pathname);
    const requested = pathname === '/' ? '/index.html' : pathname;
    const file = path.resolve(root, `.${requested}`);
    if (!file.startsWith(`${root}${path.sep}`) && file !== path.join(root, 'index.html')) {
      res.writeHead(403); res.end('Forbidden'); return;
    }
    const info = await stat(file);
    if (!info.isFile()) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'content-type': mime(file), 'cache-control': 'no-store' });
    res.end(await readFile(file));
  } catch {
    res.writeHead(404); res.end('Not found');
  }
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
try {
  const address = server.address();
  const base = `http://127.0.0.1:${address.port}`;
  const paths = [
    '/',
    '/version.json',
    '/manifest.webmanifest',
    '/sw.js',
    '/fonts/Vazirmatn.woff2',
    '/fonts/BNazanin.woff2',
    '/fonts/BTitr.woff2',
    mainJsPath,
  ];
  for (const route of paths) {
    const response = await fetch(`${base}${route}`);
    assert.equal(response.status, 200, `${route} returned HTTP ${response.status}`);
    assert.ok(Number(response.headers.get('content-length') || 0) >= 0);
    const body = await response.arrayBuffer();
    assert.ok(body.byteLength > 0, `${route} was empty`);
  }
  const blocked = await fetch(`${base}/../package.json`);
  assert.notEqual(blocked.status, 200, 'static server exposed a file outside dist');
  console.log(`HTTP production smoke: ${paths.length + 1}/${paths.length + 1} checks passed`);
} finally {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}
