"""Перевірка в браузері на справжньому GPU (Firefox без вікна).
python3 tests/browser.py story|shots|perf <тека> [desktop|phone] [знімки...]"""
import sys,http.server,threading,functools,os,glob,time
from playwright.sync_api import sync_playwright
what,out=sys.argv[1:3]; rest=sys.argv[3:]; os.makedirs(out,exist_ok=True); phone='phone' in rest; only=[r for r in rest if r not in('phone','desktop')]
web=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','web')
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=web));threading.Thread(target=srv.serve_forever,daemon=True).start()
ff=sorted(glob.glob(os.path.expanduser('~/Library/Caches/ms-playwright/firefox-*/firefox/Nightly.app/Contents/MacOS/firefox')))[-1]
FULL='{"v":1,"stones":[0,1,2],"finale":true,"memories":[0],"orbs":[],"blossoms":[],"bonds":{},"visits":1,"pos":null,"mute":true}'
bad=[]
SH={
 'title':(0,"L.hold(true);L.draw()"),
 'wake':(0,"L.begin();L.hold(true);L.run(5);L.cam(Math.PI,.2,6);L.draw()"),
 'front':(1,"L.begin();L.hold(true);L.run(8);L.tp(0,40);L.cam(0.5,.1,3.4);L.run(1);L.draw()"),
 'valley':(1,"L.begin();L.hold(true);L.run(8);L.tp(0,44);L.cam(Math.PI,.2,7);L.run(1);L.draw()"),
 'pond':(1,"L.begin();L.hold(true);L.run(8);L.tp(-20,26);L.cam(Math.PI+.8,.25,7);L.run(1);L.draw()"),
 'mush':(1,"L.begin();L.hold(true);L.run(8);L.tp(21,-10);L.cam(Math.PI,.2,8);L.run(1);L.draw()"),
 'glide':(1,"L.begin();L.hold(true);L.run(8);Object.assign(L.s.P,{x:-10,z:-50,y:27,grounded:false,airT:1,yaw:Math.PI+.4,vy:-1});L.cam(Math.PI+.5,.2,6);L.run(1.0,{hold:true,my:-1});L.draw()"),
 'houses':(1,"L.begin();L.hold(true);L.run(8);L.tp(12,41);L.cam(2.0,.2,7);L.run(1);L.draw()"),
 'duet':(0,"L.begin();L.hold(true);L.run(5);L.tp(-16,25);L.run(.5);L.act();L.run(9);L.draw()"),
 'wave':(0,"L.begin();L.hold(true);L.run(5);L.tp(-16,25);L.run(.5);L.act();L.run(6.4);L.s.duet.d.filled.fill(true);L.s.duet.end=L.s.t;L.run(2.6);L.cam(Math.PI+.7,.4,9);L.draw()"),
 'finale':(1,"L.begin();L.hold(true);const S=L.s.S;S.finale=false;Object.assign(L.s.rest[3],{r:0,to:0});L.tp(0,-0.5);L.run(12);L.act();L.run(5.5);L.s.duet.d.filled.fill(true);L.s.duet.end=L.s.t;L.run(10);L.draw()"),
 'treebeam':(1,"L.begin();L.hold(true);L.s.S.finale=false;Object.assign(L.s.rest[3],{r:0,to:0});L.tp(-38,-92);L.run(9);L.cam(Math.atan2(38,84),.02,7);L.draw()"),
 'orbbeam':(1,"L.begin();L.hold(true);L.s.S.memories=[0,1,2];L.s.S.orbs=L.W.ORBS.map((_,i)=>i).filter(i=>![27,28,29].includes(i));L.tp(36,38);L.run(9);L.cam(Math.atan2(26,26),.1,7);L.draw()"),
 'menu':(0,"L.begin();L.run(1);document.getElementById('menuB').click()"),
}
STORY="""()=>{const L=__lumi,W=L.W,o=[],ok=(n,c)=>o.push((c?'ok   ':'FAIL ')+n);
const sing=(x,z,y)=>{L.tp(x,z,y);L.run(.4);const n=L.s.near;L.act();const d=L.s.duet;if(!d)return 'немає дуету: '+n;for(let i=0;i<3600&&L.s.duet;i++){const s=L.s,q=s.duet.d,p=q.pos(s.t),k=Math.round(p),b=q.song.beats[((k%8)+8)%8];if(!s.duet.end&&k>=8&&b&&b[1]==='p'&&!q.filled[k%8]&&Math.abs(p-k)<.05)L.note(b[0]);L.run(1/60)}return L.s.duet?'не завершено':'ok'};
L.hold(true);L.begin();L.run(5);ok('старт у режимі гри',L.s.mode==='play');ok('спочатку без крил',L.s.P.maxBeats===0);
L.tp(-1.5,38);L.run(.3);ok('спогад зібрано',L.s.S.memories.includes(0));
L.run(1,{my:-1});ok('у сонному світі квіти не ростуть',L.s.S.blossoms.length===0);
L.tp(W.STONES[1].x,W.STONES[1].z+2.4);
let r=sing(W.STONES[0].x+1,W.STONES[0].z+2.3);ok('дует Води: '+r,r==='ok'&&L.s.S.stones.includes(0));ok('з\\'явились крила',L.s.P.maxBeats===2);L.run(8);ok('озеро наповнилось',W.POND.level-L.s.rest[0].to<99&&L.s.rest[0].r===40);
L.tp(-4,30);L.run(3,{my:-1,mx:0});const b1=L.s.S.blossoms.length;ok('стежка цвіте: '+b1,b1>2);
r=sing(W.STONES[1].x,W.STONES[1].z+2.4);ok('дует Вітру: '+r,r==='ok');L.run(2);
r=sing(W.STONES[2].x+2.3,W.STONES[2].z+.6);ok('дует Зорі: '+r,r==='ok');L.run(2);ok('три камені',L.s.S.stones.length===3);
L.run(5);const td=Math.atan2(W.TREE.x-L.s.P.x,W.TREE.z-L.s.P.z)-L.s.camYaw;ok('камера показує Дерево',Math.abs(Math.atan2(Math.sin(td),Math.cos(td)))<.1);ok('стовп світла над Деревом',L.s.beams[0]>.9);ok('ціль веде до Дерева',document.getElementById('goal').textContent.includes('в центрі долини'));
r=sing(W.TREE.x,W.TREE.z+7.5);ok('дует Дерева: '+r,r==='ok');ok('фінал триває',L.s.mode==='finale');L.run(15);ok('після фіналу гра триває',L.s.mode==='play'&&L.s.S.finale);L.run(12);ok('світанок настав: '+L.s.dawn.toFixed(2),L.s.dawn>.95);
const c=W.CREATURES[3];L.tp(c.x+1,c.z);L.run(.5);let pet=false;for(let i=0;i<20&&!pet;i++){L.run(.3);if(L.s.near==='puff'){L.act();pet=true}}ok('можна погладити мешканця',pet&&Object.keys(L.s.S.bonds).length===1);
ok('світлячки без підказки, поки їх багато',L.s.guide.orb===-1&&L.s.beams[1]<.01);L.s.S.memories=[0,1,2];L.s.S.orbs=W.ORBS.map((_,i)=>i).filter(i=>![27,28,29].includes(i));L.tp(60,60);L.run(4);ok('промінь над найближчим світлячком',L.s.guide.orb===29&&L.s.beams[1]>.9);ok('ціль: '+document.getElementById('goal').textContent,document.getElementById('goal').textContent.startsWith('Залишилося 3 світлячки'));
L.tp(W.ORBS[29].x,W.ORBS[29].z);L.run(2);ok('зібрано, Іскра веде до наступного',L.s.S.orbs.includes(29)&&L.s.guide.orb===27);
L.tp(0,40);L.run(9);L.draw();return o}"""
with sync_playwright() as p:
    b=p.firefox.launch(executable_path=ff,headless=True,timeout=25000)
    def page(full):
        kw=dict(viewport={'width':390,'height':780},has_touch=True) if phone else dict(viewport={'width':1280,'height':720})
        c=b.new_context(**kw);g=c.new_page()
        g.on('console',lambda m:(m.type=='error' or 'ERROR' in m.text or 'INVALID' in m.text) and bad.append(m.text[:500]));g.on('pageerror',lambda e:bad.append('PE '+str(e)))
        if phone: g.add_init_script("const mm=matchMedia.bind(window);window.matchMedia=q=>q.includes('coarse')?{matches:true}:mm(q)")
        if full: g.add_init_script(f"if(!localStorage['lumi.v1'])localStorage['lumi.v1']='{FULL}'")
        g.goto(f'http://127.0.0.1:{srv.server_port}/');g.wait_for_function('window.__lumi',timeout=25000);return g
    if what=='shots':
        for k in only or SH:
            t=time.time();g=page(SH[k][0]);g.evaluate("()=>{const L=__lumi;"+SH[k][1]+"}");g.wait_for_timeout(1100);g.screenshot(path=f'{out}/{k}{"-phone" if phone else ""}.png');print(k,round(time.time()-t,1),'с',flush=True);g.context.close()
    if what=='story':
        g=page(0);r=g.evaluate(STORY);print('\n'.join(r));g.reload();g.wait_for_function('window.__lumi');s=g.evaluate("()=>{const s=__lumi.s;return [s.S.stones.length,s.S.finale,s.S.blossoms.length,s.dawn,document.getElementById('start').textContent,s.S.visits]}")
        print('ok  ' if s[0]==3 and s[1] and s[2]>2 and s[3]==1 else 'FAIL','після перезавантаження світ пам\'ятає:',s)
        if any('FAIL' in x for x in r): bad.append('story')
    if what=='perf':
        g=page(1);g.evaluate("()=>{window.K=[];addEventListener('keydown',e=>K.push(e.code))}");g.click('#start');g.wait_for_timeout(3000);g.keyboard.down('w')
        for i in range(5): g.wait_for_timeout(2500);print(g.evaluate("()=>{const s=__lumi.s;return `${s.ms.toFixed(1)} мс  dpr ${s.dpr.toFixed(2)}  x ${s.P.x.toFixed(1)} z ${s.P.z.toFixed(1)}  трик. ${__lumi.info().triangles}  виклики ${__lumi.info().calls} клавіші ${K.join()}`}"),flush=True)
        g.keyboard.up('w');g.screenshot(path=f'{out}/perf.png')
    b.close()
print('помилки консолі:',bad or 'немає');sys.exit(bool(bad))
