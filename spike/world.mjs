// Спільний опис ділянки для всіх рушіїв: справжній рельєф, валуни й дерева гри.
import * as W from '../web/js/world.js';
export const C = { x: -6, z: 34 }, SIZE = 64, N = 128;
export const h = (x, z) => W.terrainRaw(x, z);
export const near = (o) => Math.abs(o.x - C.x) < SIZE / 2 - 1 && Math.abs(o.z - C.z) < SIZE / 2 - 1;
export const rocks = W.ROCKS.filter((r) => r.s > 0.6 && near(r)).map((r) => ({ x: r.x, y: r.y + 0.1 * r.s, z: r.z, r: 0.85 * r.s, ry: 0.8 * r.s }));
export const posts = [...W.TREES.map((t) => ({ x: t.x, z: t.z, y: t.y, r: 0.42 * t.s, h: 3 * t.s })), ...W.STONES.map((s) => ({ x: s.x, z: s.z, y: s.y, r: 0.95, h: 3 })), ...W.HOUSES.map((s) => ({ x: s.x, z: s.z, y: h(s.x, s.z), r: s.r * 0.95, h: s.r * 2.4 }))].filter(near);
export const SHROOM = { x: -4.5, z: 44, r: 1.7, h: 1.5 }; SHROOM.y = h(SHROOM.x, SHROOM.z) + SHROOM.h;
/** Опуклий «валун» із детермінованих точок. */
export function hull(r, ry, seed = 1) { const p = []; let s = seed * 9301 + 49297; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280; for (let i = 0; i < 26; i++) { const u = 1 - 2 * (i + 0.5) / 26, a = i * 2.39996, q = Math.sqrt(1 - u * u), k = 0.86 + rnd() * 0.14; p.push(Math.cos(a) * q * r * k, u * ry * k, Math.sin(a) * q * r * k); } return new Float32Array(p); }
/** Рухомі предмети: кулі (горіхи), ящики-колоди, камінці. */
export function props(n, spread = 18, up = 3) { const o = []; let s = 77; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280; for (let i = 0; i < n; i++) { const x = C.x + (r() - 0.5) * spread, z = C.z + (r() - 0.5) * spread, k = i % 3, e = 0.18 + r() * 0.16; o.push({ kind: ['ball', 'box', 'hull'][k], x, z, y: h(x, z) + up + r() * 4 + i * 0.01, r: e, seed: i + 1 }); } return o; }
