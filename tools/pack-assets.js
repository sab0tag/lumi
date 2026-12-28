// npm run pack: assets-src/*.glb → web/assets/*.glb (gltfpack + meshopt), потім звірка кожної сітки з оригіналом.
// Крок окремий: оригінали не змінюються, а якщо моделі відхилилися понад межу, команда завершується з помилкою. `--check` лише звіряє.
import { readFileSync, readdirSync, writeFileSync, mkdtempSync, rmSync, mkdirSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { brotliCompressSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Vector3, Matrix3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), SRC = join(ROOT, 'assets-src'), OUT = join(ROOT, 'web/assets');
const only = process.argv.slice(2).filter((a) => !a.startsWith('--')), NAMES = readdirSync(SRC).filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4)).filter((f) => !only.length || only.includes(f)); // без назв — усі моделі
const LOD = ['homes', 'beasts', 'proto-cliff', 'proto-island', 'proto-house', 'proto-oak', 'proto-trees', 'proto-rocks']; // спрощені моделі для далини, телефона й низької якості
const LIMIT = { pos: 0.1, normal: 3, color: 0.006 }; // % від розміру моделі, градуси, частка яскравості

/** gltfpack викидає невідомі атрибути, тому _C (колір і затінення) на час пакування стає COLOR_0. */
function renameColor(src) {
  const n = src.readUInt32LE(12), js = JSON.parse(src.subarray(20, 20 + n));
  for (const m of js.meshes) for (const p of m.primitives) if (p.attributes._C !== undefined) { p.attributes.COLOR_0 = p.attributes._C; delete p.attributes._C; }
  let j = Buffer.from(JSON.stringify(js)); j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 32)]);
  const rest = src.subarray(20 + n), head = Buffer.from(src.subarray(0, 20)); head.writeUInt32LE(20 + j.length + rest.length, 8); head.writeUInt32LE(j.length, 12);
  return Buffer.concat([head, j, rest]);
}
async function pack(tmp, f) {
  const i = join(tmp, f + '.glb'); writeFileSync(i, renameColor(readFileSync(join(SRC, f + '.glb'))));
  const run = (...a) => promisify(execFile)(process.execPath, [join(ROOT, 'node_modules/gltfpack/cli.js'), '-i', i, ...a]);
  if (LOD.includes(f)) await run('-o', join(OUT, f + '-lo.glb'), '-kn', '-km', '-si', '0.22', '-se', '0.03', '-vp', '14', '-cc');
  await run('-o', join(OUT, f + '.glb'), '-kn', '-km', ...(['bunny', 'proto-hero'].includes(f) ? ['-vpf'] : ['-vp', '14']), '-cc');
}
async function meshes(file) {
  const b = readFileSync(file), g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), ''), out = {};
  g.scene.updateMatrixWorld(true);
  g.scene.traverse((o) => {
    if (!o.isMesh) return; const a = o.geometry.attributes, c = a.color ?? a._c, n = a.position.count, v = new Vector3(), nm = new Matrix3().getNormalMatrix(o.matrixWorld), P = [], N = [], C = [];
    const m = o.isSkinnedMesh ? o.bindMatrix : o.matrixWorld;
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(m); P.push(v.x, v.y, v.z); v.fromBufferAttribute(a.normal, i); if (!o.isSkinnedMesh) v.applyMatrix3(nm); v.normalize(); N.push(v.x, v.y, v.z); for (let k = 0; k < 3; k++) C.push(c.getComponent(i, k)); }
    const name = o.parent.name && f0(o) ? o.parent.name : o.name; out[name] = { P, N, C, used: new Set(o.geometry.index.array), tris: o.geometry.index.count / 3 };
  });
  return out;
}
const f0 = (o) => !o.name || /^mesh_|^Object/.test(o.name) || o.name === o.parent.name;
/** Для кожної вершини оригіналу, що входить у трикутник (решту gltfpack слушно викидає), — найближча вершина стисненої моделі (сітка комірок замість перебору; якщо поруч нікого, зсув нескінченний). */
function compare(a, b) {
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; a.P.forEach((v, i) => { if (!a.used.has((i / 3) | 0)) return; lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
  const size = Math.hypot(...hi.map((h, k) => h - lo[k])), cell = size / 500, key = (x, y, z) => ((x + 512) * 1024 + y + 512) * 1024 + z + 512, grid = new Map(), q = (v) => Math.floor(v / cell);
  for (let i = 0; i < b.P.length; i += 3) { const k = key(q(b.P[i]), q(b.P[i + 1]), q(b.P[i + 2])); (grid.get(k) ?? grid.set(k, []).get(k)).push(i); }
  let pos = 0; const ang = [], col = [];
  for (const u of a.used) {
    const i = u * 3;
    let best = Infinity, near = []; const [x, y, z] = [q(a.P[i]), q(a.P[i + 1]), q(a.P[i + 2])];
    for (let dx = -1; dx < 2; dx++) for (let dy = -1; dy < 2; dy++) for (let dz = -1; dz < 2; dz++) for (const j of grid.get(key(x + dx, y + dy, z + dz)) ?? []) { const d = Math.hypot(a.P[i] - b.P[j], a.P[i + 1] - b.P[j + 1], a.P[i + 2] - b.P[j + 2]); if (d < best) best = d; if (d < size * 0.0006) near.push(j); }
    pos = Math.max(pos, best); if (!near.length) continue; // шви мають кілька вершин в одній точці: беремо найподібнішу
    let an = Infinity, co = Infinity; for (const j of near) { const g = Math.acos(Math.min(1, a.N[i] * b.N[j] + a.N[i + 1] * b.N[j + 1] + a.N[i + 2] * b.N[j + 2])) * 57.3, c = Math.max(...[0, 1, 2].map((k) => Math.abs(a.C[i + k] - b.C[j + k]))); if (g + c * 100 < an + co * 100) { an = g; co = c; } }
    ang.push(an); col.push(co);
  }
  const p99 = (l) => l.sort((x, y) => x - y)[Math.floor(l.length * 0.99)]; return { pos: (pos / size) * 100, normal: p99(ang), color: p99(col) };
}

await MeshoptDecoder.ready; mkdirSync(OUT, { recursive: true }); const tmp = mkdtempSync(join(tmpdir(), 'lumi-'));
try { if (!process.argv.includes('--check')) await Promise.all(NAMES.map((f) => pack(tmp, f))); } finally { rmSync(tmp, { recursive: true }); }
let bad = 0; const rows = [], kb = (n) => Math.round(n / 1024), sum = [0, 0, 0, 0];
for (const f of NAMES) {
  const s = join(SRC, f + '.glb'), o = join(OUT, f + '.glb'), [A, B] = await Promise.all([meshes(s), meshes(o)]), w = { pos: 0, normal: 0, color: 0 }; let ta = 0, tb = 0;
  for (const k in A) { if (!B[k]) { console.error(`${f}: немає сітки ${k}`); bad++; continue; } ta += A[k].tris; tb += B[k].tris; const r = compare(A[k], B[k]); for (const x in w) { w[x] = Math.max(w[x], r[x]); if (!(r[x] <= LIMIT[x])) { console.error(`${f}/${k}: ${x} = ${r[x]}, межа ${LIMIT[x]}`); bad++; } } }
  if (tb > ta || tb < ta * 0.999) { // вироджені трикутники (площа нуль) зникають
    console.error(`${f}: трикутників ${ta} → ${tb}`); bad++; }
  if (LOD.includes(f)) { // кожна вершина спрощеної моделі має збігатися з вершиною оригіналу
    const L = await meshes(join(OUT, f + '-lo.glb')); let tl = 0;
    for (const k in A) { if (!L[k]) { console.error(`${f}-lo: немає сітки ${k}`); bad++; continue; } tl += L[k].tris; const r = compare(L[k], A[k]); for (const x in w) if (!(r[x] <= LIMIT[x])) { console.error(`${f}-lo/${k}: ${x} = ${r[x]}`); bad++; } }
    if (tl > ta * 0.45) { console.error(`${f}-lo: ${ta} → ${tl} трикутників, замало спрощено`); bad++; } console.log(`${f}-lo: ${ta} → ${tl} трикутників, ${kb(readFileSync(join(OUT, f + '-lo.glb')).length)} КБ`);
  }
  const x = readFileSync(s), y = readFileSync(o), z = [x.length, y.length, brotliCompressSync(x).length, brotliCompressSync(y).length]; z.forEach((v, i) => { sum[i] += v; });
  rows.push({ модель: f, сіток: Object.keys(A).length, трикутників: `${ta} → ${tb}`, 'КБ': `${kb(z[0])} → ${kb(z[1])}`, 'КБ з brotli': `${kb(z[2])} → ${kb(z[3])}`, 'зсув, % розміру': +w.pos.toFixed(3), 'нормаль p99, °': +w.normal.toFixed(2), 'колір p99': +w.color.toFixed(4) });
}
console.table(rows); console.log(`Разом: ${kb(sum[0])} → ${kb(sum[1])} КБ, з brotli ${kb(sum[2])} → ${kb(sum[3])} КБ`); console.log(bad ? `НЕ ГОДИТЬСЯ: відхилень ${bad}` : 'Моделі збігаються з оригіналами в заданих межах'); process.exit(bad ? 1 : 0);
