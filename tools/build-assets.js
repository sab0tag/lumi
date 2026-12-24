// node tools/build-assets.js → assets-src/*.glb (потім npm run pack → web/assets). Детерміновано: той самий код дає ті самі файли.
import { writeFileSync } from 'node:fs';
import { smin, smax, n3, fbm3, ell, ball, cap, rbox, tube, blend, mesh, glb } from './sdf.js';
import { treeLayout } from '../web/js/layout.js';
const S = (h) => [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); // колір → лінійний
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * Math.min(1, Math.max(0, t))), st = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const color = (m, f) => { m.C = new Float32Array(m.P.length); for (let i = 0; i < m.P.length; i += 3) m.C.set(f(m.P[i], m.P[i + 1], m.P[i + 2], m.N[i], m.N[i + 1], m.N[i + 2], m.AO[i / 3]), i); return m; };
const log = (m) => { console.log(m.name.padEnd(12), (m.P.length / 3 + ' верш.').padEnd(14), m.I.length / 3, 'трик.'); return m; };

// ---------- кролик ----------
function bunny() {
  const bones = [['hips', -1, 0, 0.36, 0], ['chest', 0, 0, 0.6, 0], ['head', 1, 0, 0.8, 0], ['earL1', 2, -0.13, 1.23, -0.03], ['earL2', 3, -0.175, 1.46, -0.045], ['earL3', 4, -0.21, 1.68, -0.055], ['earR1', 2, 0.13, 1.23, -0.03], ['earR2', 6, 0.175, 1.46, -0.045], ['earR3', 7, 0.21, 1.68, -0.055], ['armL', 1, -0.17, 0.67, 0.03], ['foreL', 9, -0.3, 0.55, 0.06], ['armR', 1, 0.17, 0.67, 0.03], ['foreR', 11, 0.3, 0.55, 0.06], ['legL', 0, -0.13, 0.3, 0.02], ['footL', 13, -0.15, 0.1, 0], ['legR', 0, 0.13, 0.3, 0.02], ['footR', 15, 0.15, 0.1, 0], ['tail', 0, 0, 0.36, -0.2]].map(([name, parent, ...at]) => ({ name, parent, at }));
  const B = Object.fromEntries(bones.map((b, i) => [b.name, i])), FUR = S('#f6ece0'), W = S('#fffaf3'), PINK = S('#f2a3a6'), TIP = S('#cbb6ea'), BL = S('#f3b2ae');
  const P = [], add = (d, bone, c, k = 0.09) => P.push({ d, bone: B[bone], c, k });
  add(ell(0, 0.38, 0, 0.245, 0.235, 0.225), 'hips', FUR); add(ell(0, 0.6, 0.0, 0.19, 0.2, 0.17), 'chest', FUR, 0.14); add(ell(0, 0.42, 0.1, 0.18, 0.21, 0.145), 'hips', W, 0.08);
  add(ell(0, 1.035, 0, 0.345, 0.315, 0.315), 'head', FUR, 0.06); for (const s of [-1, 1]) { add(ell(s * 0.19, 0.935, 0.1, 0.15, 0.125, 0.15), 'head', FUR, 0.1); add(ell(s * 0.058, 0.93, 0.285, 0.08, 0.062, 0.058), 'head', W, 0.045); } add(ell(0, 0.872, 0.255, 0.06, 0.042, 0.05), 'head', W, 0.05); add(ell(0, 0.985, 0.29, 0.055, 0.055, 0.045), 'head', W, 0.07);
  const ear = (s) => { const a = [s * 0.14, 1.22, -0.03], b = [s * 0.225, 1.86, -0.06], u = b.map((v, i) => v - a[i]), L = Math.hypot(...u); u.forEach((_, i) => (u[i] /= L)); const e0 = ell(0, 0, 0, 0.108, L * 0.56, 0.055), e1 = ell(0, 0, 0, 0.07, L * 0.44, 0.045);
    return { a, u, L, local: (x, y, z) => { x -= a[0]; y -= a[1]; z -= a[2]; const t = x * u[0] + y * u[1] + z * u[2]; const lx = x * u[1] - y * u[0]; return [lx, t - L * 0.5, z - u[2] * t]; }, d(x, y, z) { const [p, q, w] = this.local(x, y, z); return smax(e0(p, q, w), -e1(p, q + 0.01, w - 0.052), 0.035); } }; };
  const ears = [-1, 1].map(ear); ears.forEach((e, i) => add((x, y, z) => e.d(x, y, z), i ? 'earR1' : 'earL1', FUR, 0.07));
  for (const [s, q] of [[-1, 'L'], [1, 'R']]) {
    add(cap([s * 0.16, 0.67, 0.03], [s * 0.29, 0.56, 0.055], 0.078, 0.07), 'arm' + q, FUR, 0.07); add(cap([s * 0.3, 0.55, 0.06], [s * 0.4, 0.46, 0.085], 0.069, 0.066), 'fore' + q, FUR, 0.05); add(ell(s * 0.415, 0.445, 0.092, 0.08, 0.077, 0.08), 'fore' + q, W, 0.05);
    add(ell(s * 0.145, 0.27, 0.045, 0.125, 0.165, 0.15), 'leg' + q, FUR, 0.08); add(cap([s * 0.15, 0.085, -0.02], [s * 0.165, 0.068, 0.19], 0.082, 0.078), 'foot' + q, W, 0.07); for (const t of [-1, 0, 1]) add(ball(s * 0.165 + t * 0.046, 0.066, 0.25, 0.043), 'foot' + q, W, 0.035);
  }
  add(ball(0, 0.37, -0.27, 0.105), 'tail', W, 0.05); add(ball(0.03, 0.44, -0.29, 0.07), 'tail', W, 0.05);
  const f = (x, y, z) => { let d = 1e3; for (const p of P) d = smin(d, p.d(x, y, z), p.k); return d; };
  const m = mesh(f, [-0.56, -0.06, -0.46], [0.56, 2.0, 0.42], 0.0262), n = m.P.length / 3; m.name = 'bunny'; m.J = new Uint8Array(n * 4); m.W = new Uint8Array(n * 4);
  color(m, (x, y, z, nx, ny, nz, ao) => { let c = [0, 0, 0], w = 0; for (const p of P) { const q = Math.exp(-Math.max(0, p.d(x, y, z)) * 34); w += q; c = c.map((v, i) => v + p.c[i] * q); } c = c.map((v) => v / w);
    ears.forEach((e) => { const [p, q, r] = e.local(x, y, z); if (y > 1.28) { const inner = st(1.28, 1.38, y) * st(0.088, 0.055, Math.abs(p) / Math.sqrt(Math.max(0.05, 1 - (q / (e.L * 0.52)) ** 2))) * st(-0.012, 0.012, r) * st(0.55, 0.8, nz * 0.7 + 0.5); if (Math.abs(q) < e.L * 0.5 && Math.abs(p) < 0.12) c = mix(c, PINK, inner * 0.9); c = mix(c, TIP, Math.abs(p) < 0.12 ? st(1.62, 1.88, y) * 0.75 * (1 - inner) : 0); } });
    for (const s of [-1, 1]) c = mix(c, BL, 0.75 * st(0.095, 0.02, Math.hypot(x - s * 0.225, y - 0.94, z - 0.215))); return c.map((v) => v * (0.62 + 0.38 * ao)); });
  for (let i = 0; i < n; i++) { const [x, y, z] = [m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]], w = new Float32Array(bones.length); for (const p of P) w[p.bone] = Math.max(w[p.bone], Math.exp(-Math.max(0, p.d(x, y, z)) * 30) * (p.d(x, y, z) < 0.2 ? 1 : 0));
    if (y > 1.17) for (const [q, s] of [['L', -1], ['R', 1]]) if (Math.sign(x) === s) { const e = st(1.18, 1.3, y), a = st(1.36, 1.54, y), b = st(1.58, 1.78, y); w.fill(0); w[B.head] = 1 - e; w[B['ear' + q + '1']] = e * (1 - a); w[B['ear' + q + '2']] = e * a * (1 - b); w[B['ear' + q + '3']] = e * a * b; }
    if (y > 0.82 && y <= 1.17) { w.fill(0); w[B.head] = 1; } else if (y > 0.74 && y <= 0.82 && Math.abs(x) < 0.3) { const t = st(0.74, 0.82, y); w.fill(0); w[B.head] = t; w[B.chest] = 1 - t; }
    const top = [...w.keys()].sort((a, b) => w[b] - w[a]).slice(0, 4), sum = top.reduce((a, k) => a + w[k] ** 2, 0) || 1; let left = 255; top.forEach((k, j) => { const v = j === 3 ? 0 : Math.round(w[k] ** 2 / sum * 255); m.J[i * 4 + j] = k; m.W[i * 4 + j] = Math.min(v, left); left -= m.W[i * 4 + j]; }); m.W[i * 4] += left; }
  return { m: log(m), bones };
}
// ---------- природа ----------
const MOSS = S('#6d8a3e'), MOSS2 = S('#46662f'), RK = S('#8f8c93'), RK2 = S('#5f5d6d'), RK3 = S('#b3a99d');
const rockCol = (sc, mossy = 0.55) => (x, y, z, nx, ny, nz, ao) => { const n = fbm3(x * 2.2 / sc + 7, y * 2.6 / sc, z * 2.2 / sc); let c = mix(RK2, RK, 0.55 + n); c = mix(c, RK3, st(0.15, 0.55, n) * 0.5); c = mix(c, mix(MOSS2, MOSS, 0.5 + n * 0.9), st(1 - mossy, 1.05 - mossy * 0.6, ny + n * 0.55)); return c.map((v) => v * (0.4 + 0.6 * ao)); };
function rock(name, seed, hx, hy, hz) {
  const cuts = [...Array(7)].map((_, i) => { const a = seed * 3 + i * 2.4, e = Math.sin(seed * 7 + i * 1.7) * 0.8, c = Math.cos(e); return [Math.cos(a) * c, Math.sin(e), Math.sin(a) * c, 0.74 + 0.16 * Math.sin(i * 5 + seed)]; });
  const f = (x, y, z) => { let d = ell(0, 0, 0, hx, hy, hz)(x, y, z); for (const c of cuts) d = smax(d, (x / hx * c[0] + y / hy * c[1] + z / hz * c[2] - c[3]) * Math.min(hx, hy, hz), 0.2); return (d + fbm3(x * 1.5 + seed * 9, y * 1.5, z * 1.5) * 0.13 + n3(x * 5 + seed, y * 5, z * 5) * 0.022) * 0.85; };
  const e = 0.35, m = mesh(f, [-hx - e, -hy - e, -hz - e], [hx + e, hy + e, hz + e], 0.095, { slack: 1.7 }); m.name = name; return log(color(m, rockCol(1)));
}
function menhir(name, seed) {
  const r = (i) => { const q = Math.sin(seed * 37.7 + i * 61.3) * 43758.5; return q - Math.floor(q); };
  const cuts = [...Array(13)].map((_, i) => { const a = i * 2.4 + r(i), up = i < 8 ? 0.02 + r(i + 20) * 0.13 : i < 11 ? 0.75 : -0.3, c = Math.sqrt(1 - up * up); return [Math.cos(a) * c, up, Math.sin(a) * c, i < 8 ? 0.62 + r(i + 40) * 0.16 : i < 11 ? 2.2 + r(i + 40) * 0.5 : 0.95]; });
  const f = (x, y, z) => { const tw = 0.22 * Math.sin(y * 0.8 + seed), bx = x + tw * 0.6, bz = z * 1.25; let d = Math.max(-y - 0.6, y - 3.3); for (const c of cuts) d = smax(d, bx * c[0] + y * c[1] + bz * c[2] - c[3] - 0.22, 0.09); const strata = Math.abs(n3(x * 0.5 + seed, y * 1.9 + x * 0.35, z * 0.5)); d += 0.07 * st(0.12, 0, strata); return (d + fbm3(x * 1.9 + seed * 5, y * 1.9, z * 1.9) * 0.1 + n3(x * 7, y * 7, z * 7) * 0.014) * 0.72; };
  const m = mesh(f, [-1.5, -0.7, -1.3], [1.5, 3.6, 1.3], 0.062, { slack: 1.8 }); m.name = name; return log(color(m, rockCol(1.1, 0.42)));
}
const BARK = S('#7d5b45'), BARK2 = S('#4a3431'), BARK3 = S('#a4826a');
const barkCol = (sc, mossTop) => (x, y, z, nx, ny, nz, ao) => { const n = fbm3(x * 3 / sc, y * 0.8 / sc, z * 3 / sc); let c = mix(BARK2, BARK, 0.6 + n * 1.1); c = mix(c, BARK3, st(0.2, 0.6, n) * 0.45); c = mix(c, mix(MOSS2, MOSS, 0.5 + n), st(0.25, 0.8, ny * 0.75 + n * 0.8) * st(mossTop, 0, y) * 0.95); return c.map((v) => v * (0.35 + 0.65 * ao)); };
const chain = (segs, k, disp, base) => (x, y, z) => { const d = blend(segs, x, y, z, k, base); return d > 1.2 ? d * 0.8 : (d + disp(x, y, z)) * 0.8; };
function trunk(name, seed, h = 0.098) {
  const r = (i) => { const s = Math.sin(seed * 91.7 + i * 47.3) * 43758.5; return s - Math.floor(s); }, segs = [], a0 = r(1) * 6.28, lean = 0.35;
  segs.push(...tube([[0, -0.5, 0, 0.5], [0.05, 0.4, 0, 0.36], [Math.cos(a0) * lean, 1.5, Math.sin(a0) * lean, 0.27], [Math.cos(a0) * 0.1, 2.7, Math.sin(a0) * 0.1, 0.2], [0.05, 4.1, 0, 0.09]], 4));
  for (let k = 0; k < 4; k++) { const a = a0 + k * 1.57 + r(k + 3) * 0.6, h = 1.6 + k * 0.25, l = 1.1 + r(k + 8) * 0.5; segs.push(...tube([[Math.cos(a0) * lean * 0.8, h, Math.sin(a0) * lean * 0.8, 0.17], [Math.cos(a) * l * 0.6, h + 0.75, Math.sin(a) * l * 0.6, 0.12], [Math.cos(a) * l, h + 1.75, Math.sin(a) * l, 0.055]], 3)); }
  for (let k = 0; k < 5; k++) { const a = a0 + k * 1.257 + r(k + 20) * 0.5, l = 0.95 + r(k + 30) * 0.5; segs.push(...tube([[Math.cos(a) * 0.12, 0.55, Math.sin(a) * 0.12, 0.2], [Math.cos(a) * 0.5, 0.1, Math.sin(a) * 0.5, 0.14], [Math.cos(a) * l, -0.22, Math.sin(a) * l, 0.07]], 3)); }
  const f = chain(segs, 0.16, (x, y, z) => { const a = Math.atan2(z, x); return (Math.sin(a * 7 + y * 1.4 + n3(x * 2, y, z * 2)) * 0.022 + n3(x * 4, y * 1.6, z * 4) * 0.022) * st(3.2, 1, y); }, 1e3);
  const m = mesh(f, [-1.7, -0.45, -1.7], [1.7, 4.4, 1.7], h, { slack: 1.7 }); m.name = name; return log(color(m, barkCol(0.5, 1.7)));
}
function greatTree() {
  const L = treeLayout(), segs = []; for (let k = 0; k < 3; k++) { const a = k * 2.094; segs.push(...tube([0, 1, 2, 3, 4, 5].map((i) => [Math.cos(a + i * 0.62) * (1.55 - i * 0.13), i * 4.9 - 1.5, Math.sin(a + i * 0.62) * (1.55 - i * 0.13), [2.35, 1.9, 1.65, 1.4, 1.05, 0.5][i]]), 4)); }
  for (const q of L.roots) segs.push(...tube(q, 5)); for (const b of L.branches) { segs.push(...tube(b.pts, 5)); for (const t of b.twigs) segs.push(...tube(t, 2)); }
  // прискорення: лише близькі ланки
  const G = 3, cells = new Map(); segs.forEach((s) => { const R = Math.max(s.a[3], s.b[3]) + 2.2, lo = [0, 1, 2].map((i) => Math.floor((Math.min(s.a[i], s.b[i]) - R) / G)), hi = [0, 1, 2].map((i) => Math.floor((Math.max(s.a[i], s.b[i]) + R) / G)); for (let i = lo[0]; i <= hi[0]; i++) for (let j = lo[1]; j <= hi[1]; j++) for (let k = lo[2]; k <= hi[2]; k++) { const q = i + ',' + j + ',' + k; if (!cells.has(q)) cells.set(q, []); cells.get(q).push(s); } });
  const disp = (x, y, z) => { const a = Math.atan2(z, x), r = Math.hypot(x, z); return (Math.sin(a * 9 - y * 0.75 + n3(x * 0.6, y * 0.4, z * 0.6) * 2.4) * 0.13 + n3(x * 1.3, y * 0.5, z * 1.3) * 0.13) * st(7, 2, r) * st(20, 12, y) + n3(x * 0.9 + 9, y * 0.9, z * 0.9) * 0.05; };
  const f = (x, y, z) => { const c = cells.get(Math.floor(x / G) + ',' + Math.floor(y / G) + ',' + Math.floor(z / G)); if (!c) return 2.2; const d = blend(c, x, y, z, 0.8, 2.2); return d > 1.6 ? d : (d + disp(x, y, z)) * 0.85; };
  const m = mesh(f, [-16, -5, -16], [16, 25, 16], 0.27, { slack: 1.6 }); m.name = 'greatTree'; return log(color(m, barkCol(3.4, 13)));
}
function shroom() {
  const C1 = S('#ffffff'), sp = [...Array(17)].map((_, k) => { const a = k * 2.4, e = 0.18 + Math.sqrt(k / 17) * 1.12, q = Math.sin(e); return [Math.cos(a) * q * 0.98, Math.cos(e) * 0.56, Math.sin(a) * q * 0.98, 0.075 + (k % 3) * 0.025]; });
  const dome = ell(0, -0.02, 0, 1, 0.6, 1), under = ell(0, -0.34, 0, 0.93, 0.36, 0.93), spot = (x, y, z) => { let d = 9; for (const s of sp) d = Math.min(d, ell(s[0], s[1], s[2], s[3], s[3] * 0.55, s[3])(x, y, z)); return d; };
  const f = (x, y, z) => { const a = Math.atan2(z, x), wob = 1 + 0.025 * Math.sin(a * 5) + 0.018 * Math.sin(a * 8 + 1), k = y + 0.05 * Math.sin(a * 5 + 1) * st(0.5, 1, Math.hypot(x, z)); let d = smax(dome(x / wob, k, z / wob), -k - 0.13, 0.12); d = smax(d, -under(x, k, z), 0.07); return smin(d, spot(x, y, z), 0.06); };
  const m = mesh(f, [-1.15, -0.35, -1.15], [1.15, 0.75, 1.15], 0.05, { slack: 1.5 }); m.name = 'shroomCap'; const PALE = S('#f7e3d2'); // біле = фарбується кольором екземпляра; альфа AO
  color(m, (x, y, z, nx, ny, nz, ao) => { const r = Math.hypot(x, z), a = Math.atan2(z, x), s = spot(x, y, z); if (ny < -0.12 || (y < 0.02 && r < 0.86)) return mix(PALE, S('#c9a59a'), 0.5 + 0.5 * Math.sin(a * 46)).map((v) => v * (0.45 + 0.55 * ao)); return mix(mix([0.62, 0.62, 0.62], C1, st(-0.1, 0.6, y)), [2, 2, 2], st(0.02, 0.0, s) * 0.5).map((v) => v * (0.7 + 0.3 * ao)); }); log(m);
  const g = (x, y, z) => { const t = y, r = 0.2 + 0.1 * st(0.35, -0.02, t) + 0.05 * st(0.75, 1, t); let d = Math.max(Math.hypot(x + Math.sin(t * 3) * 0.035, z) - r - 0.01 * Math.sin(Math.atan2(z, x) * 9 + t * 3), -y - 0.12, y - 1.02) * 0.9; const sk = Math.max(Math.abs(y - 0.74 + (Math.hypot(x, z) - 0.2) * 0.8) - 0.022, Math.hypot(x, z) - 0.4 - 0.02 * Math.sin(Math.atan2(z, x) * 7)); return smin(d, sk, 0.06); };
  const q = mesh(g, [-0.5, -0.2, -0.5], [0.5, 1.1, 0.5], 0.05, { slack: 1.6 }); q.name = 'shroomStem'; log(color(q, (x, y, z, nx, ny, nz, ao) => mix(S('#d9bfa8'), S('#fff4e6'), st(0, 0.6, y) + n3(x * 9, y * 3, z * 9) * 0.25).map((v) => v * (0.5 + 0.5 * ao)))); return [m, q];
}
function house() { // одиничний радіус; двері дивляться в +z
  const WALL = S('#f3dcb8'), WALL2 = S('#d2a582'), WOOD = S('#7a4a30'), WOOD2 = S('#a86a3e'), CAPC = S('#4f74c9'), CAPD = S('#33478f'), SPOT = S('#e8efff'), STONE = S('#9a938f');
  const wins = [[0.95, 0.74, 0.17], [-0.95, 0.74, 0.17], [2.5, 0.74, 0.17], [-2.5, 0.74, 0.17]], W = wins.map(([a, y, r]) => ({ s: Math.sin(a), c: Math.cos(a), y, r })), sp = [...Array(12)].map((_, k) => { const a = k * 2.4 + 0.5, e = 0.22 + Math.sqrt(k / 12) * 1.02, q = Math.sin(e); return [Math.cos(a) * q * 1.38, 1.06 + Math.cos(e) * 1.02, Math.sin(a) * q * 1.38, 0.13 + (k % 3) * 0.045]; });
  const wall = (x, y, z) => { const t = y / 1.3, r = 1.0 - 0.13 * Math.sin(t * 2.4) + 0.12 * st(0.25, 0, t); return Math.max((Math.hypot(x, z) - r) * 0.9, y - 1.45, -y - 0.4); };
  const frame = (w, x, y, z) => { const u = x * w.c - z * w.s, v = x * w.s + z * w.c, r = Math.hypot(u, y - w.y); return { ring: Math.max(Math.hypot(Math.max(0, Math.abs(r - w.r - 0.02) - 0.02), Math.max(0, Math.abs(v - 0.93) - 0.05)) - 0.028, 0 - v), hole: Math.max(r - w.r, Math.abs(v - 1.02) - 0.13), bar: v > 0 ? Math.max(Math.min(Math.abs(u), Math.abs(y - w.y)) - 0.016, r - w.r - 0.01, Math.abs(v - 0.94) - 0.02) : 9 }; };
  const arch = (x, y, w, h) => (y > h ? Math.hypot(x, y - h) - w : Math.abs(x) - w), door = (x, y, z) => Math.max(arch(x, y, 0.27, 0.42), Math.abs(z - 0.9) - 0.06, -y - 0.1), dframe = (x, y, z) => { const a = arch(x, y, 0.33, 0.42); return Math.max(Math.hypot(Math.max(0, Math.abs(a) - 0.02), Math.max(0, Math.abs(z - 0.95) - 0.07)) - 0.035, -y - 0.1, -z); };
  const roof = (x, y, z) => { const a = Math.atan2(z, x), r = Math.hypot(x, z), dr = 0.09 * Math.sin(a * 3 + 0.7) + 0.045 * Math.sin(a * 5), Y = y - 1.06 + dr * st(0.6, 1.4, r); let d = ell(0, 0, 0, 1.5, 1.04, 1.5)(x, Y, z); d = smax(d, -Y - 0.17, 0.2); return smax(d, -ell(0, -0.42, 0, 1.36, 0.42, 1.36)(x, Y, z), 0.1); };
  const spots = (x, y, z) => { let d = 9; for (const s of sp) d = Math.min(d, ell(s[0], s[1], s[2], s[3], s[3] * 0.42, s[3])(x, y, z)); return d; };
  const chim = (x, y, z) => { const px = x - 0.62, pz = z + 0.35; return Math.min(Math.max(Math.hypot(px + (y - 1.8) * 0.12, pz) - 0.15, Math.abs(y - 2.0) - 0.42), Math.max(Math.hypot(px + 0.07, pz) - 0.21, Math.abs(y - 2.42) - 0.05)) - 0.02; };
  const step = (x, y, z) => ell(0, -0.02, 1.2, 0.42, 0.09, 0.24)(x, y, z), base = (x, y, z) => { const a = Math.atan2(z, x), q = Math.round(a / 0.449) * 0.449; return ell(Math.cos(q) * 1.08, 0.02, Math.sin(q) * 1.08, 0.2, 0.17, 0.2)(x, y, z); };
  const f = (x, y, z) => { let d = wall(x, y, z), b = 9; for (const w of W) { const q = frame(w, x, y, z); d = smax(d, -q.hole, 0.02); b = Math.min(b, q.ring, q.bar); } d = smax(d, -Math.max(arch(x, y, 0.3, 0.42), Math.abs(z - 1) - 0.13, -y - 0.05), 0.02); if (Math.abs(x) > 0.36 || z < 0) d = smin(d, base(x, y, z), 0.05); d = smin(d, roof(x, y, z), 0.1); d = smin(d, spots(x, y, z), 0.09); return Math.min(d, b, door(x, y, z), dframe(x, y, z), chim(x, y, z), step(x, y, z)) * 0.9; };
  const m = mesh(f, [-1.75, -0.35, -1.75], [1.75, 2.6, 1.75], 0.052, { slack: 1.8, proj: 1 }); m.name = 'house';
  return log(color(m, (x, y, z, nx, ny, nz, ao) => { let w = Infinity; for (const q of W) { const g = frame(q, x, y, z); w = Math.min(w, g.ring, g.bar); } const n = fbm3(x * 3, y * 3, z * 3), d = [[wall(x, y, z), mix(WALL, WALL2, st(0.6, 0, y) * 0.7 + n * 0.5)], [roof(x, y, z), ny < -0.25 ? mix(S('#ead3bb'), S('#b78f83'), 0.5 + 0.5 * Math.sin(Math.atan2(z, x) * 40)) : mix(mix(CAPD, CAPC, st(0.9, 1.9, y) + n * 0.3), MOSS, st(0.25, 0.6, n + ny * 0.35 - 0.12) * 0.85)], [spots(x, y, z), SPOT], [Math.min(w, dframe(x, y, z)), WOOD], [door(x, y, z), mix(WOOD2, WOOD, st(0.7, 1, Math.abs(Math.sin(x * 23))))], [chim(x, y, z), mix(STONE, WALL2, 0.4 + n)], [Math.min(step(x, y, z), Math.abs(x) > 0.36 || z < 0 ? base(x, y, z) : 9), mix(STONE, MOSS, st(0, 0.6, ny + n))]]; d.sort((a, b) => a[0] - b[0]); return d[0][1].map((v) => v * (0.38 + 0.62 * ao)); }));
}
const t0 = Date.now(), what = process.argv[2] ?? 'all';
if (what === 'all') { // кожна група в окремому процесі
  const { spawn } = await import('node:child_process'); await Promise.all(['bunny', 'nature', 'tree', 'house'].map((w) => new Promise((ok, no) => spawn(process.execPath, [process.argv[1], w], { stdio: 'inherit' }).on('exit', (c) => (c ? no(new Error(w)) : ok()))))); }
if (what === 'bunny') { const b = bunny(); writeFileSync('assets-src/bunny.glb', glb([b.m], b)); }
if (what === 'tree') writeFileSync('assets-src/tree.glb', glb([greatTree()]));
if (what === 'house') writeFileSync('assets-src/house.glb', glb([house()]));
if (what === 'nature') writeFileSync('assets-src/nature.glb', glb([...[[1, 1, 0.75, 0.9], [2, 0.85, 0.95, 0.75], [3, 1.25, 0.55, 0.95], [4, 0.7, 0.6, 0.65]].map((a, i) => rock('rock' + i, ...a)), ...[1, 2, 3].map((s) => menhir('menhir' + (s - 1), s)), ...[1, 2, 3].map((s) => trunk('trunk' + (s - 1), s)), ...[1, 2, 3].map((s) => trunk('trunkFar' + (s - 1), s, 0.21)), ...shroom()]));
console.log(what, ((Date.now() - t0) / 1000).toFixed(1) + ' с');
