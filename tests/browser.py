"""Перевірка в браузері на справжньому GPU (Firefox без вікна).
python3 tests/browser.py story|walk|shots|perf <тека> [desktop|phone] [low|medium|high] [знімки...]"""
import sys,http.server,threading,functools,os,glob,time
from playwright.sync_api import sync_playwright
what,out=sys.argv[1:3]; rest=sys.argv[3:]; os.makedirs(out,exist_ok=True); phone='phone' in rest; Q3=('low','medium','high'); prof=next((r for r in rest if r in Q3),None); only=[r for r in rest if r not in('phone','desktop')+Q3]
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
 'night':(0,"L.begin();L.hold(true);L.run(5);L.tp(-3,34);L.cam(Math.PI+.7,.16,6);L.live(true);L.run(1,{my:-1});L.shot()"),
 'hero':(1,"L.begin();L.hold(true);L.run(8);L.tp(0,40);L.cam(0.5,.06,3.2);L.run(1);L.draw()"),
 'front':(1,"L.begin();L.hold(true);L.run(8);L.tp(0,40);L.s.P.yaw=.35;L.cam(0.35+Math.PI-.35,.02,3.2);L.run(.4);L.live(true);L.run(.4);L.shot();L.rig.yaw+=0;L.bunny.st.blink=3;L.shot()"),
 'back':(1,"L.begin();L.hold(true);L.run(8);L.tp(0,40);L.cam(Math.PI-.4,.12,3.4);L.run(1);L.draw()"),
 'run':(1,"L.begin();L.hold(true);L.run(8);L.tp(1.5,46);L.cam(Math.PI+1.2,.1,4.6);L.live(true);L.run(1.3,{mx:-1,my:-.4});L.shot()"),
 'jump':(1,"L.begin();L.hold(true);L.run(8);L.tp(1.5,46);L.cam(Math.PI+1.1,.08,4.6);L.live(true);L.run(.9,{mx:-1,my:-.4});L.run(.02,{mx:-1,my:-.4,jump:true,hold:true});L.run(.3,{mx:-1,my:-.4,hold:true});L.shot()"),
 'land':(1,"L.begin();L.hold(true);L.run(8);L.tp(2,46);L.cam(Math.PI+1.1,.08,4.6);L.draw(20);Object.assign(L.s.P,{y:L.s.P.y+5,grounded:false,airT:1});L.live(true);let n=0;while(!L.s.P.grounded&&n++<200)L.run(1/60);L.run(.05);L.shot()"),
 'valley':(1,"L.begin();L.hold(true);L.run(8);L.tp(1,48);L.cam(Math.PI,.14,7);L.run(1);L.draw()"),
 'pond':(1,"L.begin();L.hold(true);L.run(8);L.tp(-20,24);L.cam(Math.PI+.75,.2,7);L.run(1);L.draw()"),
 'swim':(1,"L.begin();L.hold(true);L.run(8);L.tp(-24,18);L.cam(Math.PI+.75,.24,6);L.live(true);L.run(2.2,{my:-1});L.shot()"),
 'bush':(1,"L.begin();L.hold(true);L.run(8);const b=W.BUSHES.reduce((a,c)=>Math.hypot(a.x,a.z-40)<Math.hypot(c.x,c.z-40)?a:c);L.tp(b.x+2.5,b.z);L.cam(-Math.PI/2+.5,.12,5);L.live(true);L.run(.62,{my:-1,mx:.5});L.shot()"),
 'glide':(1,"L.begin();L.hold(true);L.run(8);L.tp(-2,44);L.draw(20);Object.assign(L.s.P,{x:4,z:52,y:13,grounded:false,airT:1,yaw:Math.PI+.4,vy:-1});L.cam(Math.PI+.5,.22,6);L.live(true);L.run(1.1,{hold:true,my:-1,mx:-.35});L.shot()"),
 'houses':(1,"L.begin();L.hold(true);L.run(8);L.tp(12,41);L.cam(2.0,.16,7);L.run(1);L.draw()"),
 'mush':(1,"L.begin();L.hold(true);L.run(8);L.tp(21,-10);L.cam(Math.PI,.2,8);L.run(1);L.draw()"),
 'islands':(1,"L.begin();L.hold(true);L.run(8);Object.assign(L.s.P,{x:-10,z:-50,y:27,grounded:false,airT:1,yaw:Math.PI+.4,vy:-1});L.cam(Math.PI+.5,.2,6);L.live(true);L.run(1.0,{hold:true,my:-1});L.shot()"),
 'duet':(0,"L.begin();L.hold(true);L.run(5);L.tp(-16,25);L.run(.5);L.act();L.run(9);L.draw()"),
 'wave':(0,"L.begin();L.hold(true);L.run(5);L.tp(-16,25);L.run(.5);L.act();L.run(6.4);L.s.duet.d.filled.fill(true);L.s.duet.end=L.s.t;L.run(2.6);L.cam(Math.PI+.7,.4,9);L.draw()"),
 'dawn':(0,"L.begin();L.hold(true);L.run(5);L.s.S.stones.push(0,1,2);[0,1,2].forEach(i=>Object.assign(L.s.rest[i],{r:39,to:40}));L.run(14);L.tp(1,48);L.cam(Math.PI,.14,7);L.run(1);L.draw()"),
 'finale':(1,"L.begin();L.hold(true);const S=L.s.S;S.finale=false;Object.assign(L.s.rest[3],{r:0,to:0});L.tp(0,-0.5);L.run(12);L.act();L.run(5.5);L.s.duet.d.filled.fill(true);L.s.duet.end=L.s.t;L.run(10);L.draw()"),
 'treebeam':(1,"L.begin();L.hold(true);L.s.S.finale=false;Object.assign(L.s.rest[3],{r:0,to:0});L.tp(-38,-92);L.run(9);L.cam(Math.atan2(38,84),.02,7);L.draw()"),
 'orbbeam':(1,"L.begin();L.hold(true);L.s.S.finale=true;L.s.S.chapter.q=[2,2,2];Object.assign(L.s.rest[3],{r:330,to:330});L.s.S.memories=[0,1,2];L.s.S.orbs=L.W.ORBS.map((_,i)=>i).filter(i=>![27,28,29].includes(i));L.tp(36,38);L.run(9);L.cam(Math.atan2(26,26),.1,7);L.draw()"),
 'bells':(0,"L.hold(true);document.getElementById('walk').click();L.run(8);const b=L.toys.BELLS;L.tp(b[2].x,b[2].z);L.cam(Math.atan2(b[7].x-b[2].x,b[7].z-b[2].z)+.35,.16,5);L.run(.12);L.draw(20)"),
 'fluff':(0,"L.hold(true);document.getElementById('walk').click();L.run(8);const f=L.toys.DANDELIONS[0];L.tp(f.x-2.2,f.z);L.cam(Math.PI/2,.14,4.5);L.run(.45,{my:-1});L.run(.5);L.draw(20)"),
 'puddle':(0,"L.hold(true);document.getElementById('walk').click();L.run(8);const q=L.toys.PUDDLES[0];L.tp(q.x,q.z-.3);L.cam(2.6,.32,5);L.run(.3);L.s.P.y+=.9;L.s.P.grounded=false;L.run(.42);L.draw(4)"),
 'lotus':(0,"L.hold(true);document.getElementById('walk').click();L.run(8);const f=L.toys.LOTUSES[0],p=W.POND,a=Math.atan2(f.x-p.x,f.z-p.z);L.tp(f.x+Math.sin(a+1.4)*1.8,f.z+Math.cos(a+1.4)*1.8);L.run(1.4);L.cam(a+Math.PI-.1,.22,4.6);L.run(.1);L.draw(20)"),
 'owl':(0,"L.hold(true);document.getElementById('walk').click();L.run(8);const f=L.toys.OWLS[0];L.tp(f.x+1.9,f.z+1.2);L.cam(Math.atan2(-1.9,-1.2)+.5,.12,4.5);L.run(.35);L.draw(20)"),
 'rosia':(0,"L.begin();L.hold(true);L.run(5);L.s.S.stones.push(0);Object.assign(L.s.rest[0],{r:40,to:40});L.run(12);L.s.S.chapter.q[0]=1;const o=L.chapter.FRIENDS[0].items[0];L.tp(o.x+2.2,o.z+2.2);L.cam(Math.PI*1.25+.45,.16,5.5);L.run(3);L.draw(20)"),
 'spliusha':(0,"L.begin();L.hold(true);L.run(5);L.s.S.stones.push(0,1);[0,1].forEach(i=>Object.assign(L.s.rest[i],{r:40,to:40}));L.s.S.chapter={q:[2,0,0],got:[[0,1,2],[],[]]};const o=L.chapter.FRIENDS[1].at;L.tp(o.x+1.6,o.z+1.6);L.cam(Math.PI*1.25+.5,.14,5);L.run(12);L.act();L.run(.9);L.draw(40)"),
 'lamps':(1,"L.begin();L.hold(true);L.run(8);L.s.S.memories=[0,1,2];L.s.S.chapter={q:[2,2,1],got:[[0,1,2],[0,1,2],[0,2]]};const o=L.chapter.FRIENDS[2].items[1];L.tp(o.x+1.8,o.z+1.6);L.cam(Math.PI*1.25+.4,.16,6);L.run(1);L.draw(60)"),
 'feast':(1,"L.begin();L.hold(true);L.run(8);L.s.S.chapter={q:[2,2,2],got:[[0,1,2],[0,1,2],[0,1,2]]};L.chapter.fest.t=0;L.run(6.2);L.draw(30)"),
 'calling':(0,"L.begin();L.hold(true);L.run(5);L.s.S.stones.push(0,1,2);L.s.S.finale=true;[0,1,2,3].forEach(i=>Object.assign(L.s.rest[i],{r:i===3?330:40,to:i===3?330:40}));L.run(16);const q=L.chapter.puffs[0],p=q.m.position;L.tp(p.x-1.2,p.z+3.4);L.run(.5);L.tp(p.x-2.2,p.z+4.4);L.cam(Math.atan2(p.x-L.s.P.x,p.z-L.s.P.z)-.4,.1,3.6);for(let i=0;i<300&&!(q.mood.act==='wave'&&q.mood.at>.7);i++){L.run(1/60);L.draw(1)}L.shot()"),
 'talking':(0,"L.begin();L.hold(true);L.run(5);L.s.S.stones.push(0,1,2);L.s.S.finale=true;[0,1,2,3].forEach(i=>Object.assign(L.s.rest[i],{r:i===3?330:40,to:i===3?330:40}));L.run(16);const q=L.chapter.puffs[0],p=q.m.position;for(let i=0;i<20&&L.s.near!=='friend';i++){L.tp(p.x+.4,p.z+1.9);L.run(.3)}L.act();for(let i=0;i<100;i++){L.run(1/60);L.draw(1)}L.shot()"),
 'walk':(0,"L.hold(true);document.getElementById('walk').click();L.run(8);L.tp(0,40);L.cam(Math.PI,.14,6);L.run(1);L.draw()"),
 'asleep':(0,"L.hold(true);document.getElementById('walk').click();L.run(5);L.evening();L.live(true);L.run(9);L.rig.yaw=L.s.P.yaw+Math.PI;L.rig.dist=3.2;L.rig.pitch=-.05;L.run(1.5);L.shot()"),
 'bedtime':(0,"L.hold(true);document.getElementById('walk').click();L.run(5);L.evening();L.live(true);L.run(9);L.shot()"),
 'menu':(0,"L.begin();L.run(1);document.getElementById('menuB').click()"),
}
STORY="""()=>{const L=__lumi,W=L.W,o=[],ok=(n,c)=>o.push((c?'ok   ':'FAIL ')+n);
const sing=(x,z,y)=>{L.tp(x,z,y);L.run(.4);const n=L.s.near;L.act();const d=L.s.duet;if(!d)return 'немає дуету: '+n;for(let i=0;i<3600&&L.s.duet;i++){const s=L.s,q=s.duet.d,p=q.pos(s.t),k=Math.round(p),b=q.song.beats[((k%8)+8)%8];if(!s.duet.end&&k>=8&&b&&b[1]==='p'&&!q.filled[k%8]&&Math.abs(p-k)<.05)L.note(b[0]);L.run(1/60)}return L.s.duet?'не завершено':'ok'};
L.hold(true);L.begin();L.run(5);ok('старт у режимі гри',L.s.mode==='play');ok('спочатку без крил',L.s.P.maxBeats===0);
L.tp(-1.5,38);L.run(.3);ok('спогад зібрано',L.s.S.memories.includes(0));
L.run(1,{my:-1});ok('у сонному світі квіти не ростуть',L.s.S.blossoms.length===0);
L.tp(W.STONES[1].x,W.STONES[1].z+2.4);
let r=sing(W.STONES[0].x+1,W.STONES[0].z+2.3);ok('дует Води: '+r,r==='ok'&&L.s.S.stones.includes(0));ok('з\\'явились крила',L.s.P.maxBeats===2);L.run(8);ok('озеро наповнилось',W.POND.level-L.s.rest[0].to<99&&L.s.rest[0].r===40);
const C=L.chapter,go=()=>document.getElementById('goal').textContent,meet=i=>{let hit=false;for(let k=0;k<30&&!hit;k++){const p=i===1?C.story.owl.position:C.puffs[C.FRIENDS[i].puff].m.position;L.tp(p.x+1.5,p.z,p.y+1);L.run(.1);if(L.s.near==='friend'){L.act();hit=true}else L.run(.4)}return hit},quest=i=>{const a=meet(i);for(const o of C.FRIENDS[i].items){L.tp(o.x+.6,o.z);if(i<2)Object.assign(L.s.P,{y:o.y-.7,grounded:false,vy:0});L.run(.06);if(i===2){L.run(.1);if(L.s.near==='lamp')L.act()}}const n=L.s.S.chapter.got[i].length;L.run(8.2);const g=go();const b=meet(i);return [a,n,g,b,L.s.S.chapter.q[i]].join()};
ok('ціль веде до Росі: '+go(),go().includes('Рося'));let q=quest(0);ok('Рося: '+q,q==='true,3,Поверни краплі Росі, вона біля озера,true,2');
L.tp(-4,30);L.run(3,{my:-1,mx:0});const b1=L.s.S.blossoms.length;ok('стежка цвіте: '+b1,b1>2);
r=sing(W.STONES[1].x,W.STONES[1].z+2.4);ok('дует Вітру: '+r,r==='ok');L.run(8);q=quest(1);ok('Сплюша: '+q,q.startsWith('true,3,')&&q.endsWith('true,2'));ok('далі ціль — Камінь Зорі',(L.run(.1),go().includes('Камінь Зорі')));
r=sing(W.STONES[2].x+2.3,W.STONES[2].z+.6);ok('дует Зорі: '+r,r==='ok');L.run(2);ok('три камені',L.s.S.stones.length===3);
L.run(5);const td=Math.atan2(W.TREE.x-L.s.P.x,W.TREE.z-L.s.P.z)-L.s.camYaw;ok('камера показує Дерево',Math.abs(Math.atan2(Math.sin(td),Math.cos(td)))<.1);ok('стовп світла над Деревом',L.s.beams[0]>.9);ok('ціль веде до Дерева',document.getElementById('goal').textContent.includes('в центрі долини'));
r=sing(W.TREE.x,W.TREE.z+7.5);ok('дует Дерева: '+r,r==='ok');ok('фінал триває',L.s.mode==='finale');L.run(15);ok('після фіналу гра триває',L.s.mode==='play'&&L.s.S.finale);L.run(12);ok('світанок настав: '+L.s.dawn.toFixed(2),L.s.dawn>.95);
ok('Клен чекає: '+go(),go().includes('Клен'));q=quest(2);ok('Клен: '+q,q.startsWith('true,3,')&&q.endsWith('true,2'));L.run(8);ok('свято: друзі зібралися',C.fest.t>0&&C.puffs.every(p=>Math.hypot(p.m.position.x-C.PLAZA.x,p.m.position.z-C.PLAZA.z)<7)&&document.getElementById('finale').textContent.includes('першого розділу'));L.run(12);ok('після свята гра триває',C.fest.t<0&&L.s.mode==='play'&&document.getElementById('veil').className==='');let pet=false;for(let i=0;i<20&&!pet;i++){const p=C.puffs[1].m.position;L.tp(p.x+1.2,p.z);L.run(.3);if(L.s.near==='puff'){const n=JSON.stringify(L.s.S.bonds);L.act();pet=JSON.stringify(L.s.S.bonds)!==n}}ok('можна погладити мешканця',pet);
L.draw(2);{const T=L.W.GATE,q=L.s.P,b=Math.atan2(T.x-q.x,T.z-q.z),d=L.s.camYaw-b-L.s.guide.turn;ok('стрілка в підказці веде до брами',document.getElementById('way').getAttribute('class')==='near'||Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))<.2)}ok('після історії ціль — брама',L.s.guide.orb===-1&&L.s.beams[1]>.5&&/брама/.test(document.getElementById('goal').textContent));L.s.S.forest=true;L.run(8);ok('світлячки без підказки, поки їх багато',L.s.guide.orb===-1&&L.s.beams[1]<.01);L.s.S.forest=false;L.s.S.memories=[0,1,2];L.s.S.orbs=W.ORBS.map((_,i)=>i).filter(i=>![27,28,29].includes(i));L.tp(60,60);L.run(4);ok('промінь над найближчим світлячком',L.s.guide.orb===29&&L.s.beams[1]>.9);ok('ціль: '+document.getElementById('goal').textContent,document.getElementById('goal').textContent.startsWith('Світлячок зовсім поруч'));
L.tp(W.ORBS[29].x,W.ORBS[29].z);L.run(2);ok('зібрано, Іскра веде до наступного',L.s.S.orbs.includes(29)&&L.s.guide.orb===27);
const FB={};L.bunny.root.traverse(b=>{if(b.isBone)FB[b.name]=b});let sl=0,held=0;L.tp(0,50);L.cam(Math.PI,.15,6);const lf=[null,null];for(let i=0;i<120;i++){L.run(1/60,{my:-1});L.bunny.update(L.s.P,1/60,{});L.bunny.root.updateMatrixWorld(true);L.bunny.st.feet.forEach((F,k)=>{const e=FB[k?'footR':'footL'].matrixWorld.elements,on=i>40&&L.s.P.grounded&&!F.t.lift;if(on&&lf[k]){sl=Math.max(sl,Math.hypot(e[12]-lf[k][0],e[14]-lf[k][1]));held++}lf[k]=on?[e[12],e[14]]:null})}ok('лапи на бігу не ковзають: '+(sl*100).toFixed(2)+' см/кадр',held>5&&sl<.01);
L.tp(0,40);L.run(9);L.draw();return o}"""
WALK="""()=>{const L=__lumi,W=L.W,o=[],ok=(n,c)=>o.push((c?'ok   ':'FAIL ')+n),$=i=>document.getElementById(i),gone=i=>getComputedStyle($(i)).display==='none';
L.hold(true);localStorage['lumi.v1']='{"v":1,"stones":[0],"finale":false,"memories":[0],"orbs":[1,2],"blossoms":[],"bonds":{},"visits":3,"pos":null,"mute":true}';const before=localStorage['lumi.v1'];
$('walk').click();L.run(5);ok('прогулянка почалась',L.s.mode==='play'&&L.s.walking);ok('світ одразу кольоровий',L.s.dawn>.95&&L.s.rest[3].r===330);ok('на екрані немає завдань, лічильників і тексту',['top','say','act','wings'].every(gone));
Object.assign(L.s.P,{y:L.s.P.y+6,grounded:false,airT:1});let up=L.s.P.y;for(let i=0;i<12;i++){L.run(.25,{jump:true,hold:true});L.run(.05,{jump:false,hold:true})}ok('крила не закінчуються: +'+(L.s.P.y-up).toFixed(0)+' м',L.s.P.y-up>8);let hi=0;for(let i=0;i<160;i++){L.run(.05,{jump:i%4===0,hold:true});hi=Math.max(hi,L.s.P.y)}ok('але є стеля: '+hi.toFixed(0)+' м',hi<70);
L.tp(W.STONES[0].x+2,W.STONES[0].z+2);L.run(.1);ok('камінь відгукується сам',L.world.stones[0].pulse>.5&&!L.s.duet);
const c=W.CREATURES[3];L.tp(c.x+1,c.z);L.run(3);ok('звірятко радіє без кнопки',Object.keys(L.s.S.bonds).length>0);
L.tp(0,40);L.run(2,{my:-1});ok('під лапками ростуть квіти',L.s.S.blossoms.length>0);
const T=L.toys,b=T.BELLS[0],f=T.DANDELIONS[0],q=T.PUDDLES[0];L.tp(b.x,b.z);L.run(.1);ok('дзвоник гойдається',b.ring>.8);L.tp(f.x,f.z);L.run(.1);ok('кульбаба розлітається',f.full===0);L.tp(q.x,q.z);L.run(.1);ok('калюжа хлюпає',q.in);const lo=T.LOTUSES[0],ow=T.OWLS[0];L.tp(lo.x+1.4,lo.z);L.run(1.5);ok('лотос розкривається',lo.open===1);L.tp(ow.x+2,ow.z);L.run(.2);ok('совеня радіє: '+L.s.S.bonds['Совеня'],ow.joy>1&&L.s.S.bonds['Совеня']>=1);
Object.assign(L.s.P,{x:0,z:95,y:5,grounded:false});L.run(7);ok('падіння м\\'яко повертає',L.s.P.grounded&&L.s.mode==='play');
$('menuB').click();ok('у меню є «Час спати», немає стирання',!gone('sleep')&&gone('wipe'));$('sleep').click();L.run(8);ok('вечір: Лумі засинає, світ темніє',L.s.mode==='evening'&&L.s.wake>.95&&L.s.dawn<.35);L.run(7);
ok('повернулись на заставку',L.s.mode==='title'&&!L.s.walking&&document.body.className==='ready');ok('пригода не змінилась',localStorage['lumi.v1']===before);ok('квіти прогулянки збережено',JSON.parse(localStorage['lumi.walk.v1']).blossoms.length>0);
$('start').click();L.run(1);ok('у пригоді іграшок немає',!T.root.visible);ok('пригода продовжується зі свого місця',!L.s.walking&&L.s.S.stones.length===1&&L.s.S.orbs.length===2&&L.s.P.maxBeats===2&&!gone('top')&&L.s.dawn<.3);return o}"""
with sync_playwright() as p:
    b=p.firefox.launch(executable_path=ff,headless=True,timeout=25000)
    def page(full):
        kw=dict(viewport={'width':390,'height':780},has_touch=True) if phone else dict(viewport={'width':1280,'height':720})
        c=b.new_context(**kw);g=c.new_page()
        g.on('console',lambda m:(m.type=='error' or 'ERROR' in m.text or 'INVALID' in m.text) and bad.append(m.text[:500]));g.on('pageerror',lambda e:bad.append('PE '+str(e)))
        if phone: g.add_init_script("const mm=matchMedia.bind(window);window.matchMedia=q=>q.includes('coarse')?{matches:true}:mm(q)")
        if full: g.add_init_script(f"if(!localStorage['lumi.v1'])localStorage['lumi.v1']='{FULL}'")
        if prof: g.add_init_script(f"localStorage['lumi.quality']='{prof}'")
        g.goto(f'http://127.0.0.1:{srv.server_port}/');g.wait_for_function('window.__lumi',timeout=45000);return g
    if what=='shots':
        keep=None # світ після фіналу однаковий, тож сторінку не перезавантажуємо
        for k in only or SH:
            t=time.time();full=SH[k][0] and k!='finale';g=keep if full and keep else page(SH[k][0]);keep=g if full else keep;g.evaluate("()=>{const L=__lumi,W=L.W;"+SH[k][1]+"}");g.wait_for_timeout(1100 if g is not keep or k==(only or list(SH))[0] else 300);g.screenshot(path=f'{out}/{k}{"-phone" if phone else ""}.png');print(k,round(time.time()-t,1),'с',flush=True);full or g.context.close()
    if what=='story':
        g=page(0);r=g.evaluate(STORY);print('\n'.join(r));g.reload();g.wait_for_function('window.__lumi');s=g.evaluate("()=>{const s=__lumi.s;return [s.S.stones.length,s.S.finale,s.S.blossoms.length,s.dawn,document.getElementById('start').textContent,s.S.visits]}")
        print('ok  ' if s[0]==3 and s[1] and s[2]>2 and s[3]==1 else 'FAIL','після перезавантаження світ пам\'ятає:',s)
        if any('FAIL' in x for x in r): bad.append('story')
    if what=='walk':
        r=page(0).evaluate(WALK);print('\n'.join(r))
        if any('FAIL' in x for x in r): bad.append('walk')
    if what=='perf': # живий біг і політ; число — середній і 95-й процентиль тривалості кадру
        M="""async(sec)=>{const a=[];let l=performance.now();await new Promise(r=>{const e=l+sec*1000;const f=n=>{a.push(n-l);l=n;n<e?requestAnimationFrame(f):r()};requestAnimationFrame(f)});a.shift();a.sort((x,y)=>x-y);const s=__lumi.s,m=a.reduce((x,y)=>x+y,0)/a.length;return `${m.toFixed(1)} мс (${(1000/m).toFixed(0)} к/с), p95 ${a[a.length*.95|0].toFixed(1)}, профіль ${s.level}×${s.res.toFixed(2)}, трик. ${(__lumi.info().triangles/1000|0)}k, виклики ${__lumi.info().calls}`}"""
        for q in ([prof] if prof else Q3):
            prof=q;g=page(1);g.click('#start');g.wait_for_timeout(1500);g.evaluate("()=>{__lumi.tp(1,48);__lumi.cam(Math.PI,.16,6.4)}");print(q,'стоїть ',g.evaluate(M,4),flush=True)
            g.keyboard.down('w');g.wait_for_timeout(600);print(q,'біжить ',g.evaluate(M,3.5),flush=True);g.keyboard.up('w');g.evaluate("()=>{__lumi.tp(-20,24);__lumi.cam(Math.PI+.75,.2,7)}");print(q,'озеро  ',g.evaluate(M,3),flush=True);g.context.close()
    b.close()
print('помилки консолі:',bad or 'немає');sys.exit(bool(bad))
