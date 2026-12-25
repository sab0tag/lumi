// Знімки мап для аудиту середовища: очима гравця, з повітря й зверху. node tools/world-audit.js <тека> [мапа...] [--q=high]
import { mkdir } from 'node:fs/promises';
import { launch, serve } from './chrome.js';
const args = process.argv.slice(2), q = args.find((a) => a.startsWith('--q='))?.slice(4) ?? 'high', v = args.find((a) => a.startsWith('--v='))?.slice(4).split(','), [out, ...only] = args.filter((a) => !a.startsWith('--'));
const FULL = '{"v":1,"stones":[0,1,2],"finale":true,"memories":[0],"orbs":[],"blossoms":[],"bonds":{},"visits":1,"pos":null,"mute":true}';
// [x, z, поворот камери, нахил, відстань, висота над землею]
const VIEWS = {
  valley: { start: [0, 50, Math.PI, 0.14, 7], path: [2, 30, Math.PI + 0.25, 0.12, 7], pond: [-20, 24, Math.PI + 0.75, 0.2, 7], houses: [12, 41, 2, 0.16, 7], edge: [40, 38, 0.95, 0.1, 7], plateau: [22, -8, 2.4, 0.08, 7], fly: [4, 52, Math.PI + 0.3, 0.25, 8, 22],
    lookout: [67, -37, 'W.LOOKOUT?.yaw??2.27', 0.06, 6], garden: [-40, -18, -2.2, 0.15, 7], spring: [-22, -33, 0.1, 0.2, 7], bridge: [-36, 36, 2.9, 0.12, 6], cliff: [-17, 11, Math.PI + 0.75, 0.04, 6], tree: [-6, 0, 2.6, 0.05, 8], outfall: [-54, 27, -0.9, 0.2, 7] },
  forest: { start: [0, 40, Math.PI, 0.14, 7], heart: [0, 14, Math.PI, 0.05, 8], edge: [38, 22, 1, 0.12, 7], fly: [0, 40, Math.PI, 0.3, 8, 22] },
  lake: { start: [0, 40, Math.PI, 0.14, 7], shore: [34, 14, -2, 0.12, 7], edge: [-40, -14, -1.9, 0.12, 7], fly: [0, 44, Math.PI, 0.3, 8, 22] },
  village: { start: [0, 38, Math.PI, 0.14, 7], street: [0, 14, Math.PI, 0.1, 8], edge: [36, -10, 1.8, 0.12, 7], fly: [0, 40, Math.PI, 0.3, 8, 22] },
  isles: { start: [null, null, null, 0.14, 7], fly: [null, null, null, 0.3, 8, 22] },
};
const TOP = { valley: 175, forest: 135, lake: 135, village: 130, isles: 330 };
await mkdir(out, { recursive: true }); const site = await serve(process.env.WEB || undefined), c = await launch(), stat = {};
for (const [m, views] of Object.entries(VIEWS)) {
  if (only.length && !only.includes(m)) continue; const valley = m === 'valley', p = await c.page(site.url + (valley ? 'index.html' : m === 'forest' ? 'forest.html' : 'map.html?m=' + m), { init: `localStorage['lumi.quality']='${q}';if(!localStorage['lumi.v1'])localStorage['lumi.v1']='${FULL}'` });
  await p.until('window.__lumi'); if (valley) await p.eval("const L=__lumi;L.begin();L.hold(true);L.run(8)"); else { await p.until("!document.getElementById('go').disabled"); await p.eval("document.getElementById('go').click();const L=__lumi;L.hold(true);L.run(1)"); }
  await p.eval("document.head.insertAdjacentHTML('beforeend','<style>body>*:not(#view){display:none!important}</style>')");
  for (const [k, [x, z, yaw, pitch, dist, up = 0]] of Object.entries(views)) {
    if (v && !v.includes(k)) continue;
    await p.eval(`const L=__lumi,W=L.W,P=L.P??L.s.P,x=${x}??W.SPAWN.x,z=${z}??W.SPAWN.z,g=W.groundAt(x,z);Object.assign(P,{x,y:g.h+${up},z,vx:0,vy:0,vz:0,grounded:${!up},gliding:${!!up}});L.rig.yaw=(${yaw})??Math.atan2(-x,-z);L.rig.pitch=${pitch};L.rig.dist=${dist};L.rig.sd=${dist};L.rig.cut=true;L.draw(40)`);
    await new Promise((r) => setTimeout(r, 250)); await p.shot(`${out}/${m}-${k}.jpg`);
  }
  await p.eval(`const L=__lumi,r=L.rig;r.apply=()=>{r.cam.far=2000;r.cam.fov=50;r.cam.updateProjectionMatrix();r.cam.position.set(0,${TOP[m]},0.5);r.cam.lookAt(0,0,0)};L.draw(3)`); await new Promise((r) => setTimeout(r, 250)); await p.shot(`${out}/${m}-top.jpg`);
  stat[m] = await p.eval(`const L=__lumi;return {q:L.level??L.s.level,info:L.info?.()??{calls:L.gl.info.render.calls,triangles:L.gl.info.render.triangles},mem:L.gl?.info.memory}`); console.log(m, JSON.stringify(stat[m]), 'помилок:', p.errors.length, p.errors.slice(0, 2).join('|')); await p.close();
}
await c.close(); site.close();
