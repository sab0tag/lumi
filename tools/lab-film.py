"""Відео прототипу стилю: python3 tools/lab-film.py <файл.mp4> (FFMPEG=/шлях). Кадри рахуються покроково: справжньої швидкості відео не показує."""
import sys,os,glob,http.server,threading,functools,base64,subprocess
from playwright.sync_api import sync_playwright
out=sys.argv[1]; web=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'web'); bad=[]
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=web)); threading.Thread(target=s.serve_forever,daemon=True).start()
# секунди, ракурс, світло, рух, зміна камери за кадр
FILM=[(3.5,'valley','morning','stand','v.d-=.022;v.a+=.0012'),(3,'hero','morning','stand','v.a+=.004'),(2.5,'back','morning','stand','v.a-=.006'),(2.5,'hero','morning','run','v.a+=.008'),(3.5,'back','morning','fly','v.a+=.007'),(3,'pond','morning','stand','v.a+=.002;v.d-=.012'),(2.5,'house','sunset','stand','v.a-=.002;v.d-=.01'),(2,'valley','sunset','stand','v.d-=.02'),(2.5,'valley','night','stand','v.d-=.02')]
ff=sorted(glob.glob(os.path.expanduser('~/Library/Caches/ms-playwright/firefox-*/firefox/Nightly.app/Contents/MacOS/firefox')))[-1]
with sync_playwright() as p:
    b=p.firefox.launch(executable_path=ff,headless=True); g=b.new_page(viewport={'width':1280,'height':720}); g.on('pageerror',lambda e:bad.append(str(e)[:300])); g.on('console',lambda m:m.type=='error' and bad.append(m.text[:300])); g.goto(f'http://127.0.0.1:{s.server_port}/lab.html?clean&q=high'); g.wait_for_function('window.__lab',timeout=60000)
    e=subprocess.Popen([os.environ['FFMPEG'],'-y','-loglevel','error','-f','image2pipe','-c:v','mjpeg','-framerate','30','-i','-','-c:v','libx264','-crf','24','-preset','medium','-threads','3','-pix_fmt','yuv420p','-movflags','+faststart',out],stdin=subprocess.PIPE)
    for sec,c,l,a,step in FILM:
        g.evaluate("([c,l,a])=>{const L=__lab;L.hold(true);L.state.act=a;L.shot(c);L.setLight(l);L.run(1.2)}",[c,l,a]); n=int(sec*30)
        for f in range(0,n,10):
            for d in g.evaluate("m=>{const L=__lab,v=L.view,o=[];for(let i=0;i<m;i++){"+step+";L.run(1/30);L.draw();o.push(document.getElementById('view').toDataURL('image/jpeg',.92).slice(23))}return o}",min(10,n-f)): e.stdin.write(base64.b64decode(d))
    e.stdin.close(); e.wait(); b.close()
print('помилки',bad or 'немає'); sys.exit(bool(bad))
