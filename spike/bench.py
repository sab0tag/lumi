"""python3 spike/bench.py phys|play|fx|models|pure|game <файл.json> [low|medium|high] — вимір у Firefox з відеокартою без автоматизації."""
import sys,glob,os,threading,http.server,functools,json,subprocess,tempfile,shutil
what,out=sys.argv[1],sys.argv[2]; q=sys.argv[3] if len(sys.argv)>3 else 'medium'; root=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); got=threading.Event(); R={}
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,'.mjs':'text/javascript','.js':'text/javascript','.wasm':'application/wasm'}
    def log_message(self,*a):pass
    def do_GET(self): # гру не змінюємо: вимірювач додається лише до відповіді сервера
        if self.path.startswith('/web/index.html?game'):
            h=open(root+'/web/index.html','rb').read().replace(b'</body>',GAME.encode()+b'</body>') ; self.send_response(200); self.send_header('content-type','text/html; charset=utf-8'); self.send_header('content-length',str(len(h))); self.end_headers(); self.wfile.write(h)
        else: super().do_GET()
    def do_POST(self): R.update(json.loads(self.rfile.read(int(self.headers['content-length'])))); self.send_response(204); self.end_headers(); got.set()
GAME='''<script type="module">const w=ms=>new Promise(r=>setTimeout(r,ms));while(!window.__lumi)await w(200);const L=__lumi,R={gpu:'',size:[innerWidth,innerHeight],level:'',r:{}},key=(t,c)=>dispatchEvent(new KeyboardEvent(t,{code:c,key:c,bubbles:true}));
const run=async s=>{const a=[];let l=performance.now(),e=l+s*1000;await new Promise(r=>{const f=n=>{a.push(n-l);l=n;n<e?requestAnimationFrame(f):r()};requestAnimationFrame(f)});a.shift();a.sort((x,y)=>x-y);return{p50:+a[a.length>>1].toFixed(1),avg:+(a.reduce((x,y)=>x+y,0)/a.length).toFixed(1),p95:+a[a.length*.95|0].toFixed(1),tris:L.info().triangles,calls:L.info().calls}};
try{L.begin();await w(4500);for(let k=0;k<2;k++)for(const q of ['low','medium','high']){L.setQuality(q);L.tp(-2,40);await w(1500);const g=async n=>{(R.r[q+' '+n]??=[]).push(await run(3))};await g('стоїть');key('keydown','KeyW');await g('біжить');key('keyup','KeyW');}}catch(e){R.error=String(e)}fetch('/report',{method:'POST',body:JSON.stringify(R)})</script>'''
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=root)); threading.Thread(target=s.serve_forever,daemon=True).start()
ff=os.environ.get('FIREFOX') or sorted(glob.glob(os.path.expanduser('~/Library/Caches/ms-playwright/firefox-*/firefox/Nightly.app/Contents/MacOS/firefox')))[-1]; d=tempfile.mkdtemp()
open(d+'/user.js','w').write('user_pref("privacy.reduceTimerPrecision",false);user_pref("browser.shell.checkDefaultBrowser",false);user_pref("datareporting.policy.dataSubmissionEnabled",false);user_pref("app.update.enabled",false);user_pref("browser.startup.homepage_override.mstone","ignore");'+os.environ.get('PREFS',''))
l0=os.getloadavg()[0]; p=subprocess.Popen([ff,'-headless','-no-remote','-profile',d,f'http://127.0.0.1:{s.server_port}/spike/phys.html' if what=='pure' else f'http://127.0.0.1:{s.server_port}/web/index.html?game' if what=='game' else f'http://127.0.0.1:{s.server_port}/spike/index.html?bench={what}&phys=own&fx=own&q={q}&auto'],env={**os.environ,'MOZ_HEADLESS_WIDTH':'1280','MOZ_HEADLESS_HEIGHT':'805'},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
ok=got.wait(130); p.terminate(); p.wait(15); shutil.rmtree(d,ignore_errors=True); R['load']=[round(l0),round(os.getloadavg()[0])]
if not ok: print('немає звіту'); sys.exit(1)
json.dump(R,open(out,'w'),ensure_ascii=False,indent=1); print(R['gpu'],R['size'],R['level'],'навантаження',R['load'],R.get('error',''))
for k,v in R['r'].items(): print(k,json.dumps(v))
