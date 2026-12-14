#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
سرور پیش‌نمایش معلم‌یار — جایگزین `python -m http.server` برای خروجی استاتیک PWA.

چرا لازم است؟
  • http.server نه SPA fallback دارد (رفتن به /calendar صفحهٔ سفید می‌دهد)
    و نه هدرهای لازم برای سرویس‌ورکر را می‌فرستد.
  • آیکون‌های فونت اکسپو از مسیر /assets/node_modules/... می‌آیند که روی Vercel
    با rewrite به /assets/fonts-expo/ می‌رود؛ محلی هم همان رفتار لازم است.
  • ملزومات PWA: manifest با MIME درست، sw.js بدون کش و با Service-Worker-Allowed،
    دارایی‌های تازه با no-store.

استفاده:
    python3 scripts/preview_server.py [--dir site] [--port 4180] [--host 0.0.0.0]
"""
import argparse
import http.server
import mimetypes
import os
import posixpath
import socketserver
import sys
import urllib.parse

mimetypes.add_type('application/manifest+json', '.webmanifest')
mimetypes.add_type('application/javascript', '.js')
mimetypes.add_type('image/png', '.png')
mimetypes.add_type('font/ttf', '.ttf')
mimetypes.add_type('font/woff2', '.woff2')

NO_STORE_TAIL = ('index.html', 'sw.js', 'manifest.webmanifest')
IMMUTABLE = ('/icons/v4/', '/_expo/static/')


class Handler(http.server.SimpleHTTPRequestHandler):
    server_version = 'MoallemyarPreview/1.0'
    protocol_version = 'HTTP/1.1'

    def translate_path(self, path):
        # مسیر امن و محدود به پوشهٔ خروجی
        path = urllib.parse.urlsplit(path).path
        path = urllib.parse.unquote(path)
        path = posixpath.normpath(path)
        parts = [p for p in path.split('/') if p and p not in ('.', '..')]
        full = os.path.join(self.server.root, *parts)
        return full

    def guess_type(self, path):
        base, ext = posixpath.splitext(path)
        if ext == '.webmanifest':
            return 'application/manifest+json; charset=utf-8'
        if ext == '.js':
            return 'application/javascript; charset=utf-8'
        if ext == '.json':
            return 'application/json; charset=utf-8'
        return super().guess_type(path) or 'application/octet-stream'

    def end_headers(self):
        p = urllib.parse.urlsplit(self.path).path
        if p == '/sw.js':
            self.send_header('Cache-Control', 'public, max-age=0, must-revalidate')
            self.send_header('Service-Worker-Allowed', '/')
        elif p in ('/', '/index.html') or p.endswith(NO_STORE_TAIL):
            self.send_header('Cache-Control', 'public, max-age=0, must-revalidate')
        elif p.startswith(IMMUTABLE):
            self.send_header('Cache-Control', 'public, max-age=31536000, immutable')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Access-Control-Allow-Origin', '*')
        super().end_headers()

    # ── rewrite فونت‌های اکسپو (مانند vercel.json) ───────────────────────────
    def _rewrite_fonts(self):
        p = urllib.parse.urlsplit(self.path).path
        if p.startswith('/assets/node_modules/'):
            return '/assets/fonts-expo/' + p[len('/assets/node_modules/'):]
        return None

    def do_GET(self):
        rw = self._rewrite_fonts()
        if rw and os.path.isfile(self.translate_path(rw)):
            self.path = rw
        target = self.translate_path(self.path)
        if not os.path.exists(target):
            # SPA fallback: مسیرهای بدون پسوند → index.html
            p = urllib.parse.urlsplit(self.path).path
            if '.' not in posixpath.basename(p):
                self.path = '/index.html'
        return super().do_GET()

    def do_HEAD(self):
        return self.do_GET()

    def log_message(self, fmt, *args):
        sys.stderr.write('  %s\n' % (fmt % args))



class ThreadingServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dir', default='site')
    ap.add_argument('--port', type=int, default=4180)
    ap.add_argument('--host', default='0.0.0.0')
    a = ap.parse_args()

    root = os.path.abspath(a.dir)
    if not os.path.isfile(os.path.join(root, 'index.html')):
        sys.exit(f'✗ {root}/index.html پیدا نشد — اول «npm run build:web» را اجرا کن.')

    srv = ThreadingServer((a.host, a.port), Handler)
    srv.root = root
    print(f'معلم‌یار — پیش‌نمایش روی http://{a.host}:{a.port}  (پوشه: {root})', flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
