"""Звук у браузерах: блокування без дотику, розблокування, згортання, завислий контекст. python3 tests/audio.py
Емуляція не замінює iPhone: беззвучного перемикача й справжнього переривання iOS тут немає."""
import http.server,threading,functools,os,sys,glob
from playwright.sync_api import sync_playwright
web=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','web')
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
    def do_GET(self):
        if self.path!='/t.html': return super().do_GET()
        b=b'<!doctype html><body><canvas id=c width=300 height=300></canvas><script type=module>import * as A from "/js/audio.js";import{soundUi}from"/js/sound-ui.js";window.A=A;const N=window.AudioContext;window.all=[];window.AudioContext=class extends N{constructor(){super();all.push(this);if(window.dead){Object.defineProperty(this,"currentTime",{get:()=>1})}}};soundUi();setInterval(()=>A.tick(.9,.5,false,.5,1),16);A.start(false);setTimeout(()=>{window.first=A.diagnostics();window.btn=!document.getElementById("sound").hidden},1800);window.ok=1</script>'; self.send_response(200); self.send_header('Content-Type','text/html'); self.end_headers(); self.wfile.write(b)
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=web)); threading.Thread(target=s.serve_forever,daemon=True).start(); fails=0
# evaluate() Playwright браузер вважає дією користувача, тому стан «без дотику» сторінка записує сама
def ok(n,v,info=''):
    global fails; fails+=not v; print('ok  ' if v else 'FAIL',n,info if not v else '',flush=True)
def run(p,name):
    T=getattr(p,name); kw={'args':['--autoplay-policy=user-gesture-required']} if name=='chromium' else {'firefox_user_prefs':{'media.autoplay.default':1,'media.autoplay.blocking_policy':0,'media.autoplay.block-webaudio':True}} if name=='firefox' else {}
    if not os.path.exists(T.executable_path): kw['executable_path']=sorted(glob.glob(os.path.expanduser('~/Library/Caches/ms-playwright/'+{'firefox':'firefox-*/firefox/Nightly.app/Contents/MacOS/firefox','webkit':'webkit-*/pw_run.sh','chromium':'chromium-*/chrome-mac*/*/Contents/MacOS/*'}[name])))[-1]
    b=T.launch(**kw); c=b.new_context(**({'has_touch':True} if name!='firefox' else {})); g=c.new_page(); errs=[]; g.on('pageerror',lambda e:errs.append(str(e))); g.goto(f'http://127.0.0.1:{s.server_port}/t.html'); g.wait_for_function('window.ok'); D=lambda:g.evaluate('A.diagnostics()')
    def peak():
        m=0
        for _ in range(12): m=max(m,D()['peak']); g.wait_for_timeout(100)
        return m
    tap=lambda: g.touchscreen.tap(100,100) if name!='firefox' else g.mouse.click(100,100)
    g.wait_for_timeout(2200); d=g.evaluate('window.first'); print(f'-- {name}: без дотику {d["state"]}'); blocked=d['state']!='running'
    if blocked: ok('видно кнопку «Увімкнути звук»',g.evaluate('window.btn'),d)
    else: ok('цей рушій звуку не блокує; у Firefox блокування обов\'язкове',name!='firefox',d)
    tap(); g.wait_for_timeout(1200); d=D(); ok('дотик вмикає звук',d['status']=='on',d); v=peak(); ok('на виході є сигнал',v>.001,v); ok('кнопка зникла',not g.is_visible('#sound'))
    g.evaluate("()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));A.pause(true)}"); g.wait_for_timeout(500); ok('у тлі мовчить',D()['state']=='suspended',D())
    g.evaluate("()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));A.pause(false)}"); g.wait_for_timeout(1300); v=peak(); ok('після повернення звучить',D()['status']=='on' and v>.001,(D(),v))
    g.evaluate("()=>{all.at(-1).suspend()}"); g.wait_for_timeout(400); tap(); g.wait_for_timeout(1000); ok('системне переривання: дотик відновлює',D()['status']=='on',D())
    g.evaluate("()=>{const c=all.at(-1);Object.defineProperty(c,'currentTime',{get:()=>5,configurable:true});c.suspend()}"); g.wait_for_timeout(300); tap(); g.wait_for_timeout(3200); ok('завислий контекст помічено',D()['status']=='wait' and g.is_visible('#sound'),D()); g.click('#sound'); g.wait_for_timeout(1300); d=D(); v=peak(); ok('новий контекст звучить',d['status']=='on' and d['builds']==2 and v>.001,(d,v)); ok('помилок немає',not errs,errs); b.close()
def iphone(p):
    """Під виглядом iPhone: поруч зі звуком крутиться тиха доріжка, у тлі стоїть, після повернення й дотику знову йде."""
    x=sorted(glob.glob(os.path.expanduser('~/Library/Caches/ms-playwright/firefox-*/firefox/Nightly.app/Contents/MacOS/firefox'))); b=p.firefox.launch(**({} if os.path.exists(p.firefox.executable_path) else {'executable_path':x[-1]}))
    g=b.new_context(user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 27_2_1 like Mac OS X) AppleWebKit/605.1.15 CriOS/159.0 Mobile/15E148 Safari/604.1').new_page(); g.add_init_script("navigator.audioSession={type:'auto'}"); g.goto(f'http://127.0.0.1:{s.server_port}/t.html'); g.wait_for_function('window.ok'); F=lambda:g.evaluate('A.diagnostics()'); print('-- iPhone (вигляд)')
    g.mouse.click(100,100); g.wait_for_timeout(1500); d=F(); ok('категорія playback',d['session']=='playback',d); ok('тиха доріжка грає',d['fallback']=='грає',d)
    g.evaluate("()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});A.pause(true)}"); g.wait_for_timeout(400); ok('у тлі доріжка стоїть',F()['fallback']=='на паузі',F())
    g.evaluate("()=>{delete document.hidden;A.pause(false)}"); g.mouse.click(100,100); g.wait_for_timeout(1500); ok('після повернення доріжка знову грає',F()['fallback']=='грає',F()); b.close()
with sync_playwright() as p:
    for n in sys.argv[1:] or ['chromium','webkit','firefox','iphone']:
        try: iphone(p) if n=='iphone' else run(p,n)
        except Exception as e: fails+=1; print('FAIL',n,str(e)[:300])
sys.exit(bool(fails))
