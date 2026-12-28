// Окремий підготовлений профіль формату PR 40. Для проходження без запису див. forest-walk.mjs.
import { launch, serve } from './chrome.js';
import assert from 'node:assert/strict';

const server = await serve(), chrome = await launch(), url = server.url + 'forest.html';
const old = { v:1, k:[3,4,5,6], visits:3, bells:Array(24).fill(1), memories:[1,1,1], pos:[-25,14] };
const init = "localStorage['lumi.forest.v1'] ??= '"+JSON.stringify(old)+"';localStorage['lumi.lake.nest.v1'] ??= '[0,36]';";
try {
  const p = await chrome.page(url,{init,w:900,h:560});
  async function record(name) {
    await p.until('JSON.parse(localStorage["lumi.forest.v2"]).raw !== null');
    const state = await p.eval('return JSON.parse(JSON.parse(localStorage["lumi.forest.v2"]).raw)');
    assert.equal(await p.eval('return localStorage["lumi.lake.nest.v1"]'),'[0,36]');
    console.log(name,state.k,state.bells.filter(Boolean).length,state.memories,'nest [0,36]');
    await p.shot((process.env.OUT || 'docs/1.2/forest-friends/')+name+'.jpg');
    assert.deepEqual(p.errors,[]);
    return state;
  }
  await p.until('window.__lumi && !go.disabled');
  await p.eval('go.click()');
  await p.until('__lumi.G.full && goal.textContent.includes("Усе знайдено") && __lumi.view.bubbles[0].m.visible');
  const migrated = await record('legacy');
  for (const key of ['k','bells','memories']) assert.deepEqual(migrated[key],old[key]);
  assert.equal(migrated.visits,old.visits+1);
  assert.deepEqual(await p.eval('return JSON.parse(localStorage["lumi.forest.v1"])'),old);
  await p.eval("menu.click();window.orig=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error('quota')};again.click();again.click()");
  await p.until('pP.textContent.includes("Не вдалося") && __lumi.G.full');
  assert.deepEqual((await record('quota')).k,old.k);
  await p.eval('Storage.prototype.setItem=window.orig;again.click()');
  await p.until('__lumi.on && !__lumi.G.begun && !__lumi.view.bubbles[0].m.visible');
  const fresh = await record('replay');
  assert.equal(await p.eval('return localStorage.getItem("lumi.forest.v1")'),null);
  assert.deepEqual(fresh.k,[0,0,0,0]);
  assert.ok([...fresh.bells,...fresh.memories].every(v=>v===0));
  await p.close();
  const guest = await chrome.page(url,{init:init+"sessionStorage['lumi.guest.v1']='1'"});
  await guest.until('location.pathname==="/index.html"');
  assert.deepEqual(await guest.eval('return JSON.parse(localStorage["lumi.forest.v1"])'),old);
  console.log('guest redirected, old profile unchanged');
} finally {await chrome.close();server.close();}
