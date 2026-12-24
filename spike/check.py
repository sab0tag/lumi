"""python3 spike/check.py shots|chromium|phone <тека> — перевірка демосцени в безголових браузерах."""
import sys,glob,os,threading,http.server,functools,json,time
from playwright.sync_api import sync_playwright
what,out=sys.argv[1],sys.argv[2]; os.makedirs(out,exist_ok=True); root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,'.mjs':'text/javascript','.js':'text/javascript','.wasm':'application/wasm'}
    def log_message(self,*a):pass
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=root)); threading.Thread(target=s.serve_forever,daemon=True).start(); url=f'http://127.0.0.1:{s.server_port}/spike/index.html?'
ff=sorted(glob.glob(os.path.expanduser('~/Library/Caches/ms-playwright/firefox-*/firefox/Nightly.app/Contents/MacOS/firefox')))[-1]
def opened(b,q,w=1280,h=720,wait=60000):
    g=b.new_page(viewport={'width':w,'height':h}); er=[]; g.add_init_script("addEventListener('error',()=>window.__bad=1);addEventListener('unhandledrejection',()=>window.__bad=1)"); g.on('pageerror',lambda e:er.append(str(e)[:300])); g.on('console',lambda m:er.append(m.text[:300]) if m.type=='error' else None); g.on('requestfailed',lambda r:er.append('404 '+r.url[-60:]))
    try: g.goto(url+q); g.wait_for_function('window.__spike||window.__bad',timeout=wait)
    except Exception as e: er.append('не відкрилось: '+str(e)[:200])
    return g,er
with sync_playwright() as p:
    if what=='shots':
        b=p.firefox.launch(executable_path=ff,headless=True)
        g,er=opened(b,'phys=jolt&fx=own&q=high'); print('помилки',er); J=g.evaluate
        J('()=>{__spike.hold(true);__spike.run(2.5)}'); J('()=>__spike.shot(3.5,.28,7)'); g.screenshot(path=out+'/scene.png')
        J('()=>{__spike.tp(-13,28);__spike.sing();__spike.run(.75);__spike.shot(-2.6,.2,8)}'); g.screenshot(path=out+'/own.png')
        J('()=>__spike.setFx("effekseer")'); 
        for i,s in enumerate([.5,.5,.8]):
            if i==0: J('()=>__spike.sing()')
            J(f'()=>{{__spike.run({s});__spike.shot(-2.6,.2,8)}}'); g.screenshot(path=f'{out}/eff{i}.png')
        J('async()=>{await __spike.setPhys("jolt",150);__spike.tp(-2,40);__spike.run(1.2);__spike.shot(3.4,.3,7)}'); g.screenshot(path=out+'/props.png'); print('помилки',er)
        for k in ('raw','packed'): # той самий кадр зі звичайними та стиснутими моделями
            g.close(); g,er=opened(b,f'phys=own&fx=own&q=high&models={k}'); g.evaluate('()=>{__spike.hold(true);document.getElementById("p").hidden=true;document.getElementById("p").style.display="none";__spike.tp(-13,28);__spike.shot(-2.4,.12,4.2,1)}'); g.screenshot(path=f'{out}/m-{k}.png'); print(k,er)
        b.close()
    if what in('chromium','webkit','phone'): # сумісність; phone — Chromium з процесором, уповільненим учетверо
        kw={'args':['--use-angle=swiftshader','--enable-unsafe-swiftshader']} if what!='webkit' else {}; b=getattr(p,'webkit' if what=='webkit' else 'chromium').launch(headless=True,**kw); w,h=(390,700) if what=='phone' else (480,270)
        g,er=opened(b,'phys=own&fx=own&q=low&auto',w,h,120000); J=g.evaluate; print(what,b.version,er); R={}
        if what=='phone': c=g.context.new_cdp_session(g); c.send('Emulation.setCPUThrottlingRate',{'rate':4})
        J('()=>__spike.hold(true)')
        for k in ('own','rapier','jolt'):
            for n in ((30,150) if what=='phone' else (30,)):
                R[k+str(n)]=J(f'''async()=>{{const s=__spike;await s.setPhys("{k}",{n});const a=[];for(let i=0;i<150;i++){{const t=performance.now();s.stepPhys();a.push(performance.now()-t)}}a.sort((x,y)=>x-y);const y=s.body.map(b=>b.y);return{{start:Math.round(s.T.engine),step:+a[75].toFixed(2),p95:+a[142].toFixed(2),lost:y.filter(v=>v<-8).length}}}}''')
        print(what,json.dumps(R),flush=True)
        try: J('async()=>{await __spike.setFx("effekseer");__spike.tp(-13,28);__spike.sing();__spike.run(.5);__spike.shot(-2.6,.2,8)}'); g.screenshot(path=f'{out}/{what}.png',timeout=60000); print(what,'Effekseer старт',J('()=>Math.round(__spike.T.effekseer)'))
        except Exception as e: er.append(str(e)[:200])
        print(what,'помилки',er); b.close()
