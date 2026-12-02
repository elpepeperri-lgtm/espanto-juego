"""Servidor local de desarrollo: sirve el juego y permite guardar (PUT) archivos
convertidos solo dentro de assets/ (lo usa tools/convertir.html)."""
import http.server, os, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
ASSETS = os.path.join(ROOT, 'assets')

class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()
    def do_PUT(self):
        rel = self.path.split('?')[0].lstrip('/')
        dest = os.path.abspath(os.path.join(ROOT, rel))
        if not dest.startswith(ASSETS + os.sep):
            self.send_error(403, 'solo assets/'); return
        n = int(self.headers.get('Content-Length', 0))
        data = self.rfile.read(n)
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        with open(dest, 'wb') as f: f.write(data)
        self.send_response(200); self.end_headers(); self.wfile.write(b'ok')
        print('guardado', rel, len(data))

if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    http.server.ThreadingHTTPServer(('127.0.0.1', port), H).serve_forever()
