import { launch, serve } from './chrome.js';
import assert from 'node:assert/strict';
const server = await serve(), chrome = await launch(), url = server.url + 'map.html?m=lake';
const old = { v:1, got:[1,1,1], done:true, full:true, visits:3, shells:Array(20).fill(1), memories:[1,1,1], pos:[0,36] };
const init = "localStorage['lumi.lake.v1'] ??= '"+JSON.stringify(old)+"';localStorage['lumi.lake.nest.v1'] ??= '[0,36]';";
try {
  const p = await chrome.page(url,{init});
  async function record(name) {
    console.log(name,await p.eval("return [location.pathname,localStorage['lumi.lake.v1'],localStorage['lumi.lake.nest.v1'],document.querySelector('#pP')?.textContent]"));
    await p.shot('docs/1.2/lake-friends/'+name+'.jpg');
    assert.deepEqual(p.errors,[]);
  }
  await p.until('window.__lumi && !go.disabled');
  await p.eval('go.click()');
  await p.until('__lumi.G.full && goal.textContent.includes("Усе знайдено")');
  await record('legacy');
  await p.eval("menu.click();window.orig=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error('quota')};again.click();again.click()");
  await p.until('pP.textContent.includes("Не вдалося") && __lumi.G.full && JSON.parse(localStorage["lumi.lake.v1"]).full');
  await record('quota');
  await p.eval('Storage.prototype.setItem=window.orig;again.click()');
  await p.until('__lumi.on && !__lumi.G.found && localStorage["lumi.lake.nest.v1"]==="[0,36]" && !JSON.parse(localStorage["lumi.lake.v1"]).full');
  await record('replay');
  await p.close();
  const book = await chrome.page(server.url+'memories.html?place=lake',{init});
  await book.until('document.querySelectorAll(".mem b").length===3');
  console.log('book',await book.eval('return places.innerText'));
  await book.shot('docs/1.2/lake-friends/book.jpg');
  await book.close();
  const guest = await chrome.page(url,{init:init+"sessionStorage['lumi.guest.v1']='1'"});
  await guest.until('location.pathname==="/index.html"');
  assert.deepEqual(await guest.eval('return JSON.parse(localStorage["lumi.lake.v1"])'),old);
  console.log('guest redirected, old profile unchanged');
} finally {await chrome.close();server.close();}
