"""Знімки прототипу стилю. python3 tools/lab-shots.py <тека> [ракурс:світло:рух ...]"""
import sys,os,glob,http.server,threading,functools
from playwright.sync_api import sync_playwright
out=sys.argv[1]; os.makedirs(out,exist_ok=True); web=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'web'); L=sys.argv[2:] or ['valley:morning:stand','hero:morning:stand','back:morning:stand','trees:morning:stand','house:sunset:stand','pond:morning:stand','valley:sunset:stand','valley:night:stand','hero:morning:fly','hero:morning:run']
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=web)); threading.Thread(target=s.serve_forever,daemon=True).start(); bad=[]
ff=sorted(glob.glob(os.path.expanduser('~/Library/Caches/ms-playwright/firefox-*/firefox/Nightly.app/Contents/MacOS/firefox')))[-1]
with sync_playwright() as p:
    b=p.firefox.launch(executable_path=ff,headless=True); g=b.new_page(viewport={'width':1280,'height':720}); g.on('pageerror',lambda e:bad.append(str(e)[:400])); g.on('console',lambda m:(m.type=='error' or 'ERROR' in m.text) and bad.append(m.text[:700]))
    g.goto(f"http://127.0.0.1:{s.server_port}/lab.html?clean&q={os.environ.get('Q','high')}{os.environ.get('ARGS','')}")
    try:
        for _ in range(80):
            if bad: raise RuntimeError
            if g.evaluate('!!window.__lab'): break
            g.wait_for_timeout(500)
        else: raise RuntimeError
    except Exception as e: print('не запустилось',bad[:3]); b.close(); sys.exit(1)
    for k in L:
        c,l,a=k.split(':'); g.evaluate("([c,l,a])=>{const L=__lab;L.hold(true);L.state.act=a;L.shot(c);L.setLight(l);L.run(2.2);L.draw()}",[c,l,a]); g.wait_for_timeout(250); g.screenshot(path=f'{out}/{c}-{l}-{a}.jpg',type='jpeg',quality=90)
    print(g.evaluate('JSON.stringify(__lab.info())')); b.close()
print('помилки',bad[:4] or 'немає'); sys.exit(bool(bad))
