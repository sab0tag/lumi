import { makeGate, gatePosts, smooth, rng } from './world.js';
export const SPAWN = { x: 0, z: 38 },
  UPDRAFTS = [];
export const POND = { x: -18, z: -8, r: 10, now: -0.25, level: -0.25 };
export const trail = (z) => 1.4 * Math.sin(z * 0.16);
export const stops = [30, 20, 10, 0, -10, -20, -30].map((z) => ({ x: trail(z), y: 1, z }));
export const terrainRaw = (x, z) =>
  9 * smooth(24, 48, Math.hypot(x, z * 0.43)) - 3 * smooth(11, 5, Math.hypot(x + 18, z + 8));
export const GATE = makeGate(0, 49, Math.PI, terrainRaw);
export const TREE = { x: 2.65, z: -2.6, r: 1, y0: 0, top: 7 };
// Framing trees: a few silhouettes around the glade, kept off the trail, the pond and the central tree.
export const pathDist = (x, z) => Math.abs(x - trail(z)) - 1.15;
export const TREES = [];
{
  const r = rng(77);
  for (let k = 0; k < 4000 && TREES.length < 15; k++) {
    const a = r() * 6.283,
      d = 13 + Math.sqrt(r()) * 30,
      x = Math.cos(a) * d,
      z = Math.sin(a) * d;
    if (
      Math.abs(x - trail(z)) < 6.5 ||
      Math.hypot(x - TREE.x, z - TREE.z) < 9 ||
      Math.hypot(x - POND.x, z - POND.z) < POND.r + 3
    )
      continue;
    if (TREES.some((t) => Math.hypot(t.x - x, t.z - z) < 7) || Math.hypot(x, z - 49) < 7) continue;
    TREES.push({ x, z, y: terrainRaw(x, z), s: 0.85 + r() * 0.45 });
  }
}
export const SOLIDS = [
  ...gatePosts(GATE),
  TREE,
  ...TREES.map((t) => ({ x: t.x, z: t.z, r: 0.34 * t.s, y0: t.y - 1, top: t.y + 3.4 * t.s })),
];
export const groundAt = (x, z) => ({ h: Math.hypot(x, z) < 56 ? terrainRaw(x, z) : -Infinity, kind: 'grass' });
export const surfaceAt = (x, z) => (Math.abs(x - trail(z)) < 2 ? 'path' : 'grass');

// Stable save indices follow the loop out along the right bank and back on the left.
export const STARS = Array.from({ length: 24 }, (_, i) => ({
  x: i < 12 ? 6.5 : -6.5,
  z: 33 - 6 * Math.min(i, 23 - i),
}));
export const MEMORIES = [
  { x: 6.5, z: 24, title: 'Кишенька', text: 'Кажаня зашило в крило кишеньку. «Для чого?» — «Раптом уночі знайду щось тепле».' },
  { x: 6.5, z: -24, title: 'Пелюстка', text: 'Лисичка дмухнула на квітку. Одна пелюстка впала мені на ніс. Пахла теплим молоком.' },
  { x: -6.5, z: 0, title: 'Ковдра', text: 'З кишеньки визирав краєчок пелюстки. Під нею спав джміль. Ми навшпиньки обійшли ціле озеро.' },
];
