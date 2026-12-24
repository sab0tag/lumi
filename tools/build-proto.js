// node tools/build-proto.js [назва] → assets-src/proto-*.glb. Моделі Phase 1 для web/lab.html; у гру не потрапляють до затвердження стилю.
import { writeFileSync } from 'node:fs';
import { smin, smax, n3, fbm3, ell, ball, cap, rbox, tube, blend, mesh, glb } from './sdf.js';
import { TREES } from '../web/js/proto-trees.js';
const S = (h) => [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * Math.min(1, Math.max(0, t))), st = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const color = (m, f) => { m.C = new Float32Array(m.P.length); for (let i = 0; i < m.P.length; i += 3) m.C.set(f(m.P[i], m.P[i + 1], m.P[i + 2], m.N[i], m.N[i + 1], m.N[i + 2], m.AO[i / 3]), i); return m; };
const make = (name, f, lo, hi, h, col, o) => { const m = mesh(f, lo, hi, h, o); m.name = name; color(m, col); console.log(name.padEnd(12), m.I.length / 3, 'трик.'); return m; };
const near = (list) => list.reduce((a, b) => (b[0] < a[0] ? b : a))[1];
const MOSS = S('#8c9e3f'), MOSS2 = S('#54702c'), STONE = S('#aaa39c'), STONE2 = S('#77717f'), STONE3 = S('#cdbfae'), BARK = S('#8a5f43'), BARK2 = S('#573a30'), BARK3 = S('#b98c63');
// тінь у западинах тепла й світла: чорних плям у референсах немає
const shade = (c, ao, k = 0.45) => { const s = 1 - k * (1 - ao); return [c[0] * s, c[1] * s * (0.96 + 0.04 * s), c[2] * Math.min(1, s * 1.08)]; };
const stoneCol = (sc = 1, moss = 0.55) => (x, y, z, nx, ny, nz, ao) => { const n = fbm3(x * 1.7 / sc + 3, y * 2.2 / sc, z * 1.7 / sc); let c = mix(STONE2, STONE, 0.65 + n); c = mix(c, STONE3, st(0.1, 0.5, n) * 0.6); return shade(mix(c, mix(MOSS2, MOSS, 0.6 + n), st(1 - moss, 1.12 - moss * 0.7, ny + n * 1.25)), ao); };

function trunk(k) {
  const T = TREES[k], segs = [...tube(T.trunk, 5)]; for (const r of T.roots) segs.push(...tube(r, 4)); for (const l of T.limbs) segs.push(...tube(l, 3));
  const big = k === 'oak', R = big ? 4.4 : 2.7, H = T.trunk.at(-1)[1] + 2.1, sc = big ? 1.5 : 1;
  const f = (x, y, z) => { const d = blend(segs, x, y, z, 0.18 * sc, 1.4); if (d > 0.6) return d * 0.85; const a = Math.atan2(z, x); return (d + (Math.sin(a * 6 + y * 2.2 / sc + n3(x * 1.5, y, z * 1.5) * 1.6) * 0.028 * sc + n3(x * 3, y * 1.2, z * 3) * 0.025) * st(H * 0.75, 0.5, y)) * 0.82; };
  return make(k, f, [-R, -0.4, -R], [R, H, R], big ? 0.1 : 0.072, (x, y, z, nx, ny, nz, ao) => { const n = fbm3(x * 4 / sc, y * 1.1 / sc, z * 4 / sc); let c = mix(BARK2, BARK, 0.62 + n); c = mix(c, BARK3, st(0.05, 0.5, n) * 0.65); return shade(mix(c, mix(MOSS2, MOSS, 0.6 + n), st(0.2, 0.75, ny * 0.8 + n * 0.7) * st(big ? 2.4 : 1.1, 0, y)), ao, 0.5); }, { slack: 1.7 });
}
function rock(name, seed, hx, hy, hz) {
  const r = (i) => { const q = Math.sin(seed * 41.3 + i * 17.7) * 43758.5; return q - Math.floor(q); }, cuts = [...Array(9)].map((_, i) => { const a = i * 2.4 + r(i), e = -0.25 + r(i + 20) * 1.1, c = Math.cos(e); return [Math.cos(a) * c, Math.sin(e), Math.sin(a) * c, 0.72 + r(i + 40) * 0.17]; });
  const f = (x, y, z) => { let d = ell(0, 0, 0, hx, hy, hz)(x, y, z); for (const c of cuts) d = smax(d, (x / hx * c[0] + y / hy * c[1] + z / hz * c[2] - c[3]) * Math.min(hx, hy, hz), 0.11); const cushion = st(0.15, 0.6, y / hy + fbm3(x * 1.7 + 3, y * 2.2, z * 1.7) * 1.1); return (d + fbm3(x * 1.6 + seed, y * 1.6, z * 1.6) * 0.07 - 0.05 * cushion) * 0.8; };
  return make(name, f, [-hx - 0.25, -hy - 0.25, -hz - 0.25], [hx + 0.25, hy + 0.25, hz + 0.25], 0.075, stoneCol(1, 0.62), { slack: 1.7 });
}
/** Плитка стежки: нерівний багатокутник із заокругленим краєм. */
function slab(name, seed) {
  const r = (i) => { const q = Math.sin(seed * 11.3 + i * 7.7) * 43758.5; return q - Math.floor(q); }, N = 6 + seed % 2, cut = [...Array(N)].map((_, i) => { const a = (i + r(i) * 0.5) / N * 6.283; return [Math.cos(a), Math.sin(a), 0.42 + r(i + 9) * 0.12]; });
  const f = (x, y, z) => { let d = -9; for (const c of cut) d = smax(d, x * c[0] + z * c[1] - c[2], 0.08); return smax(d, Math.abs(y + n3(x * 3 + seed, 0, z * 3) * 0.012) - 0.075, 0.07) * 0.9; };
  return make(name, f, [-0.75, -0.14, -0.75], [0.75, 0.14, 0.75], 0.055, (x, y, z, nx, ny, nz, ao) => { const n = fbm3(x * 2 + seed * 4, y, z * 2); return shade(mix(mix(S('#a8937f'), S('#e0c8a6'), 0.6 + n), MOSS2, st(0.36, 0.55, Math.hypot(x, z)) * 0.35), ao, 0.3); });
}
/** Скеля з наскрізною аркою та полицею, звідки падає вода. Мох звисає з верхнього краю нерівною крайкою. */
function cliff() {
  const drip = (x, y, z) => st(-0.35, 0.35, y - 4.75 + fbm3(x * 0.9, 0, z * 0.9) * 1.9 + 0.34 * Math.sin(x * 4.6 + 2 * Math.sin(x * 1.9)) + 0.25 * Math.sin(z * 5.1));
  const stone = stoneCol(2.4, 0.3), parts = [ell(-3.4, 1.4, 0, 2.3, 4.2, 2.2), ell(3.6, 2.0, 0, 3.0, 5.0, 2.7), ell(7.4, 1.6, -0.3, 2.8, 4.6, 2.8), ell(0, 5.0, 0, 5.0, 1.35, 2.0), ell(5.6, 5.4, -0.2, 4.4, 1.5, 2.9), ell(-6.3, 0.4, 0.5, 2.0, 2.4, 1.9)];
  const f = (x, y, z) => { if (y < -1.5) return -1.5 - y + 1; let d = 9; for (const p of parts) d = smin(d, p(x, y, z), 1.1); d = smax(d, y - 5.9 - fbm3(x * 0.3, 0, z * 0.3) * 0.7, 0.6); const w = fbm3(x * 0.55, y * 0.28, z * 0.55), col = Math.abs(n3(x * 0.85 + y * 0.12, y * 0.16, z * 0.85)); return (d + w * 0.55 + 0.24 * st(0.22, 0, col) + n3(x * 2, y * 1.4, z * 2) * 0.09 - 0.3 * drip(x, y, z)) * 0.68; };
  return make('cliff', f, [-9, -1, -4], [11, 7.6, 4], 0.17, (x, y, z, nx, ny, nz, ao) => { const n = fbm3(x * 1.2, y * 0.9, z * 1.2), m = Math.max(drip(x, y, z) * st(-0.5, -0.1, ny), st(1.1, -0.2, y + n * 2) * 0.8, st(0.25, 0.6, ny + n * 0.8)); return mix(stone(x, y, z, nx, ny, nz, ao), shade(mix(MOSS2, MOSS, 0.5 + n * 1.2 + ny * 0.3), ao), m); }, { slack: 2 });
}
function island() {
  const f = (x, y, z) => { const r = Math.hypot(x, z), a = Math.atan2(z, x), e = 1 + 0.14 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 7); const R = 4 * e * (y > 0 ? 1 : Math.pow(Math.max(0, 1 + y / 6.2), 0.72)); let d = Math.max((r - R) * 0.75, -y - 6.1); d = smax(d, y - 0.55 - 0.55 * st(3.5, 0, r) - fbm3(x * 0.4, 0, z * 0.4) * 0.5, 0.5); const c = Math.abs(n3(x * 0.8, y * 0.15, z * 0.8)); d = (d + 0.3 * st(0.25, 0, c) + fbm3(x * 0.6, y * 0.3, z * 0.6) * 0.6) * 0.65; const q = Math.sin(a * 9 + 2 * Math.sin(a * 4)), lip = ell(0, 0.25, 0, 4.5 * e, 0.62 + 0.28 * q, 4.5 * e)(x, y, z); return smin(d, lip * 0.7, 0.25); };
  const rock = stoneCol(2.2, 0.45); return make('island', f, [-5.9, -6.6, -5.9], [5.9, 1.9, 5.9], 0.2, (x, y, z, nx, ny, nz, ao) => { const n = fbm3(x * 1.3, y * 0.8, z * 1.3), k = st(-0.75, 0.0, y + n * 1.1 + 0.25 * Math.sin(Math.atan2(z, x) * 13)); return mix(rock(x, y, z, nx, ny, nz, ao), shade(mix(MOSS2, MOSS, 0.55 + n + ny * 0.3), ao), k); }, { slack: 2 });
}
function house() {
  const WALL = S('#f6e3c3'), WALL2 = S('#dcb68c'), WOOD = S('#8a5532'), WOOD2 = S('#b9783f'), CAP = S('#8a6ae0'), CAP2 = S('#6546bd'), SPOT = S('#f3e3ee'), GILL = S('#f4dcb9'), GILL2 = S('#cfa683');
  const wins = [[0.92, 0.72], [-0.92, 0.72], [2.6, 0.8], [-2.6, 0.8]].map(([a, y]) => ({ s: Math.sin(a), c: Math.cos(a), y: y + 0.08, r: 0.225 })), spots = [...Array(13)].map((_, k) => { const a = k * 2.4 + 0.5, e = 0.22 + Math.sqrt(k / 13) * 1.02, q = Math.sin(e); return [Math.cos(a) * q, Math.cos(e), Math.sin(a) * q, 0.13 + (k % 3) * 0.035]; });
  /** 1 усередині плями, 0 зовні: відстань рахується по поверхні даху. */
  const spotK = (x, y, z) => { const v = [x / 1.86, (y - 1.42) / 1.02, z / 1.86], l = Math.hypot(...v) || 1; let k = 0; for (const p of spots) k = Math.max(k, st(p[3], p[3] * 0.82, Math.hypot(v[0] / l - p[0], v[1] / l - p[1], v[2] / l - p[2]))); return k; };
  const wall = (x, y, z) => { const t = y / 1.65, r = 1.02 - 0.12 * Math.sin(t * 2.2) + 0.14 * st(0.28, 0, t); return Math.max((Math.hypot(x, z) - r) * 0.9, y - 1.85, -y - 0.4); };
  const roof = (x, y, z) => { const a = Math.atan2(z, x), r = Math.hypot(x, z), droop = 0.2 * st(1.0, 1.95, r) + 0.07 * Math.sin(a * 3 + 0.7) * st(0.7, 1.6, r), Y = y - 1.5 + droop; let d = ell(0, 0, 0, 1.86, 1.02, 1.86)(x, Y, z); d = smax(d, -Y - 0.13, 0.2); return smax(d, -ell(0, -0.34, 0, 1.7, 0.42, 1.7)(x, Y, z), 0.09) * 0.85 - 0.03 * spotK(x, y, z) * st(-0.1, 0.1, Y); };
  const fr = (w, x, y, z) => { const u = x * w.c - z * w.s, v = x * w.s + z * w.c, r = Math.hypot(u, y - w.y); return { ring: v < 0 ? 9 : Math.max(Math.abs(r - w.r - 0.03) - 0.04, Math.abs(v - 0.96) - 0.08) - 0.012, hole: v < 0 ? 9 : Math.max(r - w.r, Math.abs(v - 1.04) - 0.16), bar: v < 0 ? 9 : Math.max(Math.min(Math.abs(u), Math.abs(y - w.y)) - 0.018, r - w.r, Math.abs(v - 0.95) - 0.025) }; };
  const arch = (x, y, w, h) => (y > h ? Math.hypot(x, y - h) - w : Math.abs(x) - w), door = (x, y, z) => Math.max(arch(x, y, 0.34, 0.6), Math.abs(z - 0.96) - 0.05, -y - 0.1) + (Math.abs(((x + 10) % 0.13) - 0.065) < 0.009 ? 0.014 : 0), frame = (x, y, z) => Math.max(Math.abs(arch(x, y, 0.4, 0.6)) - 0.055, Math.abs(z - 1.02) - 0.1, -y - 0.1) - 0.012;
  const steps = (x, y, z) => Math.min(rbox(0, 0.02, 1.3, 0.46, 0.09, 0.2, 0.05)(x, y, z), rbox(0, -0.09, 1.62, 0.56, 0.08, 0.2, 0.05)(x, y, z)), base = (x, y, z) => { const a = Math.atan2(z, x), q = Math.round(a / 0.42) * 0.42; return ell(Math.cos(q) * 1.13, 0.03, Math.sin(q) * 1.13, 0.22, 0.19, 0.22)(x, y, z); };
  const chim = (x, y, z) => { const p = x - 0.75, q = z + 0.35; return Math.min(Math.max(Math.hypot(p, q) - 0.15, Math.abs(y - 2.43) - 0.42), Math.max(Math.hypot(p, q) - 0.21, Math.abs(y - 2.83) - 0.06)) - 0.02; };
  const f = (x, y, z) => { let d = wall(x, y, z), b = 9; for (const w of wins) { const q = fr(w, x, y, z); d = smax(d, -q.hole, 0.02); }  d = smax(d, -Math.max(arch(x, y, 0.36, 0.6), Math.abs(z - 1.1) - 0.17, -y - 0.05), 0.02); if (Math.abs(x) > 0.42 || z < 0) d = smin(d, base(x, y, z), 0.05); d = smin(d, roof(x, y, z), 0.08); return Math.min(d, b, door(x, y, z), frame(x, y, z), steps(x, y, z), chim(x, y, z)) * 0.9; };
  // рами вікон і перетинки — окрема чиста геометрія у lab.js: для сітки вони затонкі
  return make('house', f, [-2.1, -0.3, -2.1], [2.1, 3.1, 2.1], 0.052, (x, y, z, nx, ny, nz, ao) => { const n = fbm3(x * 3, y * 3, z * 3), a = Math.atan2(z, x); let w = 9; for (const q of wins) { const g = fr(q, x, y, z); w = Math.min(w, g.ring); }
    const c = near([[wall(x, y, z), mix(WALL, WALL2, st(0.55, 0, y) * 0.7 + n * 0.5)], [roof(x, y, z), ny < -0.2 ? mix(GILL, GILL2, 0.5 + 0.5 * Math.sin(a * 44)) : mix(mix(CAP2, CAP, st(1.0, 2.3, y) + n * 0.35), SPOT, spotK(x, y, z))], [w - 0.008, WOOD2], [door(x, y, z), mix(WOOD, WOOD2, 0.5 + n)], [frame(x, y, z), WOOD2], [z > 1.1 ? steps(x, y, z) : 9, mix(STONE, STONE3, 0.5 + n)], [Math.abs(x) > 0.42 || z < 0 ? base(x, y, z) : 9, mix(STONE2, STONE, 0.7 + n)], [chim(x, y, z), S('#8d7f86')]]); return shade(c, ao, 0.42); }, { slack: 1.8, proj: 1 });
}
/** Герой 2.0: той самий скелет, що й у грі, тож анімації підходять. Шерсть лише на голові, лапках і хвості; решта — одяг. */
function hero() {
  const bones = [['hips', -1, 0, 0.36, 0], ['chest', 0, 0, 0.6, 0], ['head', 1, 0, 0.8, 0], ['earL1', 2, -0.13, 1.23, -0.03], ['earL2', 3, -0.175, 1.46, -0.045], ['earL3', 4, -0.21, 1.68, -0.055], ['earR1', 2, 0.13, 1.23, -0.03], ['earR2', 6, 0.175, 1.46, -0.045], ['earR3', 7, 0.21, 1.68, -0.055], ['armL', 1, -0.17, 0.67, 0.03], ['foreL', 9, -0.3, 0.55, 0.06], ['armR', 1, 0.17, 0.67, 0.03], ['foreR', 11, 0.3, 0.55, 0.06], ['legL', 0, -0.13, 0.3, 0.02], ['footL', 13, -0.15, 0.1, 0], ['legR', 0, 0.13, 0.3, 0.02], ['footR', 15, 0.15, 0.1, 0], ['tail', 0, 0, 0.36, -0.2]].map(([name, parent, ...at]) => ({ name, parent, at }));
  const B = Object.fromEntries(bones.map((b, i) => [b.name, i])), FUR = S('#fbf3e8'), W = S('#fffaf3'), PINK = S('#f0a097'), BL = S('#f6bdb2'), SHIRT = S('#efe0c4'), PANTS = S('#c9ad88'), VEST = S('#73508f'), BOOT = S('#6e4a30'), SOLE = S('#3f2a20'), GOLD = S('#d8a856');
  const P = [], add = (d, bone, c, k = 0.09) => P.push({ d, bone: B[bone], c, k });
  add(ell(0, 0.37, 0, 0.235, 0.17, 0.215), 'hips', PANTS); add(ell(0, 0.57, 0.0, 0.205, 0.2, 0.185), 'chest', VEST, 0.1); add(ell(0, 0.55, 0.075, 0.085, 0.2, 0.125), 'chest', VEST, 0.05); add((x, y, z) => { const R = 0.232 + (0.5 - y) * 0.22, d = Math.max(Math.abs(Math.hypot(x, z * 1.08) - R) - 0.012, Math.abs(y - 0.44) - 0.075); return z > 0 ? Math.max(d, (0.05 + (0.55 - y) * 0.35 - Math.abs(x)) * 0.8) : d; }, 'hips', VEST, 0.02);
  // голова ширша донизу: м'які щоки, коротка мордочка
  add(ell(0, 1.06, -0.01, 0.335, 0.305, 0.305), 'head', FUR, 0.06); for (const s of [-1, 1]) { add(ell(s * 0.2, 0.945, 0.075, 0.175, 0.145, 0.175), 'head', FUR, 0.12); add(ell(s * 0.052, 0.935, 0.29, 0.075, 0.056, 0.055), 'head', W, 0.05); } add(ell(0, 0.885, 0.255, 0.06, 0.038, 0.05), 'head', W, 0.05); add(ell(0, 0.99, 0.285, 0.05, 0.05, 0.045), 'head', W, 0.08);
  const ear = (s) => { const a = [s * 0.14, 1.2, -0.03], b = [s * 0.215, 1.93, -0.06], u = b.map((v, i) => v - a[i]), L = Math.hypot(...u); u.forEach((_, i) => (u[i] /= L)); const e0 = ell(0, 0, 0, 0.125, L * 0.56, 0.055), e1 = ell(0, 0, 0, 0.088, L * 0.47, 0.045); return { L, local: (x, y, z) => { x -= a[0]; y -= a[1]; z -= a[2]; const t = x * u[0] + y * u[1] + z * u[2]; return [x * u[1] - y * u[0], t - L * 0.5, z - u[2] * t]; }, d(x, y, z) { const [p, q, w] = this.local(x, y, z); return smax(e0(p, q, w), -e1(p, q + 0.01, w - 0.05), 0.035); } }; };
  const ears = [-1, 1].map(ear); ears.forEach((e, i) => add((x, y, z) => e.d(x, y, z), i ? 'earR1' : 'earL1', FUR, 0.07));
  for (const [s, q] of [[-1, 'L'], [1, 'R']]) {
    add(cap([s * 0.16, 0.67, 0.03], [s * 0.29, 0.56, 0.055], 0.088, 0.09), 'arm' + q, VEST, 0.05); add(cap([s * 0.3, 0.55, 0.06], [s * 0.375, 0.48, 0.08], 0.09, 0.098), 'fore' + q, VEST, 0.03); add(ell(s * 0.422, 0.438, 0.094, 0.079, 0.077, 0.08), 'fore' + q, W, 0.012); add(ball(s * 0.4, 0.47, 0.158, 0.034), 'fore' + q, W, 0.03);
    add(ell(s * 0.14, 0.275, 0.03, 0.128, 0.135, 0.142), 'leg' + q, PANTS, 0.07); add(cap([s * 0.15, 0.17, 0.0], [s * 0.152, 0.1, 0.0], 0.104, 0.094), 'foot' + q, BOOT, 0.02); add(cap([s * 0.15, 0.08, 0.02], [s * 0.165, 0.072, 0.17], 0.09, 0.096), 'foot' + q, BOOT, 0.05); add(ell(s * 0.16, 0.012, 0.09, 0.112, 0.03, 0.205), 'foot' + q, SOLE, 0.012); add((x, y, z) => Math.max(Math.abs(Math.hypot(x - s * 0.15, z) - 0.108) - 0.016, Math.abs(y - 0.175) - 0.022), 'foot' + q, GOLD, 0.01);
  }
  add(ball(0, 0.38, -0.27, 0.115), 'tail', W, 0.03); add(ball(0.03, 0.45, -0.29, 0.075), 'tail', W, 0.05);
  const f = (x, y, z) => { let d = 1e3; for (const p of P) d = smin(d, p.d(x, y, z), p.k); return d; }, dists = (x, y, z) => P.map((p) => p.d(x, y, z));
  const m = mesh(f, [-0.58, -0.06, -0.46], [0.58, 2.06, 0.42], 0.0245), n = m.P.length / 3; m.name = 'bunny'; m.J = new Uint8Array(n * 4); m.W = new Uint8Array(n * 4);
  color(m, (x, y, z, nx, ny, nz, ao) => { let c = [0, 0, 0], w = 0; const D = dists(x, y, z), lo = Math.min(...D); D.forEach((d, i) => { const q = Math.exp(-(d - lo) * (y > 0.82 ? 30 : 160)); w += q; c = c.map((v, k) => v + P[i].c[k] * q); }); c = c.map((v) => v / w);
    ears.forEach((e) => { const [p, q, r] = e.local(x, y, z); if (y > 1.28 && Math.abs(q) < e.L * 0.5 && Math.abs(p) < 0.13) c = mix(c, PINK, 0.92 * st(1.28, 1.38, y) * st(0.1, 0.06, Math.abs(p) / Math.sqrt(Math.max(0.05, 1 - (q / (e.L * 0.54)) ** 2))) * st(-0.012, 0.012, r) * st(0.55, 0.8, nz * 0.7 + 0.5)); });
    if (y > 0.82) for (const s of [-1, 1]) c = mix(c, BL, 0.6 * st(0.11, 0.02, Math.hypot(x - s * 0.24, y - 0.945, z - 0.215)));
    { const ax = Math.abs(x), e = 0.05 + st(0.72, 0.4, y) * 0.055; if (z > 0.08 && y > 0.4 && y < 0.76 && ax < 0.2) { if (ax < e) c = SHIRT; else if (ax < e + 0.02) c = GOLD; } if (y > 0.36 && y < 0.385 && ax < 0.27 && Math.hypot(x, z) > 0.235) c = GOLD; const t = ((ax - 0.3) * 0.075 - (y - 0.55) * 0.07) / 0.1026; if (ax > 0.3 && y < 0.62 && t > 0.064 && t < 0.088) c = GOLD; }
    if (y > 0.42 && y < 0.72 && z > 0.1 && Math.abs(x) < 0.03) { for (const b of [0.47, 0.55, 0.63]) if (Math.hypot(x, y - b) < 0.016) c = GOLD; } return shade(c, ao, 0.34); });
  for (let i = 0; i < n; i++) { const [x, y, z] = [m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]], w = new Float32Array(bones.length); for (const p of P) w[p.bone] = Math.max(w[p.bone], Math.exp(-Math.max(0, p.d(x, y, z)) * 30) * (p.d(x, y, z) < 0.2 ? 1 : 0));
    if (y > 1.17) for (const [q, s] of [['L', -1], ['R', 1]]) if (Math.sign(x) === s) { const e = st(1.18, 1.3, y), a = st(1.36, 1.54, y), b = st(1.58, 1.78, y); w.fill(0); w[B.head] = 1 - e; w[B['ear' + q + '1']] = e * (1 - a); w[B['ear' + q + '2']] = e * a * (1 - b); w[B['ear' + q + '3']] = e * a * b; }
    if (y > 0.82 && y <= 1.17) { w.fill(0); w[B.head] = 1; } else if (y > 0.74 && y <= 0.82 && Math.abs(x) < 0.3) { const t = st(0.74, 0.82, y); w.fill(0); w[B.head] = t; w[B.chest] = 1 - t; }
    const top = [...w.keys()].sort((a, b) => w[b] - w[a]).slice(0, 4), sum = top.reduce((a, k) => a + w[k] ** 2, 0) || 1; let left = 255; top.forEach((k, j) => { const v = j === 3 ? 0 : Math.round(w[k] ** 2 / sum * 255); m.J[i * 4 + j] = k; m.W[i * 4 + j] = Math.min(v, left); left -= m.W[i * 4 + j]; }); m.W[i * 4] += left; }
  console.log('hero', m.I.length / 3, 'трик.'); return { m, bones };
}
/** Капюшон, складений на спині, і сумка. Координати тіла героя. */
function gear() {
  const PUR = S('#87609f'), PUR2 = S('#583a72'), GOLD = S('#d8a856'), LE = S('#8a5a34'), LE2 = S('#5c3a24');
  const wrap = (x, y, z) => { const a = Math.atan2(x, z), r = Math.hypot(x * 0.95, z + 0.015), yy = y - 0.775 + 0.075 * Math.cos(a) * (z > 0 ? 1 : 0.2), fold = 0.012 * Math.sin(a * 7 + y * 22); return Math.hypot(r - 0.2, yy * 0.9) - 0.066 - fold; };
  const bag = (x, y, z) => { const d = smin(ell(0, 0.685, -0.27, 0.205, 0.125, 0.11)(x, y, z), ell(0, 0.6, -0.285, 0.1, 0.1, 0.08)(x, y, z), 0.1); return smax(d, -ell(0, 0.82, -0.235, 0.13, 0.1, 0.07)(x, y, z), 0.05) + 0.004 * Math.sin(y * 34 + x * x * 12); };
  const hood = make('hood', (x, y, z) => smin(wrap(x, y, z), bag(x, y, z), 0.07) * 0.85, [-0.36, 0.42, -0.48], [0.36, 0.95, 0.34], 0.022, (x, y, z, nx, ny, nz, ao) => { const n = fbm3(x * 9, y * 9, z * 9); return shade(mix(PUR2, PUR, 0.6 + n * 0.7), ao, 0.5); });
  const box = rbox(0, 0, 0, 0.105, 0.085, 0.052, 0.03), flap = (x, y, z) => Math.max(rbox(0, 0.028, 0.012, 0.112, 0.066, 0.055, 0.032)(x, y, z), -(y + 0.03 + x * x * 2.2)), clasp = rbox(0, -0.025, 0.068, 0.018, 0.024, 0.012, 0.006);
  return [hood, make('satchel', (x, y, z) => Math.min(box(x, y, z), flap(x, y, z), clasp(x, y, z)), [-0.15, -0.12, -0.09], [0.15, 0.13, 0.11], 0.0125, (x, y, z, nx, ny, nz, ao) => shade(near([[box(x, y, z), LE2], [flap(x, y, z), mix(LE, LE2, 0.3 + fbm3(x * 14, y * 14, z * 14))], [clasp(x, y, z), GOLD]]), ao, 0.4))];
}
const JOBS = { oak: () => [trunk('oak')], trees: () => ['sakura', 'gold', 'wisteria'].map(trunk), rocks: () => [rock('rockA', 1, 1.2, 0.8, 0.95), rock('rockB', 4, 0.8, 0.62, 0.72), rock('rockC', 9, 1.0, 0.45, 0.8), slab('slab0', 1), slab('slab1', 2), slab('slab2', 5)], cliff: () => [cliff()], island: () => [island()], house: () => [house()], gear, hero: () => { const h = hero(); return [[h.m], h]; } };
const what = process.argv[2], t0 = Date.now();
if (what) { const r = JOBS[what](); writeFileSync(`assets-src/proto-${what}.glb`, what === 'hero' ? glb(...r) : glb(r)); console.log(what, ((Date.now() - t0) / 1000).toFixed(1), 'с'); }
else { const { spawn } = await import('node:child_process'); await Promise.all(Object.keys(JOBS).map((w) => new Promise((ok, no) => spawn(process.execPath, [process.argv[1], w], { stdio: 'inherit' }).on('exit', (c) => (c ? no(new Error(w)) : ok()))))); }
