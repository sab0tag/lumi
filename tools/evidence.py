"""Докази для незалежного рев'ю. python3 tools/evidence.py <частина> <тека>
Частини: shots (PNG + пари з референсами), before (ті самі ракурси старої й нової версії), motion (кадри руху), video (webm), perf (замір), meta, all, ci (без відеокарти, у Chromium).
Частини незалежні: їх можна запускати по одній. Замір роби окремо від решти, інакше числа будуть гірші за справжні.
BEFORE=коміт (типово Phase 1), Q=якість, PREVIEW=адреса, FFMPEG=шлях."""
import sys,os,glob,json,http.server,threading,functools,subprocess,tempfile,base64,platform,shutil
from PIL import Image,ImageDraw,ImageFont
from playwright.sync_api import sync_playwright
what,out=sys.argv[1],os.path.abspath(sys.argv[2]); root=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); ci=what=='ci'; q=os.environ.get('Q') or ('low' if ci else 'high'); BEFORE=os.environ.get('BEFORE','bf2bcd3'); W,Hh=(1280,720) if ci else (1920,1080)
SHOTS=['valley:morning:stand','valley:sunset:stand','valley:night:stand','hero:morning:stand','hero:morning:run','back:morning:stand','back:sunset:fly','trees:morning:stand','house:morning:stand','house:night:stand','pond:morning:stand','pond:night:stand','clouds:morning:stand','clouds:sunset:stand','clouds:night:stand','above:morning:stand']
PAIRS=['valley:morning:stand','valley:sunset:stand','valley:night:stand','hero:morning:stand','hero:morning:run','back:morning:fly','trees:morning:stand','house:sunset:stand','pond:morning:stand']
REFS={'valley':['valley:morning:stand','valley:sunset:stand'],'hero':['hero:morning:stand','back:sunset:fly'],'islands':['clouds:morning:stand','clouds:sunset:stand'],'vegetation':['trees:morning:stand','above:morning:stand'],'water':['pond:morning:stand','pond:night:stand'],'architecture':['house:morning:stand','house:night:stand']}
if ci: SHOTS=[s for s in SHOTS if s.split(':')[0] in ('valley','hero','house','pond','clouds') and 'run' not in s]; PAIRS=PAIRS[:4]; REFS={k:[s for s in v if s in SHOTS] for k,v in REFS.items()}; REFS={k:v for k,v in REFS.items() if v}
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,'.js':'text/javascript'}
    def log_message(self,*a):pass
def serve(d): s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=d)); threading.Thread(target=s.serve_forever,daemon=True).start(); return s.server_port
d=lambda n: (os.makedirs(f'{out}/{n}',exist_ok=True),f'{out}/{n}')[1]
name=lambda s: s.replace(':','-')
def font(n):
    for f in ('/System/Library/Fonts/Supplemental/Arial.ttf','/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'):
        if os.path.exists(f): return ImageFont.truetype(f,n)
    return ImageFont.load_default()
def pair(rows,path,w=1280):
    """rows: [(підпис, файл)] поруч, без кадрування."""
    im=[]
    for t,f in rows: m=Image.open(f).convert('RGB'); im.append((t,m.resize((w,round(w*m.height/m.width)),Image.LANCZOS)))
    S=Image.new('RGB',(w*len(im)+12*(len(im)-1),max(m.height for _,m in im)+44),'#17142b'); D=ImageDraw.Draw(S)
    for i,(t,m) in enumerate(im): S.paste(m,(i*(w+12),44)); D.text((i*(w+12)+12,9),t,fill='#fff',font=font(22))
    S.save(path,quality=90)
bad=[]
def page(p,web,size=(W,Hh)):
    if ci: b=p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    else: b=p.firefox.launch(executable_path=sorted(glob.glob(os.path.expanduser('~/Library/Caches/ms-playwright/firefox-*/firefox/Nightly.app/Contents/MacOS/firefox')))[-1])
    g=b.new_page(viewport={'width':size[0],'height':size[1]}); g.set_default_timeout(240000); g.on('pageerror',lambda e:bad.append(str(e)[:300])); g.on('console',lambda m:m.type=='error' and bad.append(m.text[:300])); g.goto(f'http://127.0.0.1:{serve(web)}/lab.html?clean&q={q}'); g.wait_for_function('window.__lab||false'); g.evaluate('__lab.hold(true)'); return b,g
def shoot(g,s,f): c,l,a=s.split(':'); g.evaluate("([c,l,a])=>{const L=__lab;L.state.act=a;L.shot(c);L.setLight(l);L.run(2.2);L.draw()}",[c,l,a]); g.wait_for_timeout(200); g.screenshot(path=f)
def shots(p):
    o=d('screenshots'); b,g=page(p,root+'/web')
    for s in SHOTS: shoot(g,s,f'{o}/{name(s)}.png')
    env(g); b.close(); r=d('references')
    for k,v in REFS.items(): pair([('Референс: '+k,f'{root}/docs/1.2/refs/{k}.jpg')]+[('Зараз: '+s,f'{o}/{name(s)}.png') for s in v],f'{r}/{k}.jpg',900)
def before(p):
    o=d('before_after'); t=tempfile.mkdtemp(); a=subprocess.run(['git','-C',root,'archive',BEFORE,'web'],capture_output=True,check=True).stdout; subprocess.run(['tar','-x','-C',t],input=a,check=True)
    for tag,web in (('before',t+'/web'),('after',root+'/web')):
        b,g=page(p,web)
        for s in PAIRS: shoot(g,s,f'{o}/{name(s)}.{tag}.png')
        b.close()
    shutil.rmtree(t); sha=subprocess.check_output(['git','-C',root,'rev-parse','--short','HEAD'],text=True).strip()
    for s in PAIRS: pair([(f'До: {BEFORE}  {s}',f'{o}/{name(s)}.before.png'),(f'Після: {sha}  {s}',f'{o}/{name(s)}.after.png')],f'{o}/{name(s)}.pair.jpg')
# назва: світло, старт, маршрут, секунди, секунда зміни світла
CLIPS={'run':('morning',None,'run',11,None),'flight':('morning',{'x':-3.4,'z':-20.5},'fly',11,None),'interaction':('sunset',{'x':-6.2,'z':8.4},'touch',12,6)}
GO="([l,at,r])=>{const L=__lab;L.mode('play');L.setLight(l);at?L.play.reset(at):L.play.reset();L.play.drive=L.ROUTES[r]();L.run(.1)}"
def motion(p):
    o=d('motion'); b,g=page(p,root+'/web',(1280,720))
    for n,(l,at,r,sec,sw) in CLIPS.items():
        g.evaluate(GO,[l,at,r])
        for i in range(6):
            if sw and i==3: g.evaluate("()=>{__lab.act;__lab.setLight('night',true)}")
            g.evaluate('s=>{__lab.run(s);__lab.draw()}',sec/6); g.screenshot(path=f'{o}/{n}-{i+1}.png')
    b.close()
def video(p):
    o=d('video'); ff=os.environ.get('FFMPEG') or next(iter(sorted(glob.glob(os.path.expanduser('~/Library/Caches/ms-playwright/ffmpeg-*/ffmpeg-*')),reverse=True)),None) or shutil.which('ffmpeg')
    b,g=page(p,root+'/web',(1280,720)); only=os.environ.get('CLIP')
    for n,(l,at,r,sec,sw) in CLIPS.items():
        if only and n!=only: continue
        g.evaluate(GO,[l,at,r]); e=subprocess.Popen([ff,'-y','-loglevel','error','-f','image2pipe','-c:v','mjpeg','-framerate','30','-i','pipe:0','-c:v','libvpx-vp9','-b:v','4M','-deadline','realtime','-cpu-used','6','-row-mt','1','-threads','4',f'{o}/{n}.webm'],stdin=subprocess.PIPE)
        for f in range(0,sec*30,10):
            if sw and f==sw*30: g.evaluate("()=>__lab.setLight('night',true)")
            for x in g.evaluate("()=>{const o=[];for(let i=0;i<10;i++){__lab.run(1/30);__lab.draw();o.push(document.getElementById('view').toDataURL('image/jpeg',.9).slice(23))}return o}"): e.stdin.write(base64.b64decode(x))
        e.stdin.close(); assert e.wait()==0,'ffmpeg не записав відео'
    b.close()
def perf(p=None):
    for n,pg,a in (('slice','lab.html','sec=4'),('game','index.html','sec=4')):
        ff=sorted(glob.glob(os.path.expanduser('~/Library/Caches/ms-playwright/firefox-*/firefox/Nightly.app/Contents/MacOS/firefox')))[-1]; subprocess.run([sys.executable,root+'/tools/device-check.py','firefox','gt750m-'+n],env={**os.environ,'OUT':d('performance'),'PAGE':pg,'ARGS':a,'FIREFOX':os.environ.get('FIREFOX',ff)},check=True)
def env(g): json.dump(g.evaluate("()=>{const c=document.getElementById('view'),x=c.getContext('webgl2'),e=x.getExtension('WEBGL_debug_renderer_info');return{gpu:String(x.getParameter(e?e.UNMASKED_RENDERER_WEBGL:x.RENDERER)),ua:navigator.userAgent}}"),open(out+'/.env.json','w'))
def meta(p=None):
    e=json.load(open(out+'/.env.json')) if os.path.exists(out+'/.env.json') else {}; P=[]
    for f in sorted(glob.glob(out+'/performance/*.json')):
        R=json.load(open(f)); P+=[{'device':os.path.basename(f)[:-5],'page':R.get('page'),'load':R.get('load'),'quality':r['q'],'scene':r['scene'],'p50':r['p50'],'p95':r['p95'],'p99':r['p99'],'over33':r['over33'],'tris':r.get('tris')} for r in R['rows']]
    url=os.environ.get('PREVIEW'); known=[l[2:].strip() for l in open(root+'/docs/1.2/known-issues.md') if l.startswith('- ')]; miss=(['Адреса попереднього перегляду: власник ще не під\'єднав Vercel'] if not url else [])+['Заміри на iPhone 13/13 Pro, Pixel 7, M1, M3 Pro та RTX 4060: пристроїв у розробника немає']+(['Відео й замір швидкості: на CI немає відеокарти'] if ci else [])
    json.dump({'environment':{'device':'GitHub Actions, без відеокарти' if ci else 'MacBook Pro 2014, GeForce GT 750M','gpu':e.get('gpu'),'browser':e.get('ua'),'quality':q,'viewport':f'{W}x{Hh}','os':platform.platform()},'preview_url':url,'before_sha':BEFORE,'performance':P,'missing':miss,'known_issues':known,'captions':{'video':'Кадри пораховано покроково: швидкості роботи відео не показує'}},open(out+'/meta.json','w'),ensure_ascii=False,indent=1)
    if os.path.exists(out+'/.env.json'): os.remove(out+'/.env.json')
F={'shots':shots,'before':before,'motion':motion,'video':video,'perf':perf,'meta':meta}
os.makedirs(out,exist_ok=True)
with sync_playwright() as p:
    for k in {'all':['shots','before','motion','video','perf','meta'],'ci':['shots','before','motion','meta']}.get(what,[what]): F[k](p); print(k,'готово',flush=True)
print('помилки сторінки:',bad[:4] or 'немає'); sys.exit(bool(bad))
