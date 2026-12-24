// Іграшки прогулянки: кульбаби, дзвоники, калюжі. Де вони стоять і коли відгукуються. Чиста логіка, без Three.js.
import * as W from './world.js';
import { TOYS } from './config.js';
const D = (x, z, o) => Math.hypot(x - o.x, z - o.z), R = W.rng(919);
/** Наскільки земля нерівна в колі радіуса r. */
export const rough = (x, z, r) => { let lo = Infinity, hi = -Infinity; for (let i = 0; i < 8; i++) { const h = W.terrainRaw(x + Math.cos(i * 0.785) * r, z + Math.sin(i * 0.785) * r); lo = Math.min(lo, h); hi = Math.max(hi, h); } return hi - lo; };
const clear = (x, z, pad) => Math.hypot(x, z) < W.edge(Math.atan2(z, x)) - 3 && D(x, z, W.POND) > W.POND.r + 3 + pad && !W.SOLIDS.some((o) => D(x, z, o) < o.r + 0.5 + pad) && !W.BUSHES.some((o) => D(x, z, o) < o.s + 0.4 + pad);
/** Точка на відстані s уздовж стежки, зсунута на off убік. */
function along(path, s, off = 0) { for (let i = 1; i < path.length; i++) { const [ax, az] = path[i - 1], [bx, bz] = path[i], l = Math.hypot(bx - ax, bz - az); if (s <= l) return { x: ax + (bx - ax) * s / l - (bz - az) / l * off, z: az + (bz - az) * s / l + (bx - ax) / l * off }; s -= l; } return null; }
const grounded = (o) => ({ ...o, y: W.terrainRaw(o.x, o.z) });

/** Ряди дзвоників край стежки: пробіжиш уздовж — зазвучить мелодія, назад — навпаки. */
export const BELLS = TOYS.rows.flatMap(([p, from, off], row) => TOYS.scale.map((note, i) => ({ ...grounded(along(W.PATHS[p], from + i * TOYS.step, off)), note, row, i, near: false, ring: 0, dx: 0, dz: 1 })));
/** Калюжі лежать на стежках, де земля найрівніша. */
export const PUDDLES = (() => {
  const all = []; W.PATHS.forEach((p) => { for (let s = 4; ; s += 0.7) { const o = along(p, s); if (!o) break; if (clear(o.x, o.z, 0.8) && D(o.x, o.z, W.SPAWN) > 5) all.push({ ...o, k: rough(o.x, o.z, 1.2) }); } });
  const out = []; for (const o of all.sort((a, b) => a.k - b.k)) if (out.length < TOYS.puddles && !out.some((q) => D(o.x, o.z, q) < 9)) out.push({ ...grounded(o), r: 1 + R() * 0.45, a: R() * 6.28, in: false, t: 0 }); return out;
})();
/** Кульбаби ростуть латками на луках поруч зі стежками. */
export const DANDELIONS = (() => {
  const out = [], spots = [], ok = (x, z) => { const p = W.pathDist(x, z); return p > 1.9 && p < 9 && clear(x, z, 0) && rough(x, z, 0.5) < 0.6 && !BELLS.some((b) => D(x, z, b) < 1.3); };
  for (let k = 0; k < 4000 && spots.length < TOYS.patches; k++) { const a = R() * 6.283, d = Math.sqrt(R()) * 58, x = Math.cos(a) * d, z = Math.sin(a) * d; if (ok(x, z) && !spots.some((s) => D(x, z, s) < 11)) spots.push({ x, z }); }
  for (const s of spots) for (let k = 0, n = 0; k < 90 && n < TOYS.perPatch; k++) { const a = R() * 6.283, d = Math.sqrt(R()) * 2.6, x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d; if (ok(x, z) && !out.some((o) => D(x, z, o) < 0.62)) { out.push({ ...grounded({ x, z }), h: 0.62 + R() * 0.26, s: 0.85 + R() * 0.35, ph: R() * 6.28, full: 1, wait: 0 }); n++; } }
  return out;
})();

/** Лотоси на березі озера: поруч розкриваються, коли відійдеш — стуляються. */
export const LOTUSES = (() => { const out = []; for (let k = 0; k < 400 && out.length < TOYS.lotuses; k++) { const a = R() * 6.283, d = W.POND.r + 1.9 + R() * 1.3, x = W.POND.x + Math.cos(a) * d, z = W.POND.z + Math.sin(a) * d; if (W.terrainRaw(x, z) < W.POND.level + 0.2 || rough(x, z, 0.4) > 0.8 || out.some((o) => D(x, z, o) < 5) || W.SOLIDS.some((o) => D(x, z, o) < o.r + 0.7) || W.BUSHES.some((o) => D(x, z, o) < o.s + 0.5)) continue; out.push({ ...grounded({ x, z }), a: R() * 6.28, s: 2 + R() * 0.5, open: 0, near: false }); } return out; })();
/** Совенята сидять на великих валунах, найближчих до стежок. */
export const OWLS = (() => { const out = []; for (const o of W.SOLIDS.filter((s) => s.rock).sort((a, b) => W.pathDist(a.x, a.z) - W.pathDist(b.x, b.z))) if (out.length < TOYS.owls && !out.some((q) => D(o.x, o.z, q) < 10)) out.push({ x: o.x, z: o.z, y: W.groundAt(o.x, o.z).h, yaw: 0, joy: 0, wait: 0, lift: 0 }); return out; })();

/** Один крок: повертає, що щойно зачепили. P — Лумі. */
export function stepToys(P, dt) {
  const ev = [], sp = Math.hypot(P.vx, P.vz), lx = sp > 0.5 ? P.vx / sp : Math.sin(P.yaw), lz = sp > 0.5 ? P.vz / sp : Math.cos(P.yaw), up = (o) => P.y - o.y;
  for (const b of BELLS) { const on = D(P.x, P.z, b) < TOYS.bell && up(b) > -1 && up(b) < 1.4; b.ring = Math.max(0, b.ring - dt / TOYS.ring); if (on && !b.near) { b.ring = 1; b.dx = lx; b.dz = lz; ev.push({ kind: 'bell', o: b }); } b.near = on; }
  // і легкий вітер від крил здуває пух
  for (const f of DANDELIONS) { if (f.wait > 0) f.wait -= dt; else if (f.full < 1) f.full = Math.min(1, f.full + dt / TOYS.grow); else if (D(P.x, P.z, f) < (P.gliding ? 1.3 : 0.75) && up(f) > -1 && up(f) < (P.gliding ? 2.4 : 1.2)) { f.full = 0; f.wait = TOYS.regrow; ev.push({ kind: 'fluff', o: f, dx: lx, dz: lz, sp }); } }
  for (const q of PUDDLES) { const on = P.grounded && D(P.x, P.z, q) < q.r * 0.92 && Math.abs(up(q)) < 0.6; q.t -= dt; if (on && !q.in) { q.t = 0.2; ev.push({ kind: 'splash', o: q, k: W.clamp(0.35 + sp / 14 + (P.landT < 0.1 ? P.landV / 11 : 0), 0.4, 1.5) }); } else if (on && sp > 1 && q.t <= 0) { q.t = 0.2; ev.push({ kind: 'splash', o: q, k: 0.3 }); } q.in = on; }
  ev.push(...stepFriends(P, dt)); return ev;
}
/** Лотоси й совенята: на прогулянці одразу, у пригоді — подяка мешканців. */
export function stepFriends(P, dt, lotuses = true, owls = true) {
  const ev = [], up = (o) => P.y - o.y;
  if (lotuses) for (const f of LOTUSES) { const d = D(P.x, P.z, f), was = f.near; f.near = Math.abs(up(f)) < 3 && d < (was ? TOYS.lotusFar : TOYS.lotusNear); if (f.near && !was && f.open < 0.3) ev.push({ kind: 'lotus', o: f }); f.open = W.clamp(f.open + (f.near ? dt : -dt) / TOYS.lotusTime); }
  if (owls) for (const b of OWLS) { const d = D(P.x, P.z, b), by = Math.abs(up(b)) < 3; b.joy = Math.max(0, b.joy - dt); b.wait -= dt; b.lift = W.damp(b.lift, by && d < 1 ? 1.7 : 0, 5, dt); if (d < 14) { const y = Math.atan2(P.x - b.x, P.z - b.z) - b.yaw; b.yaw += Math.atan2(Math.sin(y), Math.cos(y)) * Math.min(1, dt * 3); } if (by && d < TOYS.owlNear && b.wait <= 0) { b.joy = 1.8; b.wait = TOYS.owlRest; ev.push({ kind: 'owl', o: b }); } }
  return ev;
}
/** Нова прогулянка: усе знову на місці. */
export function resetToys() { for (const b of BELLS) Object.assign(b, { near: false, ring: 0 }); for (const f of DANDELIONS) Object.assign(f, { full: 1, wait: 0 }); for (const q of PUDDLES) Object.assign(q, { in: false, t: 0 }); for (const f of LOTUSES) Object.assign(f, { open: 0, near: false }); for (const b of OWLS) Object.assign(b, { joy: 0, wait: 0, lift: 0 }); }
