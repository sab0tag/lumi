// node tools/build-heights.js → web/js/slice-heights.js. Верхня поверхня скелі, острова й каміння, знята з готових моделей:
// герой стоїть на тому, що видно, а перевірки працюють у Node без Three.js.
import { readFileSync, writeFileSync } from 'node:fs';
const JOBS = [['proto-cliff', 'cliff', 0.25], ['proto-island', 'island', 0.25], ['proto-rocks', 'rockA', 0.15], ['proto-rocks', 'rockB', 0.12], ['proto-rocks', 'rockC', 0.15]], out = {};
for (const [file, name, step] of JOBS) {
  const b = readFileSync(`assets-src/${file}.glb`), n = b.readUInt32LE(12), js = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n), node = js.nodes.find((o) => o.name === name), prim = js.meshes[node.mesh].primitives[0], A = js.accessors[prim.attributes.POSITION], I = js.accessors[prim.indices], v = js.bufferViews[A.bufferView], w = js.bufferViews[I.bufferView], k = node.scale[0] / 32767;
  const P = (i) => [0, 2, 4].map((c) => bin.readInt16LE((v.byteOffset ?? 0) + i * v.byteStride + c) * k), at = (i) => (I.componentType === 5123 ? bin.readUInt16LE((w.byteOffset ?? 0) + i * 2) : bin.readUInt32LE((w.byteOffset ?? 0) + i * 4));
  const x0 = Math.floor(A.min[0] * k / step) * step, z0 = Math.floor(A.min[2] * k / step) * step, nx = Math.ceil((A.max[0] * k - x0) / step) + 1, nz = Math.ceil((A.max[2] * k - z0) / step) + 1, h = new Array(nx * nz).fill(null);
  for (let t = 0; t < I.count; t += 3) {
    const [a, c, d] = [P(at(t)), P(at(t + 1)), P(at(t + 2))], den = (c[2] - d[2]) * (a[0] - d[0]) + (d[0] - c[0]) * (a[2] - d[2]); if (Math.abs(den) < 1e-9) continue;
    const lo = (q) => Math.min(a[q], c[q], d[q]), hi = (q) => Math.max(a[q], c[q], d[q]);
    for (let j = Math.ceil((lo(2) - z0) / step); j <= (hi(2) - z0) / step; j++) for (let i = Math.ceil((lo(0) - x0) / step); i <= (hi(0) - x0) / step; i++) {
      const x = x0 + i * step, z = z0 + j * step, u = ((c[2] - d[2]) * (x - d[0]) + (d[0] - c[0]) * (z - d[2])) / den, q = ((d[2] - a[2]) * (x - d[0]) + (a[0] - d[0]) * (z - d[2])) / den; if (u < -1e-6 || q < -1e-6 || u + q > 1 + 1e-6) continue;
      const y = Math.round((u * a[1] + q * c[1] + (1 - u - q) * d[1]) * 100), o = j * nx + i; if (h[o] === null || y > h[o]) h[o] = y;
    }
  }
  out[name] = { x0: +x0.toFixed(3), z0: +z0.toFixed(3), step, nx, nz, h }; console.log(name, nx, '×', nz, 'найвище', Math.max(...h.filter((q) => q !== null)) / 100, 'м');
}
writeFileSync('web/js/slice-heights.js', `// Згенеровано tools/build-heights.js з assets-src. Висоти в сантиметрах, null — порожньо.\nexport const HEIGHTS = ${JSON.stringify(out)};\n`);
