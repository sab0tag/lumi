import { launch, serve } from './chrome.js';
import * as W from '../web/js/lake-world.js';
import assert from 'node:assert/strict';
const server = await serve(), chrome = await launch(), url = server.url + 'map.html?m=lake';
const wait = ms => new Promise(r => setTimeout(r, ms));
try {
 const p = await chrome.page(url,{w:960,h:600});
 const read = expr => p.eval('return '+expr);
 const start = async () => { await p.until('window.__lumi && !document.querySelector("#go").disabled'); await p.eval('document.querySelector("#go").click()'); await wait(700); };
 const shot = async name => {
  console.log(name,JSON.stringify(await read("((L)=>[L.G.got,L.G.done,L.G.full,goal.textContent,say.textContent,localStorage['lumi.lake.v1']])(__lumi)")));
  await p.shot('docs/1.2/lake-friends/'+name+'.jpg');
  assert.deepEqual(p.errors,[]);
 };
 const active = new Set();
 async function keys(...wanted) {
  for (const code of active) if(!wanted.includes(code)){await p.send('Input.dispatchKeyEvent',{code,type:'keyUp'});active.delete(code);}
  for (const code of wanted) if(!active.has(code)){await p.send('Input.dispatchKeyEvent',{code,type:'keyDown'});active.add(code);}
 }
 async function walk({x,z},r=.65){
  for(let i=0;i<450;i++){
   const [a,b,yaw] = await read('[__lumi.P.x,__lumi.P.z,__lumi.rig.yaw]');
   const d=Math.hypot(x-a,z-b);
   if(d<r){await keys();await wait(400);return;}
   if(i%80===79)console.log('walk',a,b,d);
   const angle=Math.atan2(x-a,z-b)-yaw,fw=Math.cos(angle),rt=-Math.sin(angle);
   await keys(...[Math.abs(fw)>.38 && (fw>0?'KeyW':'KeyS'),Math.abs(rt)>.38 && (rt>0?'KeyD':'KeyA'),i%55===54&&'Space'].filter(Boolean));
   await wait(55);
  }
  throw Error('walk failed');
 }
 await start();
 for(const [i,k] of [[0,1],[1,3],[2,2]]){
  const s=W.stonesOf(i)[k];
  await walk(W.FRIENDS[i],3);
  await shot(i+'-ask');
  await walk(s);
  await p.until('__lumi.G.stone && (__lumi.G.stone.g!==2 || __lumi.G.star.at===__lumi.G.stone.k)',10000);
  await keys('KeyE');await keys();await wait(800);
  assert.equal(await read('__lumi.G.got['+i+']'),1);
  await shot(i+'-help');
 }
 await walk({x:0,z:28},1);
 await walk({x:0,z:0},1);
 await shot('arch');
 await p.until('!pause.hidden');
 await shot('end');
} finally {await chrome.close();server.close();}
