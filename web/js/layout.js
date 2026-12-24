// Спільна будова Великого Дерева: генератор моделей і гра мають бачити ті самі гілки.
import { rng, terrainRaw, TREE } from './world.js';
export function treeLayout() {
  const r = rng(4), y0 = terrainRaw(TREE.x, TREE.z), roots = [], branches = [];
  for (let k = 0; k < 10; k++) { const a = k * 0.628 + (r() - 0.5) * 0.35, l = 8 + r() * 5, sx = Math.cos(a), sz = Math.sin(a), q = (r() - 0.5) * 3, g = (d, s) => terrainRaw(TREE.x + sx * d - sz * s, TREE.z + sz * d + sx * s) - y0;
    roots.push([[sx * 1.2, 4.2, sz * 1.2, 1.25], [sx * 3.2, 1.5, sz * 3.2, 0.95], [sx * l * 0.6 - sz * q, g(l * 0.6, q) + 0.25, sz * l * 0.6 + sx * q, 0.55], [sx * l, g(l, 0) - 0.35, sz * l, 0.22]]); }
  for (let k = 0; k < 11; k++) { const a = k * 2.4 + 0.3, h = 12 + k * 0.95, l = 14 - k * 0.6, sx = Math.cos(a), sz = Math.sin(a), b = (r() - 0.5) * 3, e = [sx * l, h + 5.5 + r() * 2, sz * l], m = [sx * l * 0.42 - sz * b, h + 1.7, sz * l * 0.42 + sx * b];
    branches.push({ pts: [[sx * 0.5, h - 1, sz * 0.5, 1], [...m, 0.72], [sx * l * 0.74, h + 3.3, sz * l * 0.74, 0.46], [...e, 0.2]], twigs: [0, 1].map((i) => { const s = i ? 1 : -1; return [[sx * l * 0.6, h + 2.6, sz * l * 0.6, 0.34], [sx * l * 0.82 - sz * s * 2.6, h + 5.2 + r(), sz * l * 0.82 + sx * s * 2.6, 0.13]]; }), R: 4.2 + r() * 1.2, hue: k % 3 }); }
  return { y0, roots, branches, crown: [[0, 28.5, 0, 6.4], [4.5, 25, 4, 4.8], [-4.5, 25.5, -3, 5], [2, 24.5, -5, 4.4]] };
}
