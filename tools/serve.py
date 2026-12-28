#!/usr/bin/env python3
"""Локальний сервер гри: python3 tools/serve.py [порт] [--lan]

Звичайний http.server не каже браузеру перевіряти файли, тож після оновлення той змішує старі модулі
з новими й гра не запускається. Тут кожен файл перевіряється, а модулі мають версію в адресі.
Збережений прогрес це не чіпає. --lan відкриває гру іншим пристроям у мережі.
"""
import json, re, sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

WEB = Path(__file__).resolve().parent.parent / 'web'


def page(file):
    """HTML, у якому кожен модуль js/*.js має адресу з часом зміни файлу."""
    ver = {f'js/{f.name}': f'js/{f.name}?v={f.stat().st_mtime_ns}' for f in sorted((WEB / 'js').glob('*.js'))}
    html = file.read_text('utf-8')

    def remap(m):
        data = json.loads(m[2]); data.setdefault('imports', {}).update({f'./{k}': f'./{v}' for k, v in ver.items()})
        return m[1] + json.dumps(data) + m[3]
    html = re.sub(r'(<script type="importmap">)(.*?)(</script>)', remap, html, count=1, flags=re.S)
    return re.sub(r'src="(js/[\w-]+\.js)"', lambda m: f'src="{ver.get(m[1], m[1])}"', html).encode('utf-8')


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache'); super().end_headers()

    def do_GET(self):
        path = self.path.split('?')[0]; file = WEB / ('index.html' if path == '/' else path.lstrip('/'))
        if file.parent != WEB or file.suffix != '.html' or not file.is_file(): return super().do_GET()
        body = page(file); self.send_response(200)
        for k, v in (('Content-Type', 'text/html; charset=utf-8'), ('Content-Length', str(len(body))), ('Clear-Site-Data', '"cache"')): self.send_header(k, v)
        self.end_headers(); self.wfile.write(body)

    def log_message(self, *a): pass


if __name__ == '__main__':
    port = next((int(a) for a in sys.argv[1:] if a.isdigit()), 8123); lan = '--lan' in sys.argv
    srv = ThreadingHTTPServer(('0.0.0.0' if lan else '127.0.0.1', port), partial(Handler, directory=str(WEB)))
    print(f'LUMI: http://localhost:{port}' + ('  (і з інших пристроїв у мережі)' if lan else ''), flush=True)
    try: srv.serve_forever()
    except KeyboardInterrupt: pass
