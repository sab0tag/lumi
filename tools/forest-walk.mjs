import { launch, serve } from './chrome.js';
import * as W from '../web/js/forest-world.js';
import assert from 'node:assert/strict';

const server = await serve(), chrome = await launch(), dir = process.env.OUT || 'docs/1.2/forest-friends/';
const wait = ms => new Promise(r => setTimeout(r, ms));
const story = process.argv.includes("--story");
try {
  const p = await chrome.page(server.url+'forest.html',{w:900,h:560});
  const read = expr => p.eval('return '+expr);
  await p.until('window.__lumi && !go.disabled');
  assert.equal(await read("localStorage.getItem('lumi.forest.v1')"),null);
  assert.equal(await read("localStorage.getItem('lumi.forest.v2')"),null);
  await p.eval('go.click()');
  const shot = async name => {
    await wait(350);
    console.log(name,await read("[goal.textContent,say.classList.contains('on') ? say.textContent : '',__lumi.G.full]"));
    if (!story || name==='organ-done') await p.shot(dir+(story?'story-':'')+name+'.jpg');
    assert.deepEqual(p.errors,[]);
  };
 const active = new Set();
 async function keys(...wanted) {
  for (const code of active) if(!wanted.includes(code)){await p.send('Input.dispatchKeyEvent',{code,type:'keyUp'});active.delete(code);}
  for (const code of wanted) if(!active.has(code)){await p.send('Input.dispatchKeyEvent',{code,type:'keyDown'});active.add(code);}
 }
  async function walk({x,z},r=.54){
    let best=Infinity, stale=0;
    for(let i=0;i<550;i++){
      const [a,b,yaw] = await read('[__lumi.P.x,__lumi.P.z,__lumi.rig.yaw]');
      const d=Math.hypot(x-a,z-b);
      if(d<r){await keys();await wait(280);return;}
      if(d<best-.15){best=d;stale=0;}
      const dodge=++stale>14;
      const angle=Math.atan2(x-a,z-b)-yaw+(dodge?1.75:0),fw=Math.cos(angle),rt=-Math.sin(angle);
      await keys(...[Math.abs(fw)>.38 && (fw>0?'KeyW':'KeyS'),Math.abs(rt)>.38 && (rt>0?'KeyD':'KeyA')].filter(Boolean));
      if(stale>29){stale=0;best=Infinity;}
      await wait(50);
    }
    throw Error('walk failed '+[x,z,await read('[__lumi.P.x,__lumi.P.z]')]);
  }
  if(!story){
    for(const [i,q] of W.BELLS.entries()){
      await walk(q,1);
      await p.until('__lumi.G.bells['+i+']',2000);
      console.log('bell',i+1,await read('[__lumi.P.x,__lumi.P.z]'));
      const m=[4,13,18].indexOf(i);
      if(m>=0){
        await walk(W.MEMORIES[m],1);
        await p.until('__lumi.G.memories['+m+']',2000);
        await shot('memory'+m);
        if(m===0) await walk({x:-18,z:31},1);
        if(m===1) await walk({x:-32,z:-32},1);
      }
    }
    await shot('bells');
  }
  if (story) {
    await walk({x:-9,z:37},1);
    await walk({x:-10,z:21},1);
  }
  for(const i of [0,2,1,3]){
    const g=W.GLADES[i];
    if(i===2) await walk({x:-10,z:-10},1);
    if(i===1) await walk({x:7,z:-9},1);
    await walk(i===3?{x:0,z:9}:g,1);
    await shot(g.id+'-ask');
    assert.equal(await read('__lumi.G.active'), i);
    for(const [j,k] of g.song.entries()){
      if(await read('__lumi.G.E['+i+'].k')<=j) await walk(W.STUMPS.find(s=>s.g===i&&s.k===k));
      await p.until('__lumi.G.E['+i+'].k>'+j,2000);
      console.log(g.id,j+1);
    }
    await shot(g.id+'-done');
    assert.equal(await read('__lumi.G.E['+i+'].state'), 'done');
    if (i===3) assert.equal(await read('say.textContent'), 'Ліс співає хором.');
  }
  await p.eval('menu.click()');
  await p.until('!onward.hidden');
  await p.until('JSON.parse(JSON.parse(localStorage["lumi.forest.v2"]).raw).k[3]===6');
  const state = await read('JSON.parse(JSON.parse(localStorage["lumi.forest.v2"]).raw)');
  assert.deepEqual(state.k,W.GLADES.map(g=>g.song.length));
  assert.equal(await read("localStorage.getItem('lumi.forest.v1')"),null);
  console.log(await read('onward.textContent'),state);
  assert.equal(state.bells.filter(Boolean).length, story?0:24);
  assert.equal(state.memories.filter(Boolean).length, story?0:3);
  assert.equal(await read('__lumi.G.full'),!story);
  if(story){
    await p.eval('onward.click()');
    await p.until('location.search.includes("m=lake") && window.__lumi && __lumi.on');
    await shot('lake');
    await p.shot(dir+'lake.jpg');
  } else {
    await p.send('Page.reload');
    await p.until('window.__lumi && __lumi.G.full && !go.disabled && !__lumi.on');
    await p.eval('go.click()');
    await shot('reload');
    await p.send('Page.navigate',{url:server.url+'memories.html?place=forest'});
    await p.until('document.querySelectorAll(".mem b").length===3');
    assert.deepEqual(await read('Array.from(document.querySelectorAll(".mem b"),b=>b.textContent)'),W.MEMORIES.map(q=>q.title));
    assert.deepEqual(await read('Array.from(document.querySelectorAll(".mem p"),b=>b.textContent)'),W.MEMORIES.map(q=>q.text));
    console.log('book',await read('places.innerText'));
    await p.shot(dir+'book.jpg');
  }
  assert.deepEqual(p.errors,[]);
} finally {await chrome.close();server.close();}
