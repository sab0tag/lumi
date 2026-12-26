// Маленький «скульптор»: SDF-примітиви з плавним злиттям → гладка сітка (surface nets) → GLB.
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function n3(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w); const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(hash(i, j, k), hash(i + 1, j, k), u), l(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v), l(l(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), l(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w) * 2 - 1; }
export const fbm3 = (x, y, z) => n3(x, y, z) * 0.6 + n3(x * 2.1, y * 2.1, z * 2.1) * 0.28 + n3(x * 4.3, y * 4.3, z * 4.3) * 0.12;
export const ell = (cx, cy, cz, rx, ry, rz) => (x, y, z) => { x -= cx; y -= cy; z -= cz; const a = Math.hypot(x / rx, y / ry, z / rz), b = Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz)); return b < 1e-6 ? -Math.min(rx, ry, rz) : a * (a - 1) / b; };
export const ball = (cx, cy, cz, r) => (x, y, z) => Math.hypot(x - cx, y - cy, z - cz) - r;
/** Капсула змінного радіуса a→b. */
export const cap = (a, b, ra, rb) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = dx * dx + dy * dy + dz * dz; return (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2], t = Math.min(1, Math.max(0, (px * dx + py * dy + pz * dz) / L)); return Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - (ra + (rb - ra) * t); }; };
export const rbox = (cx, cy, cz, hx, hy, hz, r) => (x, y, z) => { const a = Math.abs(x - cx) - hx + r, b = Math.abs(y - cy) - hy + r, c = Math.abs(z - cz) - hz + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - r; };
/** Гладка крива через точки [x,y,z,r] → ланцюг капсул. */
let gid = 0;
export function tube(pts, n = 5) { const g = ++gid, out = [], P = (i) => pts[Math.min(pts.length - 1, Math.max(0, i))], at = (t) => { const i = Math.min(pts.length - 2, Math.floor(t)), f = t - i, [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)]; return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f)); }; const N = (pts.length - 1) * n; let p = at(0); for (let i = 1; i <= N; i++) { const q = at(i / N * (pts.length - 1)); out.push({ g, a: p, b: q, d: cap(p, q, Math.max(0.02, p[3]), Math.max(0.02, q[3])) }); p = q; } return out; }

/** Ланки однієї трубки — простий min (без «бісеру»), між трубками — плавне злиття. */
export function blend(segs, x, y, z, k, base) { let d = base, cur = 1e3, g = -1; for (const s of segs) { if (s.g !== g) { if (g >= 0) d = smin(d, cur, k); g = s.g; cur = 1e3; } const v = s.d(x, y, z); if (v < cur) cur = v; } return g >= 0 ? smin(d, cur, k) : d; }
/** Сітка нульової поверхні. Порожні блоки пропускаються за грубою оцінкою відстані. */
export function mesh(f, lo, hi, h, { proj = 2, slack = 1.35 } = {}) {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h) + 1), [nx, ny, nz] = n, V = new Float32Array(nx * ny * nz).fill(1e3), id = (i, j, k) => i + nx * (j + ny * k), B = 6;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = f(lo[0] + (i + B / 2) * h, lo[1] + (j + B / 2) * h, lo[2] + (k + B / 2) * h); const skip = Math.abs(c) > (B + 1) * h * 0.87 * slack;
    for (let c2 = k; c2 < Math.min(nz, k + B); c2++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) V[id(a, b, c2)] = skip ? c : f(lo[0] + a * h, lo[1] + b * h, lo[2] + c2 * h);
  }
  const vid = new Int32Array(nx * ny * nz).fill(-1), P = [], I = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0, x = 0, y = 0, z = 0, c = 0; const v = []; for (let q = 0; q < 8; q++) { const d = V[id(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]; v.push(d); if (d < 0) m |= 1 << q; } if (m === 0 || m === 255) continue;
    for (let q = 0; q < 8; q++) for (const b of [1, 2, 4]) if (!(q & b)) { const w = q | b; if ((v[q] < 0) !== (v[w] < 0)) { const t = v[q] / (v[q] - v[w]); x += (q & 1) + (b === 1 ? t : 0); y += ((q >> 1) & 1) + (b === 2 ? t : 0); z += (q >> 2) + (b === 4 ? t : 0); c++; } }
    vid[id(i, j, k)] = P.length / 3; P.push(lo[0] + (i + x / c) * h, lo[1] + (j + y / c) * h, lo[2] + (k + z / c) * h);
  }
  const quad = (a, b, c, d, s) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; s ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = V[id(i, j, k)] < 0, g = (a, b, c) => vid[id(a, b, c)];
    if (s !== V[id(i + 1, j, k)] < 0) quad(g(i, j - 1, k - 1), g(i, j, k - 1), g(i, j, k), g(i, j - 1, k), s);
    if (s !== V[id(i, j + 1, k)] < 0) quad(g(i - 1, j, k - 1), g(i - 1, j, k), g(i, j, k), g(i, j, k - 1), s);
    if (s !== V[id(i, j, k + 1)] < 0) quad(g(i - 1, j - 1, k), g(i, j - 1, k), g(i, j, k), g(i - 1, j, k), s);
  }
  const N = new Float32Array(P.length), AO = new Float32Array(P.length / 3), e = h * 0.35;
  for (let i = 0; i < P.length; i += 3) {
    let gx, gy, gz; for (let q = 0; q <= proj; q++) { const [x, y, z] = [P[i], P[i + 1], P[i + 2]]; gx = f(x + e, y, z) - f(x - e, y, z); gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e); const L = Math.hypot(gx, gy, gz) || 1, d = f(x, y, z); gx /= L; gy /= L; gz /= L; if (q < proj) { const s = Math.max(-h * 0.5, Math.min(h * 0.5, d / Math.max(0.4, L / (2 * e)))); P[i] -= gx * s; P[i + 1] -= gy * s; P[i + 2] -= gz * s; } }
    N.set([gx, gy, gz], i); let o = 0; for (let q = 1; q <= 5; q++) { const t = h * 1.6 * q; o += Math.max(0, t - f(P[i] + gx * t, P[i + 1] + gy * t, P[i + 2] + gz * t)) / t / q; } AO[i / 3] = Math.max(0, 1 - o * 0.62);
  }
  return { P: new Float32Array(P), N, I: new Uint32Array(I), AO };
}

/** Пакування в GLB: позиції int16, нормалі int8 (KHR_mesh_quantization), кольори uint8, індекси uint16/32. */
export function glb(items, skin) {
  const bufs = [], views = [], acc = [], meshes = [], nodes = []; let off = 0;
  const add = (arr, o) => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), pad = (4 - (b.length % 4)) % 4; views.push({ buffer: 0, byteOffset: off, byteLength: b.length, ...(o.stride ? { byteStride: o.stride } : {}), ...(o.target ? { target: o.target } : {}) }); bufs.push(b, Buffer.alloc(pad)); off += b.length + pad; const a = { bufferView: views.length - 1, componentType: o.ct, count: o.count, type: o.type }; if (o.norm) a.normalized = true; if (o.min) { a.min = o.min; a.max = o.max; } acc.push(a); return acc.length - 1; };
  const joints = []; if (skin) skin.bones.forEach((b, i) => { nodes.push({ name: b.name, translation: b.at.map((v, k) => v - (b.parent >= 0 ? skin.bones[b.parent].at[k] : 0)) }); joints.push(i); if (b.parent >= 0) (nodes[b.parent].children ??= []).push(i); });
  const roots = skin ? [0] : [];
  for (const m of items) {
    const n = m.P.length / 3, s = Math.max(...m.P.map(Math.abs)) * 1.0001, at = {};
    if (m.W) { const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; m.P.forEach((v, i) => { mn[i % 3] = Math.min(mn[i % 3], v); mx[i % 3] = Math.max(mx[i % 3], v); }); at.POSITION = add(m.P, { ct: 5126, count: n, type: 'VEC3', min: mn, max: mx, target: 34962 }); }
    else { const q = new Int16Array(n * 4), mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const v = Math.round(m.P[i * 3 + k] / s * 32767); q[i * 4 + k] = v; mn[k] = Math.min(mn[k], v); mx[k] = Math.max(mx[k], v); } at.POSITION = add(q, { ct: 5122, count: n, type: 'VEC3', norm: true, stride: 8, min: mn, max: mx, target: 34962 }); }
    const nn = new Int8Array(n * 4), cc = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { nn[i * 4 + k] = Math.round(m.N[i * 3 + k] * 127); cc[i * 4 + k] = Math.round(Math.min(1, Math.max(0, m.C[i * 3 + k])) * 255); } cc[i * 4 + 3] = Math.round(m.AO[i] * 255); }
    at.NORMAL = add(nn, { ct: 5120, count: n, type: 'VEC3', norm: true, stride: 4, target: 34962 }); at._C = add(cc, { ct: 5121, count: n, type: 'VEC4', norm: true, stride: 4, target: 34962 });
    if (m.W) { at.JOINTS_0 = add(m.J, { ct: 5121, count: n, type: 'VEC4', stride: 4, target: 34962 }); at.WEIGHTS_0 = add(m.W, { ct: 5121, count: n, type: 'VEC4', norm: true, stride: 4, target: 34962 }); }
    const idx = add(n < 65536 ? new Uint16Array(m.I) : m.I, { ct: n < 65536 ? 5123 : 5125, count: m.I.length, type: 'SCALAR', target: 34963 });
    meshes.push({ name: m.name, primitives: [{ attributes: at, indices: idx }] }); nodes.push({ name: m.name, mesh: meshes.length - 1, ...(m.W ? { skin: 0 } : { scale: [s, s, s] }) }); roots.push(nodes.length - 1);
  }
  const js = { asset: { version: '2.0', generator: 'lumi tools/build-assets.js' }, extensionsUsed: ['KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'], scene: 0, scenes: [{ nodes: roots }], nodes, meshes, accessors: acc, bufferViews: views, buffers: [{ byteLength: off }] };
  if (skin) { const ib = new Float32Array(skin.bones.length * 16); skin.bones.forEach((b, i) => ib.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -b.at[0], -b.at[1], -b.at[2], 1], i * 16)); js.skins = [{ joints, skeleton: 0, inverseBindMatrices: add(ib, { ct: 5126, count: skin.bones.length, type: 'MAT4' }) }]; js.buffers[0].byteLength = off; }
  let j = Buffer.from(JSON.stringify(js)); j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 32)]); const bin = Buffer.concat(bufs), head = Buffer.alloc(20), bh = Buffer.alloc(8); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + j.length + bin.length, 8); head.writeUInt32LE(j.length, 12); head.writeUInt32LE(0x4e4f534a, 16); bh.writeUInt32LE(bin.length, 0); bh.writeUInt32LE(0x004e4942, 4); return Buffer.concat([head, j, bh, bin]);
}
