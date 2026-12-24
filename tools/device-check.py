"""Замір гри на різних пристроях. Звіти: docs/perf/*.json, підсумок друкується таблицею.
python3 tools/device-check.py                 — роздає гру в домашній мережі; відкрий надруковану адресу на ноутбуці чи телефоні
python3 tools/device-check.py firefox [назва] — замір тут, у Firefox без вікна (FIREFOX=/шлях/до/firefox); WEB=тека — інша версія гри, PAGE=lab.html — сцена-прототип"""
import sys,os,json,re,threading,http.server,functools,subprocess,tempfile,shutil,glob,socket,time
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); web=os.environ.get('WEB') or root+'/web'; local=len(sys.argv)>1 and sys.argv[1]=='firefox'; name=sys.argv[2] if len(sys.argv)>2 else None; out=os.environ.get('OUT') or root+'/docs/perf'; PORT=int(os.environ.get('PORT',8080)); got=threading.Event(); last={}
def table(R):
    if R.get('kind')=='audio': return f"звук: стан {R.get('state')}, пік {R.get('peakMax')}, сесія {R.get('session')}\n"+'\n'.join(R.get('log',[]))+'\nрух: '+json.dumps(R.get('move',{}),ensure_ascii=False)
    if 'error' in R: return 'помилка: '+R['error']
    return '\n'.join([f"{R['gpu'] or '—'} | {R['screen']} | {'ВКЛАДКУ ХОВАЛИ' if R['hidden'] else ''}"]+[f"{r['q']:7}{r['scene']:15} медіана {r['p50']:6} P95 {r['p95']:6} P99 {r['p99']:6} сер. {r['avg']:6} >35 мс {r['over33']:5}% кадрів {r['n']} трик. {r['tris']//1000}k" for r in R['rows']])
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,'.js':'text/javascript','.glb':'model/gltf-binary'}
    def log_message(self,*a):pass
    def end_headers(self): self.send_header('Cache-Control','no-cache'); super().end_headers() # інакше телефон тримає стару версію
    def do_POST(self):
        n=int(self.headers.get('content-length',0))
        if self.path!='/report' or n>200000: self.send_error(404); return
        try: R=json.loads(self.rfile.read(n)); text=table(R)
        except Exception: self.send_error(400); return
        os.makedirs(out,exist_ok=True); u=R.get('ua',''); kind=name or re.sub(r'\W+','-',('iphone' if 'iPhone' in u else 'ipad' if 'iPad' in u else 'android' if 'Android' in u else 'mac' if 'Mac' in u else 'windows' if 'Windows' in u else 'linux')+('-audio' if R.get('kind')=='audio' else '')+'-'+time.strftime('%m%d-%H%M%S'))
        if local: R['load']=[round(l0),round(os.getloadavg()[0])]
        json.dump(R,open(f'{out}/{kind}.json','w'),ensure_ascii=False,indent=1); print(f'\n{out}/{kind}.json\n{text}',flush=True); last.update(R); self.send_response(204); self.end_headers(); got.set()
s=http.server.ThreadingHTTPServer(('127.0.0.1' if local else '0.0.0.0',0 if local else PORT),functools.partial(H,directory=web))
if not local:
    c=socket.socket(socket.AF_INET,socket.SOCK_DGRAM); c.connect(('192.0.2.1',9)); ip=c.getsockname()[0]; c.close() # пакетів не надсилає, лише дізнається свою адресу
    print(f'Гра: http://{ip}:{PORT}/\nЗамір (близько хвилини): http://{ip}:{PORT}/?bench\nУсі в цій мережі бачать гру, доки команда працює. Зупинити: Ctrl+C',flush=True)
    try: s.serve_forever()
    except KeyboardInterrupt: sys.exit()
threading.Thread(target=s.serve_forever,daemon=True).start(); l0=os.getloadavg()[0]
ff=os.environ.get('FIREFOX') or '/Applications/Firefox.app/Contents/MacOS/firefox'; d=tempfile.mkdtemp()
open(d+'/user.js','w').write('user_pref("privacy.reduceTimerPrecision",false);user_pref("browser.shell.checkDefaultBrowser",false);user_pref("datareporting.policy.dataSubmissionEnabled",false);user_pref("app.update.enabled",false);user_pref("browser.startup.homepage_override.mstone","ignore");')
p=subprocess.Popen([ff,'-headless','-no-remote','-profile',d,f'http://127.0.0.1:{s.server_port}/'+os.environ.get('PAGE','')+'?bench&'+os.environ.get('ARGS','')],env={**os.environ,'MOZ_HEADLESS_WIDTH':'1280','MOZ_HEADLESS_HEIGHT':'805'},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
ok=got.wait(150); p.terminate(); p.wait(15); shutil.rmtree(d,ignore_errors=True); print('навантаження',last.get('load') if ok else 'немає звіту'); sys.exit(not ok or 'error' in last)
