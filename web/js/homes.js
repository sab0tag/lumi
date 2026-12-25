// Хатинки й вітряки: черепиця поштучно, тесані рами, квіти на стінах, вітрила. Стіни, двері й віконця — моделі з tools/build-homes.js.
import * as THREE from 'three';
import { mat, merge, paintSmooth, limb, xf } from './gfx.js';
import { block } from './valley-view.js';
import { lod, leafCloud } from './nature.js';
import { clump } from './foliage.js';
import { rng, noise, smooth, lerp } from './world.js';
const C = (c) => new THREE.Color(c), pick = (G, n) => [G[n] ?? G[n + '_lo'], G[n + '_lo'] ?? G[n]], WOOD = '#7d5136', wood = (k = 0) => (x, y, z, c) => c.set(WOOD).lerp(C('#b07a4a'), 0.15 + 0.75 * noise(x * 5 + k, (y + z) * 2.2 + k));
/** Одна черепичина: заокруглена (round), гостра (point) чи пряма (flat). Верхній край у нулі, спадає вздовж +z, лице — вгору. */
function tile(w, L, form, thick = 0.055) {
  const h = w / 2 * 0.94, pts = form === 'point' ? [[-h, 0], [-h, L * 0.6], [-h * 0.55, L * 0.84], [0, L], [h * 0.55, L * 0.84], [h, L * 0.6], [h, 0]] : form === 'flat' ? [[-h, 0], [-h, L * 0.93], [-h * 0.8, L], [h * 0.8, L], [h, L * 0.93], [h, 0]] : [[-h, 0], [-h, L * 0.62], ...[0.2, 0.4, 0.6, 0.8].map((k) => [-h * Math.cos(k * Math.PI), L * (0.62 + 0.38 * Math.sin(k * Math.PI))]), [h, L * 0.62], [h, 0]];
  const n = pts.length, P = [], N = [], I = [], up = (x) => thick * (1 - 0.55 * (x / h) ** 2); P.push(0, up(0) + 0.008, L * 0.45); N.push(0, 1, 0);
  for (const [k, y0, slope] of [[0.86, 0, 0.18], [1, -0.022, 0.9], [1, -0.075, 2.5]]) for (const [x, z] of pts) { const cz = L * 0.45, X = x * k, Z = z < 0.01 ? 0 : cz + (z - cz) * k, l = Math.hypot(x, z - cz) || 1; P.push(X, up(X) + y0, Z); const q = Math.hypot(1, slope); N.push(x / l * slope / q, 1 / q, (z - cz) / l * slope / q); }
  for (let i = 0; i < n - 1; i++) { I.push(0, i + 1, i + 2); for (const b of [1, 1 + n]) I.push(b + i, b + n + i, b + i + 1, b + i + 1, b + n + i, b + n + i + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
}
/** Дах із черепиць за профілем y(d), d — відстань від осі. R — край, r0 — де закінчується верхівка. */
export function tiled(y, R, { r0 = 0.3, row = 0.44, w = 0.56, form = 'round', lo, hi, odd = hi, moss = 0.25, seed = 1, long = 1.62 } = {}) {
  const r = rng(seed * 31 + 7), q = [], a0 = C(lo), a1 = C(hi), a2 = C(odd), green = C('#6f8a3a'), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4(), W = new THREE.Vector3(), grade = (d) => (y(d + 0.03) - y(d - 0.03)) / 0.06; let d = R, j = 0;
  while (d > r0) { const s = grade(Math.max(0.05, d - row * 0.4)), l = Math.hypot(1, s), top = d - row * long / l, n = Math.max(6, Math.round(6.2832 * d / w)), wide = 6.2832 * d / n;
    for (let i = 0; i < n; i++) { const a = (i + (j % 2) * 0.5 + (r() - 0.5) * 0.12) / n * 6.2832, L = row * long * (0.95 + r() * 0.12), g = tile(wide * 1.03, L, form); Z.set(Math.sin(a) / l, s / l, Math.cos(a) / l); X.set(Math.cos(a), 0, -Math.sin(a)); Y.crossVectors(Z, X); const m = Math.max(0.04, top); W.set(Math.sin(a) * m, y(m), Math.cos(a) * m).addScaledVector(Y, -0.03);
      // до верху черепиця вужчає, щоб сусідні не перехрещувались
      const p = g.attributes.position, k = Math.max(0.12, m / d); for (let v = 0; v < p.count; v++) { const t = Math.min(1, Math.max(0, p.getZ(v) / L)); p.setX(v, p.getX(v) * lerp(k, 1, t)); p.setY(v, p.getY(v) + t * 0.05); }
      const c = a0.clone().lerp(a1, smooth(R, r0, d) * 0.55 + r() * 0.45); if (r() < 0.14) c.lerp(a2, 0.6); const mo = noise(W.x * 0.9 + seed * 7, W.z * 0.9 + 3), f = 0.88 + r() * 0.2; c.multiplyScalar(f).lerp(green, moss * smooth(0.52, 0.72, mo)); const tone = c.clone(), edge = c.clone().multiplyScalar(0.62);
      const t = paintSmooth(g, (px, py, pz, o) => o.copy(py < 0 ? edge : tone).multiplyScalar(0.8 + 0.25 * Math.min(1, pz / L))); t.applyMatrix4(M.makeRotationFromEuler(new THREE.Euler(0, (r() - 0.5) * 0.07, 0))); t.applyMatrix4(M.makeBasis(X, Y, Z).setPosition(W)); q.push(t); }
    d -= row / l; j++; }
  return merge(q);
}
/** Підшивка даху з кроквами: її видно знизу. */
function eaves(y, R, inner, seed) {
  const pts = [new THREE.Vector2(inner, y(inner) - 0.34), new THREE.Vector2(R - 0.06, y(R) - 0.12), new THREE.Vector2(R - 0.02, y(R) - 0.04), new THREE.Vector2(R * 0.8, y(R * 0.8) - 0.05), new THREE.Vector2(0.02, y(0.02) - 0.05)], q = [paintSmooth(new THREE.LatheGeometry(pts, 48), wood(seed))];
  for (let i = 0; i < 22; i++) { const a = i / 22 * 6.2832, s = Math.sin(a), c = Math.cos(a), at = (d, o) => [s * d, y(d) - o, c * d]; q.push(paintSmooth(limb([at(inner - 0.1, 0.42), at((inner + R) / 2, 0.24), at(R - 0.02, 0.15)], 0.06, 0.05, 3, 6), wood(i))); } return merge(q);
}
const beam = (w, h, d, x, y, z, seed, rz = 0) => xf(paintSmooth(block(w, h, d, seed), wood(seed)), x, y, z, 0, 0, rz);
/** Рама прямокутного вікна з перетинками й підвіконням. */
const sash = (w, h, x, y, z, bars) => [beam(w + 0.24, 0.13, 0.16, x, y + h / 2 + 0.05, z, 3), beam(w + 0.34, 0.12, 0.26, x, y - h / 2 - 0.06, z + 0.05, 5), ...[-1, 1].map((s) => beam(0.12, h + 0.06, 0.15, x + s * (w / 2 + 0.05), y, z, 7 + s)), beam(w, 0.05, 0.06, x, y + h * 0.05, z + 0.07, 11), ...bars.map((u) => beam(0.05, h, 0.06, x + u, y, z + 0.07, 13 + u))];
const ROOF = [
  { form: 'round', lo: '#b4503c', hi: '#e58a60', odd: '#f3b27a', seed: 3 }, { form: 'point', lo: '#5650ae', hi: '#938ae0', odd: '#6fb0dc', seed: 5 }, { form: 'flat', lo: '#2f7a68', hi: '#79b893', odd: '#c6cf7c', seed: 9, moss: 0.6, w: 0.44 },
];
/** Хатинка села. to — її група; roofAt(d) — висота даху, по якому ходять. Повертає, де ростуть квіти (у світі додає gardens). */
export function cottage(to, G, i, { roofAt, R, wallR, doors, panes, fragment }) {
  const solid = mat({ std: true, detail: 'soft', rough: 0.9, rim: 0.12, fragment }), timber = mat({ std: true, detail: 'soft', rough: 0.8, fragment }), add = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; to.add(o); return o; }, put = (n, a, r, y, s = 1) => { const l = lod(...pick(G, n), timber, 12); l.position.set(Math.sin(a) * r, y, Math.cos(a) * r); l.rotation.y = a; l.scale.setScalar(s); to.add(l); return l; };
  const y = (d) => roofAt(Math.max(0, d)) - 0.05, tint = ['#ffffff', '#f3ecff', '#f4fff0'][i]; to.add(lod(...pick(G, 'cottage'), mat({ std: true, detail: 'soft', rough: 0.9, rim: 0.12, color: tint, fragment }), 15));
  add(merge([tiled(y, R + 0.1, ROOF[i]), eaves(y, R + 0.05, wallR - 0.05, i)]), mat({ std: true, detail: 'soft', rough: 0.72, rim: 0.3, fragment }));
  for (const [a, r, s] of doors) put('door', a, r, 0, s); for (const [a, r, h] of panes) put('porthole', a, r, h, 0.95);
  const q = []; if (i === 1) for (const s of [-1, 1]) q.push(...sash(0.6, 0.78, s * 1.12, 1.15, 2.86, [0])); if (i === 2) q.push(...sash(1.48, 0.83, 0, 2.65, 2.86, [-0.37, 0, 0.37])); if (q.length) add(merge(q), timber);
  // верхівка: маківка з флюгером-кулькою, на неї можна стати
  add(merge([paintSmooth(new THREE.SphereGeometry(0.42, 20, 10, 0, 6.2832, 0, 1.4).scale(1, 0.42, 1).translate(0, y(0) - 0.09, 0), ROOF[i].lo), paintSmooth(new THREE.SphereGeometry(0.1, 14, 10).translate(0, y(0) + 0.12, 0), '#e9b95a')]), solid);
}
/** Витка зелень і квіти: кутки фасаду, карниз, мох на даху. h — {x, y, z, yaw}. */
export function gardens(root, homes, roofAt, R) {
  const leaf = [], fl = [], r = rng(512), TONE = [['#e8577e', '#ffd0dc'], ['#8f7be6', '#e6dcff'], ['#f2a23e', '#fff0b8']];
  homes.forEach((h, i) => { const s = Math.sin(h.yaw), c = Math.cos(h.yaw), at = (x, y, z) => [h.x + x * c + z * s, h.y + y, h.z - x * s + z * c], put = (x, y, z, q, n, k = 0) => { const p = at(x, y, z), O = at(x * 0.7, y - 0.3, z * 0.7); clump(leaf, r, [...p, q], O, n, 0.34, '#3f6f2e', '#9cba52', 0.8); if (k) clump(fl, r, [p[0], p[1] + 0.03, p[2], q * 1.08], O, k, 0.24, ...TONE[i]); };
    for (const side of [-1, 1]) { const top = side === (i % 2 ? 1 : -1) ? 3.5 : 1.7; for (let y = 0.15, k = 0; y < top; y += 0.42, k++) put(side * (1.98 + 0.12 * Math.sin(k * 1.7)), y, 2.42 + 0.14 * Math.cos(k * 2.1), 0.36 - y * 0.03, 13, 6); if (top > 3) for (const u of [0.35, 0.8, 1.2]) put(side * (1.95 - u * 0.25), 3.35 + u * 0.12, 3.0 + u * 0.14, 0.26, 9, 5); }
    for (const a of [1.75, -1.85, 2.9]) for (let y = 0.1, k = 0; y < 2.9; y += 0.45, k++) put(Math.sin(a + 0.05 * Math.sin(k * 2)) * 2.92, y, Math.cos(a + 0.05 * Math.sin(k * 2)) * 2.92, 0.34, 10, k % 2 ? 4 : 0);
    const n = i === 2 ? 15 : 6; for (let k = 0; k < n; k++) { const a = 1.3 + (k * 2.4) % 3.7, d = R * (0.45 + 0.5 * r()); put(Math.sin(a) * d, roofAt(d) + 0.0, Math.cos(a) * d, 0.2 + r() * 0.12, 8, i === 2 ? 6 : 2); } });
  leafCloud(root, leaf, { grow: 0.6, size: 40 }); leafCloud(root, fl, { grow: 0.2, size: 40, tex: 'blossom', shadow: false });
}

// ---------- вітряки ----------
/** Вежа з черепичним ковпаком. wide — ширина відносно селищної вежі (2,3 м унизу), y0 — на скільки опустити. */
export function millTower(G, { wide = 1, tint = '#ffffff', lo, hi, odd, seed = 1, door = [0, 1], panes = [], alive = false, hub = 7, fragment } = {}) {
  const g = new THREE.Group(), o = { std: true, detail: 'soft', alive, fragment }, timber = mat({ ...o, rough: 0.8 }), t = lod(...pick(G, 'tower'), mat({ ...o, rough: 0.92, rim: 0.12, color: tint }), 18); t.scale.set(wide, 1, wide); g.add(t); const rad = (y) => (2.3 - 0.896 * smooth(-0.5, 9, y)) * wide;
  const put = (n, a, y, s) => { const l = lod(...pick(G, n), timber, 12), r = rad(y) + 0.07; l.position.set(Math.sin(a) * r, y, Math.cos(a) * r); l.rotation.order = 'YXZ'; l.rotation.set(n === 'door' ? 0 : -0.07, a, 0); l.scale.setScalar(s); g.add(l); }; put('door', door[0], 0, door[1]); for (const [a, y, s] of panes) put('porthole', a, y, s);
  const R = 2.02 * wide, H = 2.5, y = (d) => 7.62 + H * Math.pow(Math.max(0, 1 - d / (R * 1.02)), 1.12) - 0.16 * smooth(R * 0.75, R, d), cap = merge([tiled(y, R, { r0: 0.16, row: 0.36, w: 0.4, lo, hi, odd, seed, moss: 0.12 }), eaves(y, R - 0.03, rad(7.5) - 0.05, seed), paintSmooth(new THREE.SphereGeometry(0.2, 16, 12).scale(1, 1.25, 1).translate(0, 7.68 + H, 0), '#e9b95a'), paintSmooth(new THREE.ConeGeometry(0.05, 0.6, 8).translate(0, 8.15 + H, 0), '#e9b95a'),
    paintSmooth(new THREE.CylinderGeometry(0.17, 0.2, 1.7 * wide + 0.5, 14).rotateX(Math.PI / 2).translate(0, hub, 1.25 * wide), wood(4))]), c = new THREE.Mesh(cap, mat({ ...o, rough: 0.72, rim: 0.3 })); c.castShadow = c.receiveShadow = true; g.add(c); return g;
}
/** Чотири крила: щогла, ґратка й напнуте полотно з латками. L — довжина, w — ширина, a і b — кольори смуг. */
export function sails({ L = 4.4, w = 1.1, a = '#fbead0', b = '#e8c9a0', trade = false } = {}) {
  const q = [paintSmooth(new THREE.CylinderGeometry(0.34, 0.38, 0.5, 18).rotateX(Math.PI / 2), wood(1)), paintSmooth(new THREE.SphereGeometry(0.2, 16, 12).scale(1, 1, 0.7).translate(0, 0, 0.28), '#e9b95a')];
  for (let k = 0; k < 4; k++) { const one = [], c1 = C(trade && k % 2 ? b : a), c2 = C(trade && k % 2 ? a : b), y0 = L * 0.21, y1 = L * 0.985, bow = (u, v) => 0.05 + 0.17 * Math.sin(v * Math.PI) * Math.sin(Math.min(1, u * 1.1) * Math.PI * 0.8) + 0.13 * u;
    one.push(paintSmooth(limb([[0, 0, 0], [0.01, L * 0.5, 0.02], [0, L * 1.02, 0.05]], 0.115, 0.06, 6, 9), wood(k * 3)), paintSmooth(limb([[w, y0 + 0.05, 0.12], [w + 0.02, (y0 + y1) / 2, 0.15], [w - 0.03, y1, 0.12]], 0.038, 0.034, 6, 7), wood(k + 9))); const N = Math.round((y1 - y0) / 0.62); for (let i = 0; i <= N; i++) { const y = lerp(y0, y1, i / N); one.push(paintSmooth(limb([[-0.14, y, -0.01], [w * 0.5, y, 0.02], [w + 0.07, y + 0.02, 0.1]], 0.036, 0.03, 4, 6), wood(i + k))); }
    // полотно: нерівний край, смуги, шов
    const nx = 6, ny = 40, P = [], I = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / ny; P.push(0.05 + u * (w - 0.09) * (1 - 0.05 * Math.abs(Math.sin(v * N * Math.PI)) * u), lerp(y0 + 0.05, y1 - 0.05, v), bow(u, v)); if (i < nx && j < ny) { const p = j * (nx + 1) + i; I.push(p, p + 1, p + nx + 1, p + 1, p + nx + 2, p + nx + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); one.push(paintSmooth(g, (x, y, z, c) => { const v = (y - y0) / (y1 - y0), s = trade ? smooth(0.49, 0.51, v) : smooth(0.44, 0.5, Math.abs(((v * N / 2) % 1) - 0.5) * 2) * 0.35; c.copy(c1).lerp(c2, s).multiplyScalar(0.88 + 0.2 * noise(x * 3 + k * 4, y * 2.2)); }));
    for (const z of [0.42]) one.push(paintSmooth(limb([[0, 0, z], [w * 0.5, L * 0.45, 0.27], [w, L * 0.8, 0.14]], 0.014, 0.012, 4, 5), '#d9c49a')); for (const p of one) { if (p.attributes.uv) p.deleteAttribute('uv'); q.push(p.rotateZ(k * Math.PI / 2)); } }
  return merge(q.map((g) => { if (g.attributes.uv) g.deleteAttribute('uv'); return g; }));
}
