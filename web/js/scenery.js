// Долина Пробудження: рельєф, рослини, велике дерево, острівці, небо, вода.
import * as THREE from 'three';
import { U, LIFE, mat, paint, paintSmooth, merge, xf, limb, canvasTex, halo, shader } from './gfx.js';
import * as W from './world.js';
const { rng, noise, fbm, smooth, lerp } = W;
const V = THREE.Vector3, col = (h) => new THREE.Color(h);
const G1 = col('#4f9a3a'), G2 = col('#8fcf4a'), G3 = col('#2f7d4d'), SAND = col('#e3c48d'), ROCK = col('#8a7a86'), ROCK2 = col('#5d5674'), MUD = col('#6fae9c');
export function grassColor(x, z, c) { const n = fbm(x * 0.09, z * 0.09), m = noise(x * 0.035 + 9, z * 0.035); c.copy(G1).lerp(G2, smooth(0.3, 0.75, n)).lerp(G3, smooth(0.55, 0.9, m) * 0.6); return c; }
const sectorList = [];
/** Ховає далекі ділянки трави; k — множник якості. */
export function cullSectors(x, z, k) { for (const q of sectorList) { const b = q.boundingSphere; q.visible = Math.hypot(b.center.x - x, b.center.z - z) - b.radius < q.userData.far * k; } }
const dummy = new THREE.Object3D();
function instanced(geo, material, items, place) {
  const m = new THREE.InstancedMesh(geo, material, items.length), c = new THREE.Color();
  items.forEach((it, i) => { dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); c.set(0xffffff); place(it, dummy, c, i); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); m.setColorAt(i, c); });
  m.frustumCulled = false; return m;
}

function ground() {
  const rings = 96, segs = 200, pos = [], cl = [], idx = [], c = new THREE.Color();
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= segs; j++) {
    const a = j / segs * Math.PI * 2, r = W.edge(a) * (i / rings) * 0.9999, x = Math.cos(a) * r, z = Math.sin(a) * r, y = W.terrainRaw(x, z);
    pos.push(x, y, z); grassColor(x, z, c);
    const e = 0.6, sl = Math.hypot(W.terrainRaw(x + e, z) - W.terrainRaw(x - e, z), W.terrainRaw(x, z + e) - W.terrainRaw(x, z - e)) / (2 * e);
    c.lerp(SAND, smooth(2.1, 1, W.pathDist(x, z) + noise(x * 0.8, z * 0.8) * 1.1) * 0.85);
    const dp = Math.hypot(x - W.POND.x, z - W.POND.z); c.lerp(SAND, smooth(W.POND.r + 3.5, W.POND.r + 0.5, dp) * 0.7).lerp(MUD, smooth(W.POND.r, W.POND.r - 5, dp));
    c.lerp(noise(x, y * 1.5) > 0.5 ? ROCK : ROCK2, smooth(1, 1.9, sl)); c.toArray(cl, cl.length);
    if (i < rings && j < segs) { const k = i * (segs + 1) + j, w = segs + 1; idx.push(k, k + 1, k + w, k + 1, k + w + 1, k + w); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat()); m.receiveShadow = true; return m;
}
/** Скеляста нижня частина острова. */
function underside(radius, topY, depth, segs, rings, seed) {
  const pos = [], idx = [];
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= segs; j++) {
    const a = j / segs * Math.PI * 2, t = i / rings, cx = Math.cos(a), cz = Math.sin(a), n = noise(cx * 3 + seed + 10, cz * 3 + t * 4 + 10), n2 = noise(cx * 9 + seed + 20, cz * 9 + t * 9 + 20);
    const r = radius(a) * (i === 0 ? 1 : Math.pow(1 - t, 0.62) * (0.8 + n * 0.32) + 0.02 * n2);
    pos.push(cx * r, topY(cx * radius(a), cz * radius(a)) - t * depth * (0.75 + n * 0.5) + (i ? (n2 - 0.5) * depth * 0.06 : 0), cz * r);
    if (i < rings && j < segs) { const k = i * (segs + 1) + j, w = segs + 1; idx.push(k, k + 1, k + w, k + 1, k + w + 1, k + w); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const a = col('#a48f8b'), b = col('#4b4a74'), moss = col('#5e9a4c');
  return paint(g, (x, y, z, c) => { c.copy(a).lerp(b, smooth(0, -depth * 0.8, y - topY(x, z) * 0.2)).multiplyScalar(0.82 + noise(x * 0.6 + 40, y * 0.9 + z * 0.4) * 0.36); if (y > topY(x, z) - depth * 0.05) c.lerp(moss, 0.6); });
}
function islets(root) {
  const geos = [];
  for (const o of W.ISLETS) {
    const top = xf(new THREE.SphereGeometry(o.r, 28, 8, 0, 6.2832, 0, Math.PI / 2), 0, 0, 0, 0, 0, 0, 1, 0.7 / o.r, 1);
    geos.push(xf(paintSmooth(top, (x, y, z, c) => grassColor(x + o.x, z + o.z, c)), o.x, o.y, o.z));
    geos.push(xf(underside((a) => o.r * (1 + 0.04 * Math.sin(a * 5)), () => 0.02, o.r * 1.7, 26, 9, o.x), o.x, o.y, o.z));
  }
  const m = new THREE.Mesh(merge(geos), mat()); m.receiveShadow = true; root.add(m);
  // далекі острови на обрії
  const r = rng(5), far = [];
  for (let i = 0; i < 16; i++) { const a = r() * 6.283, d = 150 + r() * 130, s = 5 + r() * 13; far.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, y: -8 + r() * 62, s, a }); }
  const one = merge([paintSmooth(new THREE.SphereGeometry(1, 14, 5, 0, 6.2832, 0, Math.PI / 2).scale(1, 0.22, 1), '#6fb457'), underside(() => 1, () => 0, 1.9, 14, 6, 3)]), lv = []; for (const o of far) for (let k = 0; k < 4; k++) blob(lv, r, o.x + Math.cos(k * 1.9 + o.a) * 0.45 * o.s, o.y + 0.42 * o.s, o.z + Math.sin(k * 1.9 + o.a) * 0.45 * o.s, (0.24 + k * 0.04) * o.s, 26, 0.3 * o.s, ...PAL[['green', 'pink', 'green', 'gold'][(k + (o.a * 3 | 0)) % 4]]);
  root.add(leafCloud(lv, 0.8));
  root.add(instanced(one, mat(), far, (o, d) => { d.position.set(o.x, o.y, o.z); d.scale.setScalar(o.s); d.rotation.y = o.a; }));
}

const leafTex = canvasTex(256, (g, s) => {
  const r = rng(9); g.clearRect(0, 0, s, s);
  for (let i = 0; i < 46; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * s * 0.36, l = s * (0.1 + r() * 0.05), v = 205 + r() * 50 | 0; g.save(); g.translate(s / 2 + Math.cos(a) * d, s / 2 + Math.sin(a) * d); g.rotate(a + (r() - 0.5) * 1.6); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * 0.75, l, 0); g.quadraticCurveTo(0, l * 0.75, -l, 0); g.fill(); g.restore(); }
});
function leafCloud(items, grow, glow) { // items: {x,y,z,n:[..],s,c}
  const g = new THREE.PlaneGeometry(1, 1), m = instanced(g, mat({ billboard: true, map: leafTex, grow, glow, vc: false }), items, (o, d, c) => { d.position.set(o.x, o.y, o.z); d.scale.setScalar(o.s); c.copy(o.c); });
  g.setAttribute('aN', new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap((o) => o.n)), 3)); return m;
}
const PAL = { green: ['#3f8f45', '#9bd65a'], pink: ['#d96a9c', '#ffc4dc'], gold: ['#df8f2e', '#ffe07a'] };
function blob(out, r, x, y, z, R, count, size, lo, hi, flat = 0.8) {
  for (let i = 0; i < count; i++) {
    const u = r() * 2 - 1, a = r() * 6.283, q = Math.sqrt(1 - u * u), n = [q * Math.cos(a), u, q * Math.sin(a)], d = R * (0.72 + r() * 0.32), c = col(lo).lerp(col(hi), smooth(-0.7, 0.9, u + (r() - 0.5) * 0.5));
    out.push({ x: x + n[0] * d, y: y + n[1] * d * flat, z: z + n[2] * d, n: [n[0] * 0.8, n[1] * 0.8 + 0.35, n[2] * 0.8], s: size * (0.75 + r() * 0.5), c });
  }
}
function trees(root) {
  const r = rng(21), leaves = [], shade = [], bark = (x, y, z, c) => c.set('#7a5a4a').lerp(col('#4f7a3c'), smooth(0.55, 0.8, noise(x * 3 + 9, y * 1.5 + z)) * 0.7);
  const trunk = merge([paintSmooth(limb([[0, -0.6, 0], [0.18, 0.9, 0.05], [-0.1, 2, -0.12], [0.1, 3.4, 0.1]], 0.46, 0.2, 8, 8, 0.07), bark), paintSmooth(limb([[0, 1.7, 0], [0.7, 2.5, 0.2], [1.2, 3.3, 0.4]], 0.2, 0.08, 5, 5), bark), paintSmooth(limb([[0, 1.9, 0], [-0.7, 2.7, -0.3], [-1.1, 3.4, -0.5]], 0.2, 0.08, 5, 5), bark), ...[0, 1, 2, 3].map((k) => paintSmooth(limb([[0, 0.5, 0], [Math.cos(k * 1.6) * 0.5, 0.12, Math.sin(k * 1.6) * 0.5], [Math.cos(k * 1.6) * 1.1, -0.35, Math.sin(k * 1.6) * 1.1]], 0.2, 0.06, 4, 5), bark))]);
  const tm = instanced(trunk, mat(), W.TREES, (t, d) => { t.rot = r() * 6.28; d.position.set(t.x, t.y, t.z); d.scale.setScalar(t.s); d.rotation.y = t.rot; }); tm.castShadow = true; root.add(tm);
  for (const t of W.TREES) {
    const [lo, hi] = PAL[t.kind], c = Math.cos(-t.rot), s = Math.sin(-t.rot);
    for (const [x, y, z, R, n] of [[0, 4.5, 0, 1.75, 30], [1.3, 3.8, 0.4, 1.3, 20], [-1.2, 3.9, -0.5, 1.35, 20], [0.1, 3.7, 1.2, 1.1, 14]]) {
      const X = t.x + (x * c - z * s) * t.s, Z = t.z + (x * s + z * c) * t.s, Y = t.y + y * t.s; blob(leaves, r, X, Y, Z, R * t.s, n, 1.5 * t.s, lo, hi); shade.push([X, Y, Z, R * t.s * 0.85]);
    }
  }
  root.add(leafCloud(leaves, 0.62));
  return shade;
}
function worldTree(root, shade) {
  const T = W.TREE, r = rng(4), y0 = T.y, bark = (x, y, z, c) => c.set('#8a6652').lerp(col('#5c4560'), noise(x * 1.2 + 30, y * 0.35 + z * 1.2 + 30)).lerp(col('#6c9a48'), smooth(0.6, 0.8, noise(x * 0.9 + 9, y * 0.5 + z * 0.9)) * smooth(16, 2, y) * 0.8);
  const parts = [], leaves = [], tips = [];
  for (let k = 0; k < 3; k++) { const a = k * 2.094; parts.push(paintSmooth(limb([0, 4, 9, 14, 19, 24].map((h, i) => [Math.cos(a + i * 0.62) * (1.55 - i * 0.12), h - 1.5, Math.sin(a + i * 0.62) * (1.55 - i * 0.12)]), 2.5, 1, 22, 14, 0.07), bark)); }
  for (let k = 0; k < 9; k++) { const a = k * 0.698 + 0.2, l = 7 + r() * 4.5, sx = Math.cos(a), sz = Math.sin(a), g = (d) => W.terrainRaw(T.x + sx * d, T.z + sz * d) - y0; parts.push(paintSmooth(limb([[sx * 1, 4, sz * 1], [sx * 3, 1.5, sz * 3], [sx * l * 0.65 - sz, g(l * 0.65) + 0.5, sz * l * 0.65 + sx], [sx * l, g(l) - 0.7, sz * l]], 1.25, 0.25, 10, 7, 0.06), bark)); }
  for (let k = 0; k < 11; k++) {
    const a = k * 2.4 + 0.3, h = 12.5 + k * 0.95, l = 13.5 - k * 0.55, sx = Math.cos(a), sz = Math.sin(a), e = [sx * l, h + 5.5 + r() * 2, sz * l];
    parts.push(paintSmooth(limb([[sx * 0.6, h, sz * 0.6], [sx * l * 0.4 - sz * 1.2, h + 1.6, sz * l * 0.4 + sx * 1.2], [sx * l * 0.75, h + 3.2, sz * l * 0.75], e], 0.95, 0.2, 9, 7, 0.05), bark));
    const R = 4.1 + r() * 1.2, hue = k % 3; blob(leaves, r, T.x + e[0], y0 + e[1], T.z + e[2], R, 120, 3, ['#2f9a78', '#4d9a3e', '#c9722f'][hue], ['#a5f0c0', '#d5ee74', '#ffe08a'][hue], 0.72); shade.push([T.x + e[0], y0 + e[1], T.z + e[2], R * 0.9]); tips.push([T.x + e[0], y0 + e[1] - 2, T.z + e[2]]);
  }
  for (const [x, y, z, R, lo, hi] of [[0, 28, 0, 6.5, '#3f9a55', '#f2f29a'], [4, 24.5, 4, 4.8, '#2f9a78', '#b9f3b4'], [-4, 25, -3, 5, '#4d9a3e', '#e6f088']]) { blob(leaves, r, T.x + x, y0 + y, T.z + z, R, 190, 3.2, lo, hi, 0.75); shade.push([T.x + x, y0 + y, T.z + z, R * 0.9]); }
  const m = new THREE.Mesh(merge(parts), mat({ glow: '#000000' })); m.position.set(T.x, y0, T.z); m.castShadow = m.receiveShadow = true; root.add(m);
  const lm = leafCloud(leaves, 0.4); root.add(lm);
  // світлові нитки з крони
  const strands = []; for (const t of tips) for (let i = 0; i < 4; i++) { const x = t[0] + (r() - 0.5) * 6, z = t[2] + (r() - 0.5) * 6, n = 5 + (r() * 6 | 0); for (let j = 0; j < n; j++) strands.push(x, t[1] - j * 0.75, z); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(strands, 3));
  const lights = new THREE.Points(g, shader({ blending: THREE.AdditiveBlending, uniforms: { uOn: { value: 0 } }, vertexShader: `uniform float uTime,uOn;varying float vA;void main(){vec3 p=position;p.x+=sin(uTime*.8+p.y*.5)*.25;vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;vA=uOn*(.55+.45*sin(uTime*2.+p.y*2.+p.x*5.));gl_PointSize=340./-m.z;}`, fragmentShader: `varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(1.,.86,.5,1.)*vA*(smoothstep(1.,0.,d)*.35+smoothstep(.35,.0,d));}` }));
  root.add(lights);
  return { trunk: m, leaves: lm, lights };
}
function plants(root) {
  const r = rng(31), tufts = [], flowers = [], c1 = new THREE.Color(), blade = [];
  for (let k = 0; k < 6; k++) { const a = k * 1.047 + 0.3, x = Math.cos(a) * 0.11, z = Math.sin(a) * 0.11, w = 0.032, h = 0.26 + (k % 3) * 0.12, tx = x * 2.4, tz = z * 2.4, px = -Math.sin(a) * w, pz = Math.cos(a) * w; blade.push([x - px, 0, z - pz], [x + px, 0, z + pz], [tx, h, tz]); }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(blade.flat(), 3)); bg.setAttribute('normal', new THREE.Float32BufferAttribute(blade.flatMap(() => [0, 1, 0]), 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(blade.flatMap((p) => (p[1] ? [1.45, 1.4, 1.15] : [0.86, 0.9, 0.84])), 3));
  const ok = (x, z, m) => { const d = Math.hypot(x, z); return W.edge(Math.atan2(z, x)) - d > 0.4 && W.pathDist(x, z) > m && Math.hypot(x - W.POND.x, z - W.POND.z) > W.POND.r + 1.4; };
  const steep = (x, z) => Math.hypot(W.terrainRaw(x + 0.5, z) - W.terrainRaw(x - 0.5, z), W.terrainRaw(x, z + 0.5) - W.terrainRaw(x, z - 0.5)) > 1;
  while (tufts.length < 24000) { const a = r() * 6.283, d = Math.sqrt(r()) * 72, x = Math.cos(a) * d, z = Math.sin(a) * d; if (ok(x, z, 1.7) && !steep(x, z)) tufts.push([x, W.terrainRaw(x, z) - 0.03, z, 0.8 + r() * 0.8 + noise(x * 0.1, z * 0.1) * 0.7]); }
  const PET = ['#ff8fb8', '#ffd65c', '#ffffff', '#a88bff', '#ff7a6b', '#7fb6ff'];
  while (flowers.length < 1900) { const a = r() * 6.283, d = Math.sqrt(r()) * 70, x = Math.cos(a) * d, z = Math.sin(a) * d, patch = noise(x * 0.13 + 50, z * 0.13); if (patch > 0.5 && ok(x, z, 1.5) && !steep(x, z)) flowers.push([x, W.terrainRaw(x, z), z, 0.7 + r() * 0.7, PET[(noise(x * 0.07, z * 0.07 + 30) * 6 + r() * 2 | 0) % 6]]); }
  for (const o of W.ISLETS) for (let i = 0; i < o.r * 26; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * o.r * 0.95, x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d, y = W.groundAt(x, z).h; if (i % 8 === 0) flowers.push([x, y, z, 1, PET[i % 6]]); else tufts.push([x, y - 0.03, z, 0.8 + r() * 0.7]); }
  // ділянки 24×24 м: невидимі й далекі відсікаються цілком
  const sectors = (geo, m, items, place, far) => { const cells = new Map(); for (const t of items) { const k = Math.round(t[0] / 24) + ',' + Math.round(t[2] / 24); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(t); } for (const list of cells.values()) { const q = instanced(geo, m, list, place); q.computeBoundingSphere(); q.boundingSphere.radius += 1.5; q.frustumCulled = true; q.receiveShadow = true; q.userData.far = far; root.add(q); sectorList.push(q); } };
  sectors(bg, mat({ side: THREE.DoubleSide, wind: 0.16, grow: 0.6, bend: true, flat: true }), tufts, (t, d, c) => { d.position.set(t[0], t[1], t[2]); d.scale.setScalar(t[3]); d.rotation.y = r() * 6.28; grassColor(t[0], t[2], c1); c.copy(c1).multiplyScalar(1.05); }, 62);
  sectors(flowerGeo(), mat({ side: THREE.DoubleSide, wind: 0.16, grow: 0, bend: true, flat: true }), flowers, (t, d, c) => { d.position.set(t[0], t[1], t[2]); d.scale.setScalar(t[3]); d.rotation.set((r() - 0.5) * 0.4, r() * 6.28, 0); c.set(t[4]); }, 75);
  // папороть і біолюмінесцентні гриби
  const small = []; while (small.length < 150) { const t = W.TREES[r() * W.TREES.length | 0], a = r() * 6.28, d = 0.9 + r() * 1.8, x = t.x + Math.cos(a) * d, z = t.z + Math.sin(a) * d, y = W.groundAt(x, z).h; if (Number.isFinite(y)) small.push([x, y, z, 0.5 + r() * 0.9, r() < 0.5 ? '#56e0d8' : '#c58bff']); }
  const sg = merge([paintSmooth(new THREE.CylinderGeometry(0.05, 0.07, 0.4, 6).translate(0, 0.18, 0), '#f4ead9'), paintSmooth(new THREE.SphereGeometry(0.2, 10, 6, 0, 6.2832, 0, 1.6).scale(1, 0.85, 1).translate(0, 0.34, 0), '#ffffff')]);
  root.add(instanced(sg, mat({ grow: 0.5, glow: '#16323a' }), small, (t, d, c) => { d.position.set(t[0], t[1], t[2]); d.scale.setScalar(t[3]); d.rotation.set((r() - 0.5) * 0.4, 0, (r() - 0.5) * 0.4); c.set(t[4]); }));
}
export function flowerGeo() {
  const p = [], n = [], c = []; const tri = (a, b, d, k) => { p.push(...a, ...b, ...d); for (let i = 0; i < 3; i++) { n.push(0, 1, 0); c.push(...k); } };
  tri([-0.02, 0, 0], [0.02, 0, 0], [0, 0.42, 0], [0.25, 0.55, 0.25]);
  for (let i = 0; i < 5; i++) { const a = i * 1.2566, b = a + 0.5, d = a - 0.5, R = 0.17; tri([0, 0.4, 0], [Math.cos(d) * R * 0.7, 0.44, Math.sin(d) * R * 0.7], [Math.cos(a) * R, 0.46, Math.sin(a) * R], [1, 1, 1]); tri([0, 0.4, 0], [Math.cos(a) * R, 0.46, Math.sin(a) * R], [Math.cos(b) * R * 0.7, 0.44, Math.sin(b) * R * 0.7], [0.92, 0.92, 0.92]); }
  for (let i = 0; i < 4; i++) tri([0, 0.45, 0], [Math.cos(i * 1.57) * 0.045, 0.43, Math.sin(i * 1.57) * 0.045], [Math.cos(i * 1.57 + 1.57) * 0.045, 0.43, Math.sin(i * 1.57 + 1.57) * 0.045], [1.3, 1.05, 0.3]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g;
}
function mushrooms(root) {
  const HUE = ['#b56cf0', '#45cfd6', '#ec7fc0'];
  W.MUSHROOMS.forEach((m, i) => {
    const c = HUE[i % 3], parts = [paintSmooth(limb([[0, -m.h - 0.6, 0], [0.25, -m.h * 0.5, 0.1], [0, 0.1, 0]], m.r * 0.26, m.r * 0.15, 8, 9, 0.05), '#e9dcd6')];
    parts.push(paintSmooth(new THREE.SphereGeometry(m.r, 26, 10, 0, 6.2832, 0, Math.PI / 2).scale(1, 0.55, 1), (x, y, z, k) => k.set(c).lerp(col('#ffffff'), smooth(m.r * 0.2, m.r * 0.6, y) * 0.35)));
    parts.push(paintSmooth(new THREE.CylinderGeometry(m.r, m.r * 0.2, m.r * 0.22, 26, 1, true).translate(0, -m.r * 0.11, 0), '#f7d9ee'));
    for (let k = 0; k < 13; k++) { const a = k * 2.4, e = 0.25 + (k % 5) * 0.25, q = Math.sin(e); parts.push(paintSmooth(new THREE.SphereGeometry(m.r * (0.06 + (k % 3) * 0.022), 8, 6).scale(1, 0.5, 1).translate(Math.cos(a) * q * m.r, Math.cos(e) * m.r * 0.55, Math.sin(a) * q * m.r), '#fff7e8')); }
    const mesh = new THREE.Mesh(merge(parts), mat({ glow: col(c).multiplyScalar(0.12) })); mesh.position.set(m.x, m.y, m.z); mesh.castShadow = true; root.add(mesh); m.mesh = mesh;
  });
}
function houses(root) {
  for (const h of W.HOUSES) {
    const R = h.r, y = W.terrainRaw(h.x, h.z) - 0.25, P = [], win = (a, yy, s) => { const x = Math.sin(a) * R * 0.93, z = Math.cos(a) * R * 0.93; P.push(xf(paint(new THREE.CylinderGeometry(s * 1.25, s * 1.25, 0.14, 18), '#6b4634'), x, yy, z, Math.PI / 2, 0, -a)); win.g.push(xf(paint(new THREE.CylinderGeometry(s, s, 0.2, 18), '#ffd98a'), x, yy, z, Math.PI / 2, 0, -a)); }; win.g = [];
    P.push(paintSmooth(new THREE.CylinderGeometry(R * 0.86, R, R * 1.25, 22).translate(0, R * 0.62, 0), (x, yy, z, c) => c.set('#fbe6c8').lerp(col('#e2a98a'), smooth(R, 0, yy) * 0.6)));
    P.push(paintSmooth(new THREE.SphereGeometry(R * 1.36, 28, 12, 0, 6.2832, 0, Math.PI / 2).scale(1, 0.86, 1).translate(0, R * 1.12, 0), (x, yy, z, c) => c.set('#4467c4').lerp(col('#7fa4ee'), smooth(R * 1.1, R * 2.3, yy))));
    P.push(paintSmooth(new THREE.CylinderGeometry(R * 1.36, R * 0.8, R * 0.2, 28, 1, true).translate(0, R * 1.02, 0), '#f3dcc6'));
    for (let k = 0; k < 9; k++) { const a = k * 2.4, e = 0.35 + (k % 4) * 0.3; P.push(paintSmooth(new THREE.SphereGeometry(R * (0.16 + (k % 3) * 0.05), 10, 6).scale(1, 0.35, 1).rotateX(0).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(e, 0, 0))).translate(0, Math.cos(e) * R * 1.17 + R * 1.12, Math.sin(e) * R * 1.35).rotateY(a), '#dfe9ff')); }
    P.push(xf(paint(new THREE.CylinderGeometry(R * 0.34, R * 0.34, 0.18, 20), '#6b4634'), 0, R * 0.62, R * 0.95, Math.PI / 2), xf(paint(new THREE.BoxGeometry(R * 0.68, R * 0.62, 0.18), '#6b4634'), 0, R * 0.31, R * 0.95), xf(paint(new THREE.CylinderGeometry(R * 0.26, R * 0.26, 0.22, 20), '#a5653f'), 0, R * 0.6, R * 0.96, Math.PI / 2), xf(paint(new THREE.BoxGeometry(R * 0.52, R * 0.6, 0.22), '#a5653f'), 0, R * 0.3, R * 0.96), paintSmooth(new THREE.SphereGeometry(0.07, 8, 6).translate(R * 0.16, R * 0.45, R * 1.03), '#ffd36a'));
    P.push(paint(new THREE.CylinderGeometry(R * 0.13, R * 0.16, R * 0.6, 10).translate(R * 0.6, R * 2.05, -R * 0.3), '#c98f76'));
    win(0.95, R * 0.72, R * 0.17); win(-0.95, R * 0.72, R * 0.17); win(2.6, R * 0.72, R * 0.17);
    const g = new THREE.Group(), body = new THREE.Mesh(merge(P), mat()), w = new THREE.Mesh(merge(win.g), mat({ glow: '#8a5a1c' })); body.castShadow = true; g.add(body, w); g.position.set(h.x, y, h.z); g.rotation.y = Math.atan2(-h.x * 0.9, 34 - h.z) + 0.2; root.add(g);
  }
}
function stones(root) {
  return [...W.STONES, { ...W.TREE, id: 'tree', heart: true }].map((s, i) => {
    const g = new THREE.Group(); g.position.set(s.x, s.y, s.z); root.add(g); const C1 = ['#6fe3ff', '#9dffb0', '#ffd66b', '#ffe6a0'][i], light = halo(C1, 6, 0);
    const o = { g, light, color: C1, on: 0, pulse: 0, orbit: [], glyphs: null };
    if (!s.heart) {
      const geo = new THREE.CylinderGeometry(0.5, 0.95, 3.3, 9, 8); const p = geo.attributes.position;
      for (let k = 0; k < p.count; k++) { const y = p.getY(k), q = 1 + (noise(p.getX(k) * 2 + i * 9 + 20, y * 1.4 + p.getZ(k) + 20) - 0.5) * 0.3; p.setXYZ(k, p.getX(k) * q + y * y * 0.02, y > 1.5 ? y - 0.25 + p.getX(k) * 0.4 : y, p.getZ(k) * q * 0.8); }
      const body = new THREE.Mesh(paint(geo, (x, y, z, c) => c.set('#8f8aa8').lerp(col('#5f8a58'), smooth(-0.2, -1.5, y) * 0.7).multiplyScalar(0.85 + noise(x * 4 + 9, y * 4 + 9) * 0.3)), mat({ vc: true })); body.position.y = 1.35; body.castShadow = true; g.add(body);
      o.glyphs = new THREE.Mesh(new THREE.PlaneGeometry(1, 2), new THREE.MeshBasicMaterial({ map: glyphTex(i), color: C1, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false })); 
      const face = Math.atan2([0, -26, 14][i] - 0, [30, 24, 40][i]); o.glyphs.position.set(Math.sin(face) * 0.86, 1.5, Math.cos(face) * 0.8); o.glyphs.rotation.set(-0.12, face, 0, 'YXZ'); g.add(o.glyphs);
      for (let k = 0; k < 3; k++) { const m = new THREE.Mesh(paint(new THREE.OctahedronGeometry(0.2 + k * 0.04, 0), '#cfc8ee'), mat({ alive: true, glow: col(C1).multiplyScalar(0.25) })); g.add(m); o.orbit.push(m); }
      light.position.y = 1.7;
    } else { light.position.set(0, 5, 0); }
    g.add(light); return o;
  });
}
const glyphTex = (i) => canvasTex(256, (g, s) => { g.strokeStyle = '#fff'; g.lineWidth = 9; g.lineCap = 'round'; g.shadowColor = '#fff'; g.shadowBlur = 14; g.translate(s / 2, s / 2); g.scale(1.6, 0.8); g.beginPath(); g.arc(0, 0, 44, 0, 7); g.stroke(); g.beginPath();
  if (i === 0) for (const y of [-14, 6, 26]) { g.moveTo(-26, y); g.quadraticCurveTo(-13, y - 16, 0, y); g.quadraticCurveTo(13, y + 16, 26, y); }
  if (i === 1) { for (let a = 0; a < 13; a += 0.2) g.lineTo(Math.cos(a) * a * 2.3, Math.sin(a) * a * 2.3); }
  if (i === 2) for (let k = 0; k < 4; k++) { const a = k * 0.785; g.moveTo(Math.cos(a) * 30, Math.sin(a) * 30); g.lineTo(-Math.cos(a) * 30, -Math.sin(a) * 30); }
  g.stroke(); for (const y of [-86, 86]) { g.beginPath(); g.arc(0, y, 9, 0, 7); g.stroke(); } });

function water(root) {
  const P = W.POND, m = new THREE.Mesh(new THREE.CircleGeometry(P.r + 4, 56).rotateX(-Math.PI / 2), shader({ vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: `${LIFE}varying vec3 w;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} vec2 h2(vec2 p){return vec2(h(p),h(p+7.7));}
    float cell(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 g=vec2(x,y),o=.5+.4*sin(uTime*.7+6.28*h2(i+g));float d=length(g+o-f);if(d<a){b=a;a=d;}else b=min(b,d);}return b-a;}
    void main(){vec3 v=normalize(cameraPosition-w);float d=distance(w.xz,vec2(${P.x.toFixed(1)},${P.z.toFixed(1)}));float e=smoothstep(${(P.r - 5).toFixed(1)},${(P.r + 1.5).toFixed(1)},d);
    float c=smoothstep(.13,.0,cell(w.xz*.55+vec2(uTime*.06,0.)));float f=pow(1.-max(v.y,0.),2.);
    vec3 k=mix(vec3(.02,.27,.42),vec3(.13,.66,.66),e);k=mix(k,mix(vec3(.38,.36,.66),vec3(.55,.83,.98),uDawn),f*.7);k+=c*(.12+.2*e);k+=step(.985,h(floor(w.xz*5.)+floor(uTime*2.)))*.35;
    float L=lifeAt(w);k=mix(vec3(dot(k,vec3(.33)))*vec3(.6,.7,1.1),k,L);gl_FragColor=vec4(k,mix(.86,.62,e));#include <colorspace_fragment>
    }`.replace(';#include', ';\n#include') }));
  m.position.set(P.x, -4, P.z); root.add(m);
  const lil = []; const r = rng(8); while (lil.length < 22) { const a = r() * 6.283, d = 4 + r() * 6.4; lil.push([Math.cos(a) * d, Math.sin(a) * d, 0.45 + r() * 0.5, r()]); }
  const pad = merge([paint(new THREE.CircleGeometry(1, 18, 0.25, 5.8).rotateX(-Math.PI / 2), '#79c65a')]), flo = merge([0, 1].flatMap((k) => Array.from({ length: 7 }, (_, i) => xf(paint(new THREE.ConeGeometry(0.13, 0.5, 4).translate(0, 0.25, 0), k ? '#ffd9ea' : '#ff9cc4'), 0, 0.05, 0, 0.5 + 0.45 * (1 - k), 0, 0).rotateY(i * 0.9 + k * 0.4))));
  const lm = instanced(pad, mat({ grow: 0 }), lil, (o, d) => { d.position.set(P.x + o[0], 0.03, P.z + o[1]); d.scale.setScalar(o[2]); d.rotation.y = o[3] * 6; });
  const lf = instanced(flo, mat({ grow: 0 }), lil.filter((o) => o[3] > 0.55), (o, d) => { d.position.set(P.x + o[0], 0.05, P.z + o[1]); d.scale.setScalar(o[2]); });
  const g = new THREE.Group(); g.add(lm, lf); root.add(g); return { m, pads: g };
}
function falls(root) {
  const g = []; for (const o of W.ISLETS.filter((k) => k.fall)) for (const [a, w] of [[Math.atan2(-o.z, -o.x) + 0.55, 2.2], [Math.atan2(-o.z, -o.x) - 0.5, 1.1]]) {
    const p = new THREE.PlaneGeometry(w, 34, 6, 20).translate(0, -17, 0), q = p.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i); q.setZ(i, 1.3 * (1 - Math.exp(y * 0.5))); }
    g.push(xf(p, o.x + Math.cos(a) * o.r * 0.97, o.y + 0.1, o.z + Math.sin(a) * o.r * 0.97, 0, Math.PI / 2 - a, 0));
  }
  g.forEach((k) => k.computeVertexNormals());
  root.add(new THREE.Mesh(merge(g), shader({ side: THREE.DoubleSide, vertexShader: 'varying vec2 u;varying vec3 w;void main(){u=uv;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: `${LIFE}varying vec2 u;varying vec3 w;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){float s=n(vec2(u.x*13.,u.y*7.+uTime*1.5))*.6+n(vec2(u.x*27.,u.y*16.+uTime*2.6))*.4;float a=smoothstep(0.,.18,u.x)*smoothstep(1.,.82,u.x)*smoothstep(0.,.55,u.y)*(.35+.65*s)*mix(.25,1.,uDawn);gl_FragColor=vec4(mix(vec3(.45,.75,.95),vec3(1.),smoothstep(.35,.75,s)),a*.9);}` })));
}
function updrafts(root) {
  return W.UPDRAFTS.map((u) => {
    const h = u.top - u.y0, on = { value: 0 }, m = new THREE.Mesh(new THREE.CylinderGeometry(u.r * 1.1, u.r * 0.85, h, 28, 1, true).translate(0, h / 2, 0), shader({ side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uOn: on, uH: { value: h } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float uTime,uOn,uH;varying vec2 u;float h(float n){return fract(sin(n*91.7)*4375.5);}
      void main(){float a=0.;for(int k=0;k<2;k++){float q=14.+float(k)*9.,x=u.x*q+u.y*(1.5+float(k)),c=floor(x),f=abs(fract(x)-.5)*2.,s=fract(u.y*uH*.045-uTime*(.22+.2*h(c+float(k)*7.))+h(c));a+=smoothstep(.55,0.,f)*smoothstep(0.,.5,s)*smoothstep(1.,.72,s)*step(.35,h(c+3.));}
      a*=smoothstep(0.,.1,u.y)*smoothstep(1.,.6,u.y);gl_FragColor=vec4(vec3(1.,.93,.72)*a*.5*uOn,1.);}` }));
    m.position.set(u.x, u.y0, u.z); root.add(m); return { u, on };
  });
}
function sky(root) {
  const s = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 20), shader({ side: THREE.BackSide, depthTest: false, transparent: false, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: `uniform float uTime,uDawn;varying vec3 d;
    float h(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5);}float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
    float fb(vec3 p){return n(p)*.5+n(p*2.1)*.27+n(p*4.3)*.15+n(p*8.7)*.08;}
    void main(){vec3 v=normalize(d);float y=v.y;
      vec3 night=mix(mix(vec3(.36,.24,.42),vec3(.13,.12,.34),smoothstep(-.02,.32,y)),vec3(.03,.035,.14),smoothstep(.25,.85,y));
      vec3 day=mix(mix(vec3(1.,.78,.58),vec3(.36,.7,.93),smoothstep(-.02,.3,y)),vec3(.07,.32,.76),smoothstep(.2,.9,y));
      vec3 c=mix(night,day,uDawn);
      vec3 sd=normalize(vec3(.62,.3,-.72));float s=max(dot(v,sd),0.);c+=mix(vec3(.25,.12,.2),vec3(1.,.66,.3),uDawn)*(pow(s,7.)*.2+pow(s,70.)*.4)+vec3(1.,.9,.7)*smoothstep(.9975,.9985,s)*uDawn;
      vec3 q=floor(v*170.);float st=step(.9965,h(q))*smoothstep(.75,.1,length(fract(v*170.)-.5))*smoothstep(.02,.3,y);c+=st*(.6+.4*sin(uTime*2.+h(q+1.)*40.))*(1.-uDawn)*1.4;
      vec3 md=normalize(vec3(-.5,.42,-.76));float m=dot(v,md),R=.968;if(m>R){vec3 l=(v-md*m)/sqrt(1.-R*R);float cr=fb(l*3.2+4.);float ed=smoothstep(R,R+.0016,m);vec3 mc=mix(vec3(.62,.82,.8),vec3(.95,1.,.94),smoothstep(.3,.7,cr))*(.72+.4*dot(normalize(l+vec3(0,0,.4)),normalize(sd)));c=mix(c,mc,ed*mix(.92,.4,uDawn));}c+=vec3(.3,.5,.55)*pow(max(m,0.),18.)*.28*(1.-.7*uDawn);
      float cl=smoothstep(.47,.78,fb(vec3(v.x/(abs(y)+.22)*1.3+uTime*.006,v.z/(abs(y)+.22)*1.3,uTime*.008)))*smoothstep(.0,.2,y);c=mix(c,mix(vec3(.34,.28,.52),vec3(1.,.96,.93),uDawn),cl*mix(.55,.8,uDawn));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }` })); s.frustumCulled = false; s.renderOrder = -10; root.add(s);
  // море хмар під островом
  const r = rng(12), puffs = []; for (let i = 0; i < 260; i++) { const a = r() * 6.283, d = 74 + Math.pow(r(), 1.3) * 230; puffs.push([Math.cos(a) * d, -38 + r() * 9 + (d < 110 ? -5 : 0), Math.sin(a) * d, 9 + r() * 15 + d * 0.035, r()]); }
  for (let i = 0; i < 70; i++) { const a = r() * 6.283, d = r() * 95; puffs.push([Math.cos(a) * d, -46, Math.sin(a) * d, 18, r()]); }
  for (let i = 0; i < 20; i++) { const a = r() * 6.283, d = 190 + r() * 90, y = 28 + r() * 60; for (let k = 0; k < 5; k++) puffs.push([Math.cos(a + k * 0.045) * d, y + (k % 2) * 3, Math.sin(a + k * 0.045) * d, 7 + (2 - Math.abs(k - 2)) * 4, r()]); }
  const cm = instanced(new THREE.IcosahedronGeometry(1, 3), shader({ transparent: false, depthWrite: true, vertexShader: `uniform float uTime;varying vec3 n,w;varying float dist;void main(){vec4 o=instanceMatrix*vec4(0.,0.,0.,1.);float s=length(instanceMatrix[0].xyz);vec3 p=normalize(position);p*=1.+.13*sin(p.x*5.+o.x)+.1*sin(p.y*6.+p.z*7.+o.z+uTime*.1);n=normalize(p);w=o.xyz+p*vec3(s*1.45,s*.62,s*1.15);w.x+=sin(uTime*.05+o.z*.1)*3.;vec4 m=viewMatrix*vec4(w,1.);dist=-m.z;gl_Position=projectionMatrix*m;}`, fragmentShader: `uniform float uDawn;varying vec3 n,w;varying float dist;void main(){float l=smoothstep(-.4,1.,n.y+n.x*.3-n.z*.2);vec3 c=mix(mix(vec3(.12,.1,.27),vec3(.42,.33,.58),l),mix(vec3(.62,.68,.9),vec3(1.,.97,.93),l),uDawn);vec3 f=mix(vec3(.36,.24,.42),vec3(1.,.8,.64),uDawn);float b=smoothstep(-30.,-42.,w.y);c=mix(c,f,max(smoothstep(90.,330.,dist)*.85,b*.6));gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    }` }), puffs, (p, d) => { d.position.set(p[0], p[1], p[2]); d.scale.setScalar(p[3]); }); root.add(cm);
  const fl = new THREE.Mesh(new THREE.CircleGeometry(415, 40).rotateX(-Math.PI / 2).translate(0, -43, 0), shader({ transparent: false, depthWrite: true, vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float uDawn;void main(){gl_FragColor=vec4(mix(vec3(.36,.24,.42),vec3(1.,.8,.64),uDawn),1.);\n#include <colorspace_fragment>\n}` })); root.add(fl);
}
function motes(root) {
  const r = rng(3), n = 420, p = new Float32Array(n * 3), k = new Float32Array(n * 2); for (let i = 0; i < n; i++) { p.set([r() * 50, r() * 16, r() * 50], i * 3); k.set([r(), i % 3 === 0 ? 1 : 0], i * 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 2));
  const m = new THREE.Points(g, shader({ vertexShader: `${LIFE}uniform vec3 uPlayer;attribute vec2 k;varying float a,pet,rot;varying vec3 c;void main(){pet=k.y;vec3 q=position;q.y-=pet*uTime*(.7+k.x*.5);q.x+=sin(uTime*.4+k.x*40.)*1.5+pet*uTime*.8;q.z+=cos(uTime*.33+k.x*30.)*1.5;vec3 b=uPlayer-vec3(25.,3.,25.);vec3 w=b+mod(q-b,vec3(50.,16.,50.));float L=lifeAt(w);vec4 m=viewMatrix*vec4(w,1.);gl_Position=projectionMatrix*m;rot=uTime*(1.+k.x)+k.x*20.;
    a=(pet>.5?L*.9:(.35+.65*L)*(.5+.5*sin(uTime*(1.+k.x*2.)+k.x*50.)))*smoothstep(25.,18.,distance(w.xz,uPlayer.xz));c=pet>.5?vec3(1.,.62,.78):mix(vec3(.6,.75,1.),vec3(1.,.85,.45),L);gl_PointSize=min(26.,(pet>.5?70.:85.)*(.7+k.x*.7)/-m.z);}`, fragmentShader: `varying float a,pet,rot;varying vec3 c;void main(){vec2 u=gl_PointCoord*2.-1.;float v;if(pet>.5){u=mat2(cos(rot),sin(rot),-sin(rot),cos(rot))*u;v=smoothstep(1.,.85,length(vec2(u.x,u.y*(1.7+.9*sin(rot*1.3)))));}else{float d=length(u);v=smoothstep(1.,0.,d)*.4+smoothstep(.35,.1,d);}if(v*a<.02)discard;gl_FragColor=vec4(c,v*a);
    #include <colorspace_fragment>
    }` })); m.frustumCulled = false; root.add(m);
}
/** Стовп світла-дороговказ: видно здалеку, вгорі розчиняється. */
export function createBeam(r, h, color, power) {
  const on = { value: 0 }, m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24, 1, true).translate(0, h / 2, 0), shader({ side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uOn: on, uC: { value: new THREE.Color(color) }, uPow: { value: power } }, vertexShader: 'varying vec2 u;varying vec3 n,e;void main(){u=uv;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-p.xyz;gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform float uTime,uOn,uPow;uniform vec3 uC;varying vec2 u;varying vec3 n,e;void main(){float f=abs(dot(normalize(n.xz),normalize(e.xz)));float a=f*f*(1.-u.y)*smoothstep(0.,.02,u.y)*(.85+.15*sin(uTime*1.7-u.y*18.));gl_FragColor=vec4(uC*a*uPow*uOn,1.);}' }));
  m.visible = false; return { m, on };
}
export function buildScenery(scene) {
  const root = new THREE.Group(); scene.add(root);
  sky(root); root.add(ground());
  root.add(new THREE.Mesh(underside(W.edge, (x, z) => { const k = Math.hypot(x, z), e = W.edge(Math.atan2(z, x)) * 0.9999 / (k || 1); return W.terrainRaw(x * e, z * e); }, 46, 200, 16, 1), mat()));
  islets(root); const shade = trees(root), tree = worldTree(root, shade); plants(root); mushrooms(root); houses(root);
  const sm = instanced(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), shade, (s, d) => { d.position.set(s[0], s[1], s[2]); d.scale.setScalar(s[3]); }); sm.castShadow = true; root.add(sm);
  falls(root); const st = stones(root), wt = water(root), up = updrafts(root); motes(root);
  return { root, tree, stones: st, water: wt, updrafts: up };
}
