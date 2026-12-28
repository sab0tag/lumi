// Швидкість мап: node tools/perf-maps.js [low|medium|high|mobile] [web старої версії] [мапи через кому]. Версії йдуть по черзі. «мс» — повний кадр із чеканням на відеокарту, верхня межа.
import { launch, serve } from './chrome.js';
const [q = 'high', old, only = 'forest,lake,village,isles'] = process.argv.slice(2), mob = q === 'mobile', c = await launch({ uncapped: true }), T = {}, sites = [...(old ? [['було', await serve(old)]] : []), ['стало', await serve()]];
const med = (a, f = 0.5) => +a.sort((x, y) => x - y)[Math.floor(a.length * f)].toFixed(1);
for (const m of only.split(',')) {
  const pages = {}; T[m] = {};
  for (const [n, s] of sites) { const t0 = Date.now(), p = pages[n] = await c.page(s.url + (m === 'forest' ? 'forest.html' : 'map.html?m=' + m), { w: mob ? 844 : 1920, h: mob ? 390 : 1080, dpr: mob ? 2 : 1, touch: mob, init: `localStorage['lumi.quality']='${q}'` }); await p.until("window.__lumi&&!document.getElementById('go').disabled"); T[m][n + ' вхід, с'] = +((Date.now() - t0) / 1000).toFixed(1); await p.eval("document.getElementById('go').click();const L=__lumi;L.hold(true);L.run(1)"); }
  const t = {}, u = {};
  for (let r = 0; r < 3; r++) for (const [n] of r % 2 ? [...sites].reverse() : sites) for (const [yaw, up] of [[0, 0], [2.1, 0], [4.2, 0], [0, 14]]) {
    const v = await pages[n].eval(`return (()=>{const L=__lumi,P=L.P,W=L.W;Object.assign(P,{x:W.SPAWN.x,z:W.SPAWN.z,y:W.groundAt(W.SPAWN.x,W.SPAWN.z).h+${up},vx:0,vy:0,vz:0,grounded:${!up},gliding:${!!up}});L.rig.yaw=Math.atan2(-P.x,-P.z)+${yaw};L.rig.pitch=.14;L.rig.cut=true;L.draw(6);const gl=L.gl.getContext(),px=new Uint8Array(4),t=[],u=[];for(let i=0;i<10;i++){const a=performance.now();L.draw(1);u.push(performance.now()-a);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);t.push(performance.now()-a);}return [t,u]})()`); (t[n] ??= []).push(...v[0]); (u[n] ??= []).push(...v[1]);
  }
  for (const [n] of sites) Object.assign(T[m], { [n + ' мс']: med(t[n]), [n + ' p95']: med(t[n], 0.95), [n + ' cpu']: med(u[n]) }); for (const p of Object.values(pages)) await p.close();
}
console.log(q); console.table(T); await c.close(); process.exit();
