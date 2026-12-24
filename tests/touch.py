"""Керування в браузері: справжні події клавіатури й кількох пальців (Chromium у режимі телефона). python3 tests/touch.py [lab|game] [тека для знімка]
Кроки гри рахуємо вручну, тож навантаження комп'ютера не впливає. Емуляція не замінює перевірки на iPhone."""
import http.server,threading,functools,os,sys,glob
from playwright.sync_api import sync_playwright
web=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','web'); only=[a for a in sys.argv[1:] if a in('lab','game')]; shot=next((a for a in sys.argv[1:] if a not in only),None); fails=0
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=web)); threading.Thread(target=s.serve_forever,daemon=True).start()
def ok(n,v,info=''):
    global fails; fails+=not v; print('ok  ' if v else 'FAIL',n,info,flush=True)
SAVE='{"v":1,"stones":[0],"finale":false,"memories":[0],"orbs":[],"blossoms":[],"bonds":{},"visits":1,"pos":null,"mute":true}'
PAGES={'ділянка':('lab.html?play','window.__lab',"()=>{const L=__lab;window.G={P:()=>L.play.P,run:L.run,go(){L.hold(true);const p=L.play;p.reset({x:.75,z:7.6});p.rig.yaw=Math.PI;L.run(.3)}}}"),
 'гра':('','window.__lumi',"()=>{const L=__lumi;L.hold(true);window.G={P:()=>L.s.P,run:s=>L.run(s),go(){L.tp(0,50);L.cam(Math.PI,.16,6);L.run(.6)}}}")}
with sync_playwright() as p:
    T=p.chromium; kw={} if os.path.exists(T.executable_path) else {'executable_path':sorted(glob.glob(os.path.expanduser('~/Library/Caches/ms-playwright/chromium-*/chrome-mac*/*/Contents/MacOS/*')))[-1]}
    b=T.launch(**kw)
    for name,(url,ready,setup) in PAGES.items():
        if only and ('lab' if name=='ділянка' else 'game') not in only: continue
        c=b.new_context(viewport={'width':390,'height':664},has_touch=True,is_mobile=True,device_scale_factor=1); g=c.new_page(); errs=[]; g.on('pageerror',lambda e:errs.append(str(e)[:300])); g.add_init_script(f"if(!localStorage['lumi.v1'])localStorage['lumi.v1']='{SAVE}';localStorage['lumi.quality']='low'"); g.goto(f'http://127.0.0.1:{s.server_port}/{url}'); g.wait_for_function(ready,timeout=60000)
        g.evaluate(ready+'.hold(true)')
        if name=='гра': g.evaluate("document.getElementById('start').click()"); g.wait_for_timeout(900)
        g.evaluate(setup); cdp=c.new_cdp_session(g); F={}; print('--',name,g.evaluate("()=>{const l=document.createElement('canvas').getContext('webgl2'),e=l.getExtension('WEBGL_debug_renderer_info');return e&&l.getParameter(e.UNMASKED_RENDERER_WEBGL)}"),flush=True)
        def send(t,P=None): cdp.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':x,'y':y,'id':i} for i,(x,y) in (F if P is None else P).items()]})
        def put(i,x,y): t='touchMove' if i in F else 'touchStart'; F[i]=(x,y); send(t)
        def lift(i): send('touchEnd',{i:F.pop(i)}) # перелічуємо саме відпущені пальці
        run=lambda t:g.evaluate('(t)=>{G.run(t);const p=G.P();return {y:p.y,z:p.z,g:p.grounded,gl:p.gliding,d:p.diving,b:p.beats,m:p.maxBeats,vz:p.vz}}',t)
        q=g.evaluate("()=>{const r=document.getElementById('jump').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}")
        def flight(move,press,release):
            """Розбіг, стрибок і ще чотири швидкі натиски; останній тримаємо."""
            g.evaluate('G.go()'); a=run(.02); move(); run(.4); y0=run(.02)['y']; top=0; used=0; seen=a['m']; glide=dive=0; air=0
            for k in range(5):
                press(); 
                for _ in range(6):
                    r=run(1/30); top=max(top,r['y']-y0); used+=max(0,seen-r['b']); seen=r['b']
                if k<4: release()
            for _ in range(120):
                r=run(1/30); top=max(top,r['y']-y0); glide+=r['gl']; dive+=r['gl'] and r['d']; air+=1
                if r['g']: break
            release(); return {'підйом':round(top,1),'помахів':used,'крил':r['m'],'ширяння, с':round(glide/30,1),'піке':dive,'далі':round(abs(r['z']-a['z']),1)}
        K=flight(lambda:g.keyboard.down('w'),lambda:g.keyboard.down('Space'),lambda:g.keyboard.up('Space')); g.keyboard.up('w'); print('   клавіатура',K)
        def full(): put(1,80,460); put(1,80,370)
        M=flight(full,lambda:put(2,*q),lambda:lift(2)); print('   дотик     ',M)
        ok('помахів порівну й не більше, ніж крил',K['помахів']==M['помахів']==K['крил']>0); ok('висота та сама',abs(K['підйом']-M['підйом'])<.8,(K['підйом'],M['підйом'])); ok('ширяє без піке',M['ширяння, с']>.8 and M['піке']==0); ok('рух і стрибок разом',M['далі']>10,M['далі'])
        g.evaluate("()=>Object.assign(G.P(),{y:G.P().y+30,grounded:false,airT:1,vy:0})"); put(2,*q); run(.6); r=run(.02); ok('утримання — ширяння',r['gl'] and not r['d']); put(2,q[0],q[1]+62); r=run(.4); ok('палець униз — піке',r['d'],r)
        if shot: g.wait_for_timeout(100); g.screenshot(path=f'{shot}/touch-{"lab" if name=="ділянка" else "game"}.png')
        put(2,*q); r=run(.4); ok('палець назад — знову ширяння',r['gl'] and not r['d'])
        F.clear(); send('touchCancel',{}); r=run(.3); ok('скасований дотик: ширяння й рух спинились',not r['gl']); g.evaluate('G.go()'); r=run(1); ok('герой стоїть',abs(r['vz'])<.3,r['vz'])
        full(); put(2,*q); run(.2); g.evaluate("()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));delete document.hidden}"); run(1.2); r=run(.8); ok('згортання: нічого не затиснуто',r['g'] and abs(r['vz'])<.3,r); [lift(i) for i in list(F)]; full(); r=run(.6); ok('після повернення джойстик працює',r['vz']<-3,r['vz']); [lift(i) for i in list(F)]
        ok('помилок немає',not errs,errs); c.close()
    b.close()
sys.exit(bool(fails))
