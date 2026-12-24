// Готує дані для Unity з браузерної версії: розстановку ділянки, еталонний рух і моделі зі звичайним атрибутом кольору.
// node unity-spike/tools/export.mjs
import fs from 'node:fs'; import * as W from '../../web/js/slice-world.js'; import { HEIGHTS } from '../../web/js/slice-heights.js'; import { createPlayer, stepPlayer } from '../../web/js/player.js';
const root = new URL('../', import.meta.url), here = (p) => new URL(p, root), L = [], add = (...a) => L.push(a.join(' '));
add('pond', W.POND.x, W.POND.z, W.POND.r, W.POND.now); add('house', W.HOUSE.x, W.HOUSE.y, W.HOUSE.z, W.HOUSE.s, W.HOUSE.a); add('spawn', W.SPAWN.x, W.SPAWN.z); add('here', W.HERE.x, W.HERE.y, W.HERE.z);
W.PATH.forEach((p) => add('path', ...p)); W.PATH2.forEach((p) => add('path2', ...p));
for (const [k, g] of Object.entries(HEIGHTS)) add('heights', k, g.x0, g.z0, g.step, g.nx, g.nz, ...g.h.map((v) => v ?? '_'));
for (const m of [W.CLIFF, ...W.ROCKS, ...W.ISLES]) add('model', ...m);
for (const t of W.TREES) add('tree', t.k, t.x, t.y, t.z, t.s, t.a); W.BUSHES.forEach((b) => add('bush', 'bush' + b.c, b.x, b.y, b.z, b.s, 0)); W.LANTERNS.forEach(([x, z, a]) => add('lantern', 'lantern', x, W.terrainRaw(x, z), z, 1, a));
W.SOLIDS.forEach((s) => add('solid', s.x, s.z, s.r, s.y0, s.top)); W.UPDRAFTS.forEach((u) => add('draft', u.x, u.z, u.r, u.top, u.y0));
fs.writeFileSync(here('Assets/Lumi/Resources/slice.txt'), L.join('\n') + '\n');

// ---------- еталон: ввід на кожен крок і стан кожні 15 кроків ----------
const T = [], dt = 1 / 60; let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, to = (p, x, z) => { const d = Math.hypot(x - p.x, z - p.z) || 1; return [(x - p.x) / d, (z - p.z) / d]; };
const S = { // сценарій: функція вводу
  'біг-вода': () => { const P = [[0.6, 8], [-1.4, 2], [-3.4, 3.2], [2.2, 0.6], [4.4, -7.5], [9.5, -6.5], [11, 2], [3.4, 1.4]]; let i = 0; return (p) => { if (Math.hypot(P[i][0] - p.x, P[i][1] - p.z) < 1.1) i = (i + 1) % P.length; const [x, z] = to(p, ...P[i]); return { x, z, sprint: true }; }; },
  'потік-острів': () => { const u = W.UPDRAFTS[0]; let up = true; return (p, n) => { if (up && p.y > u.top - 5) up = false; const [x, z] = up ? to(p, u.x, u.z) : to(p, W.HERE.x + 5.5, W.HERE.z + 5); return { x, z, jump: n === 2, hold: up || Math.hypot(W.HERE.x - p.x, W.HERE.z - p.z) > 8 }; }; },
  // напрямок повільно пливе, як у стіка: за сталого напрямку flight.js здригає курс на ~0,2° залежно від останнього біта округлення (див. ADR)
  ...Object.fromEntries([1, 2, 3].map((k) => ['випадково ' + k, () => { let a = 0, hold = false, sprint = false, dive = false; return () => { let jump = false; a += 0.004; if (rnd() < 0.03) a = rnd() * 6.283; const x = Math.cos(a), z = Math.sin(a); if (rnd() < 0.06) { hold = !hold; jump = hold; } if (rnd() < 0.01) sprint = !sprint; if (rnd() < 0.02) dive = !dive; return { x, z, jump, hold, sprint, dive }; }; }])),
};
for (const [name, make] of Object.entries(S)) { const p = createPlayer(W), f = make(); p.maxBeats = p.beats = 2; T.push('# ' + name); for (let i = 0; i < (name.startsWith('випадково') ? 5400 : 1800); i++) { const c = { x: 0, z: 0, jump: false, hold: false, sprint: false, dive: false, ...f(p, i) }; const ev = stepPlayer(p, c, dt, 3, W); const b = [c.jump, c.hold, c.sprint, c.dive].map(Number).join(''); T.push(`${c.x} ${c.z} ${b}` + (i % 15 === 14 ? ` ${p.x} ${p.y} ${p.z} ${p.vx} ${p.vy} ${p.vz} ${p.yaw} ${[p.grounded, p.gliding, p.diving, p.swimming].map(Number).join('')} ${p.beats}` : '')); } }
fs.writeFileSync(here('Assets/Lumi/Tests/trace.txt'), T.join('\n') + '\n');

// ---------- моделі ----------
// _C -> COLOR_0 (імпортери пропускають власні атрибути); квантовані нормалі й позиції -> float (Godot не читає KHR_mesh_quantization)
const SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }, READ = { 5120: 'readInt8', 5121: 'readUInt8', 5122: 'readInt16LE', 5123: 'readUInt16LE', 5126: 'readFloatLE' }, MAX = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };
for (const n of ['hero', 'gear', 'oak', 'trees', 'rocks', 'cliff', 'island', 'house']) {
  const b = fs.readFileSync(new URL(`../../assets-src/proto-${n}.glb`, import.meta.url)), len = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + len)), bin = b.subarray(28 + len), out = [bin]; let end = bin.length;
  const float3 = (id) => { const a = j.accessors[id], v = j.bufferViews[a.bufferView], c = a.componentType; if (c === 5126) return; const step = v.byteStride ?? SIZE[c] * 3, o = Buffer.alloc(a.count * 12), at = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < a.count; i++) for (let k = 0; k < 3; k++) { let q = bin[READ[c]](at + i * step + k * SIZE[c]); if (a.normalized) q = Math.max(-1, q / MAX[c]); q = Math.fround(q); o.writeFloatLE(q, i * 12 + k * 4); lo[k] = Math.min(lo[k], q); hi[k] = Math.max(hi[k], q); } while (end % 4) { out.push(Buffer.alloc(1)); end++; } j.bufferViews.push({ buffer: 0, byteOffset: end, byteLength: o.length, target: 34962 }); out.push(o); end += o.length; j.accessors[id] = { bufferView: j.bufferViews.length - 1, componentType: 5126, count: a.count, type: 'VEC3', min: lo, max: hi }; };
  for (const m of j.meshes) for (const p of m.primitives) { if (p.attributes._C !== undefined) { p.attributes.COLOR_0 = p.attributes._C; delete p.attributes._C; } float3(p.attributes.POSITION); float3(p.attributes.NORMAL); }
  for (const k of ['extensionsUsed', 'extensionsRequired']) if (j[k]) { j[k] = j[k].filter((x) => x !== 'KHR_mesh_quantization'); if (!j[k].length) delete j[k]; }
  while (end % 4) { out.push(Buffer.alloc(1)); end++; } j.buffers[0].byteLength = end; let s = JSON.stringify(j); while (Buffer.byteLength(s) % 4) s += ' '; const J = Buffer.from(s), h = Buffer.alloc(20), t = Buffer.alloc(8); h.write('glTF', 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + J.length + end, 8); h.writeUInt32LE(J.length, 12); h.write('JSON', 16); t.writeUInt32LE(end, 0); t.write('BIN\0', 4);
  fs.writeFileSync(here(`Assets/Lumi/Models/${n}.glb`), Buffer.concat([h, J, t, ...out]));
}
console.log('slice.txt', L.length, 'рядків; trace.txt', T.length, 'рядків; моделей 8');
