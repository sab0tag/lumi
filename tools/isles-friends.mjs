import { launch, serve } from './chrome.js';
import assert from 'node:assert/strict';
let chrome;
const server = await serve(), url = server.url + 'map.html?m=isles';
const dir = 'docs/1.2/isles-friends/';
const saved = `JSON.parse(JSON.parse(localStorage['lumi.isles.v2']).raw)`;
const init = `localStorage['lumi.quality']='low';localStorage['lumi.lake.nest.v1']='[30,30]';
localStorage['lumi.village.v1']=JSON.stringify({v:1,lit:[true,true,true,true],visits:1});`;
async function start(extra='') {
  chrome = await launch();
  const p = await chrome.page(url,{w:960,h:600,init:init+extra});
  await p.until('window.__lumi && !go.disabled',30000).catch(async e=>{console.log(await p.eval('return [location.pathname,document.body.innerText]'));throw e});
  await p.eval('__lumi.hold(true);go.click();__lumi.run(1/60);if(!await (await import("./js/offline.js")).ready || !await __lumi.X.persist()) throw Error("offline/save")');
  return p;
}
async function shot(p,name) {
  console.log(name,await p.eval('if(window.__lumi?.G?.S) {__lumi.draw(6);return [goal.textContent,say.textContent]}'));
  await p.eval('await Promise.all(document.getAnimations().filter(a=>a instanceof CSSTransition).map(a=>a.finished.catch(()=>{})))');
  await p.shot(dir+name+'.jpg');
  assert.deepEqual(p.errors,[]);
}
// In-page controller uses only keyboard events and fixed simulation steps.
function flight(full) {
  const L=window.__lumi, {P:p,G,W}=L, S=G.S, pressed=new Set();
  function key(code,on) {
    if (!!on===pressed.has(code)) return;
    if(on) pressed.add(code); else pressed.delete(code);
    window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code}));
  }
  let frame=0, wait=0;
  const order=[[0,1,2,3,4,5],[8,7,6,9,10,11],[13,12,17,16,15,14],[20,21,22,23,18,19]];
  return () => {
    const before=G.mills;
    for(let i=0;i<6000 && L.on;i++,frame++){
      const j=G.mills;
      let g=G.guide(p)??W.HOME;
      if(full){
        const k=order[j].find(k=>!S.feathers[k]);
        const m=j && !S.memories[j-1] && (k==null || k===17 || k===18);
        const find=m?W.MEMORIES[j-1]:W.FEATHERS[k];
        if(find) g={...find,kind:'walk'};
      }
      const d=W.D(p.x,p.z,g), a=Math.atan2(g.x-p.x,g.z-p.z), angle=a-L.rig.yaw;
      const move=!(g.kind==='draft' && d<.8);
      key('KeyW',move && Math.cos(angle)>.383); key('KeyS',move && Math.cos(angle)<-.383);
      key('KeyA',move && Math.sin(angle)>.383); key('KeyD',move && Math.sin(angle)<-.383);
      const brink=!Number.isFinite(W.groundAt(p.x+Math.sin(a)*2.5,p.z+Math.cos(a)*2.5,p.y+1).h);
      const jump=p.grounded ? brink || (g.kind==='draft' && d<3) : p.vy < -1 && !p.inDraft && p.beats && wait<=0 && g.y>p.y-d/6 && g.kind!=='dive';
      if(jump && g.kind!=='walk'){key('Space',false);wait=30;}
      key('Space',g.kind!=='walk' && (jump || !p.grounded));
      key('ShiftLeft',g.kind==='dive' && p.y>16);
      wait--; L.run(1/60);
      if(j!==G.mills || G.done || i===5999) return [frame,p.x,p.y,p.z,G.mills,G.done,S.feathers.filter(Boolean).length,S.memories.filter(Boolean).length,S.full,g.kind,g.x,g.z];
    }
  };
}
try {
 for(const mode of ['story','full']){
  const p=await start();
  await shot(p,mode+'-start');
  await p.eval('window.fly=('+flight+')('+(mode==='full')+')');
  for(let i=1;i<=4;i++){
    const result=await p.eval('return fly()');
    console.log(result);
    await shot(p,mode+i);
    const reply = await p.eval('return say.textContent');
    assert.ok(reply.startsWith(['Дракончик','Зграя','Сплюша','Сплюша'][i-1]));
    assert.equal(await p.eval(`if(!await __lumi.X.persist()) throw Error('save');return ${saved}.mills.filter(Boolean).length`), Math.min(i,3));
    assert.equal(result[4],Math.min(i,3));
    if(i===4) assert.deepEqual(result.slice(5,9),mode==='full'?[true,24,3,true]:[true,0,0,false]);
  }
  await p.eval("for(const code of ['KeyW','KeyA','KeyS','KeyD','Space','ShiftLeft']) window.dispatchEvent(new KeyboardEvent('keyup',{code}));__lumi.run(20)");
  assert.equal(await p.eval('return __lumi.G.ended'),true);
  if(mode==='full'){
    await p.send('Page.reload');
    await p.until('window.__lumi && !go.disabled && __lumi.G.S.full');
    await p.eval('go.click();__lumi.hold(true);__lumi.run(.1)');
    await shot(p,'reload');
    await p.send('Page.navigate',{url:server.url+'memories.html?place=isles'});
    await p.until('document.querySelectorAll(".mem b").length===3');
    console.log('book',await p.eval('return [...document.querySelectorAll(".mem b")].map(b=>b.textContent)'));
    await p.shot(dir+'book.jpg');
  }
  await chrome.close();
  chrome = null;
 }
 const old = await start(`localStorage['lumi.isles.v1']=JSON.stringify({v:1,mills:[true,true,true],arch:true,rings:[true,true],visits:3})`);
 await shot(old,'legacy');
 assert.deepEqual(await old.eval('return [__lumi.G.done,__lumi.G.request,__lumi.G.S.full]'),[true,null,false]);
 await old.eval(`menu.click();window.original=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw new DOMException('quota','QuotaExceededError')};again.click();again.click()`);
 await old.until('!again.disabled');
 assert.equal(await old.eval(`return pP.textContent.includes("Не вдалося") && __lumi.G.done && ${saved}.arch`),true);
 await old.shot(dir+'quota.jpg');
 await old.eval('Storage.prototype.setItem=original;again.click()');
 await old.until('!again.disabled && __lumi.on');
 await old.eval('__lumi.run(.1)');
 await shot(old,'replay');
 assert.deepEqual(await old.eval('return [__lumi.G.mills,localStorage["lumi.lake.nest.v1"],JSON.parse(localStorage["lumi.village.v1"]).lit]'),[0,'[30,30]',[true,true,true,true]]);
 await old.eval(`Storage.prototype.setItem=()=>{throw new DOMException('quota','QuotaExceededError')};window.fly=(${flight})(false);fly()`);
 await old.until('say.textContent.includes("Не вдалося")');
 await shot(old,'retry');
 assert.deepEqual(await old.eval(`return [__lumi.G.mills, ${saved}.mills[0]]`),[1,false]);
 await old.eval('Storage.prototype.setItem=original;__lumi.run(9)');
 await old.until(`${saved}.mills[0]`);
 console.log('retry saved, nest and village preserved');
 await old.close();
 const guest=await chrome.page(url,{init:init+"sessionStorage['lumi.guest.v1']='1'"});
 await guest.until('location.pathname==="/index.html"');
 assert.equal(await guest.eval('return localStorage.getItem("lumi.isles.v2")'),null);
 console.log('guest redirected',await guest.eval('return location.pathname'));
 await guest.close();
} finally {await chrome?.close();server.close();}
