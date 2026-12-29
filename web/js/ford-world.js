import { makeGate, gatePosts, smooth, rng, noise } from './world.js';

export const edge = () => 54,
  UPDRAFTS = [];
export const POND = { x: 0, z: 0, level: 0, now: 0, r: 1 };
export const channel = (x) => 2.5 * Math.sin(x * 0.15);
export const flow = (x, z) => ({ d: Math.abs(z - channel(x)) - 7, y: 0 });
// Smooth cubic bends, with a continuous tangent through the ford.
export const path = (z) => 6 * smooth(-33, -10, z) - 6.8 * smooth(-13, 13, z) + 0.8 * smooth(13, 36, z);
export const pathDist = (x, z) => Math.abs(x - path(z));
export const terrainRaw = (x, z) => {
  const bank = smooth(-2, 3, flow(x, z).d);
  const hill = smooth(2, 16, pathDist(x, z)) * (1 + 4 * noise(x * 0.09, z * 0.09));
  return -0.32 + bank * (0.32 + hill + 0.55 * smooth(42, 26, z));
};
export const SPAWN = { x: path(12), z: 12 },
  GATE = makeGate(0, 43, Math.PI, terrainRaw);
export const TREE = { x: path(-26), z: -26 };
const rand = rng(813);
const pose = (x, z, k) => ({ x, z, k, y: terrainRaw(x, z), s: 0.7 + 0.7 * rand(), a: 6.283 * rand() });
export const STONES = Array.from({ length: 8 }, (_, k) => {
  const z = 7 - 1.78 * k;
  return {
    ...pose(path(z) + 0.21 * Math.sin(k * 3.6), z, k),
    s: 0.93 + 0.14 * rand(),
    y: 0.13 + 0.04 * Math.sin(k),
  };
});
export const REEDS = [],
  TREES = [pose(TREE.x, -28, 0)];
for (let i = 0; i < 100; i++) {
  const x = rand() * 88 - 44,
    z = channel(x) + (i % 2 ? 1 : -1) * (5.5 + rand() * 2);
  for (let j = 0; j < 6; j++) {
    const p = pose(x + rand() * 2 - 1, z + rand() - 0.5, j % 4);
    if (pathDist(p.x, p.z) > 2.6) REEDS.push(p);
  }
}
for (let i = 0; i < 2600 && TREES.length < 154; i++) {
  const x = rand() * 104 - 52,
    z = rand() * 104 - 52;
  if (
    Math.hypot(x, z) > 51 ||
    flow(x, z).d < 4 ||
    pathDist(x, z) < 5 ||
    Math.hypot(x, z - 43) < 5 ||
    TREES.some((t) => Math.hypot(t.x - x, t.z - z) < 4)
  )
    continue;
  TREES.push(pose(x, z, i % 3));
}
export const SOLIDS = [
  ...gatePosts(GATE),
  ...TREES.map((t) => ({ x: t.x, z: t.z, r: 0.34 * t.s, y0: t.y - 1, top: t.y + 4 * t.s })),
];
export const surfaceAt = (x, z) => (flow(x, z).d < 0 ? 'rock' : pathDist(x, z) < 1.5 ? 'path' : 'grass');
export function groundAt(x, z) {
  let h = Math.hypot(x, z) < 54 ? terrainRaw(x, z) : -Infinity;
  if (Number.isFinite(h) && Math.abs(z) < 10)
    for (const p of STONES) {
      const r = Math.hypot(x - p.x, z - p.z) / p.s;
      h = Math.max(h, h + (p.y - h) * smooth(1.46, 0.8, r));
    }
  return { h, kind: surfaceAt(x, z) };
}
export const landmarks = [
  ['Start', SPAWN],
  ['Crossing', STONES[3]],
  ['Far bank', TREE],
  ['Gate', GATE],
].map(([n, p]) => [n, p, null, 0, p === SPAWN ? 0 : 2]);
