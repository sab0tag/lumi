// Макет другої мапи: Ліс забутих голосів. Рельєф, галявини, пеньки, дерева. Чиста логіка, той самий вигляд, що й world.js.
import { fbm, noise, smooth, lerp, clamp, rng, makeGate, gatePosts, inGate } from './world.js';
const D = (x, z, o) => Math.hypot(x - o.x, z - o.z);
export const POND = { x: 999, z: 999, r: 0, level: -9, now: -9 }, UPDRAFTS = [], SPAWN = { x: 0, z: 42 }, ORGAN = { x: 0, z: 0, r: 2.4 };
export const STUMP = { r: 0.78, skirt: 1.35, h: 0.42 };
/** notes — ноти пеньків, song — порядок, blind — пеньки не світяться, доки гравець двічі не помилиться. */
export const GLADES = [
  { id: 'bird', name: 'Пташка', x: -25, z: 14, notes: [62, 66, 69], song: [0, 1, 2], blind: false },
  { id: 'hedgehog', name: 'Їжачок', x: 26, z: -4, notes: [62, 66, 69, 74], song: [0, 2, 1, 3], blind: false },
  { id: 'deer', name: 'Олень', x: -12, z: -33, notes: [62, 66, 69, 74], song: [3, 1, 2, 0, 2], blind: true },
  { id: 'organ', name: 'Дерево-Орган', x: ORGAN.x, z: ORGAN.z, notes: [62, 66, 69, 74, 78], song: [0, 1, 2, 4, 3, 0], blind: false, organ: true },
];
export const PATHS = [[[0, 50], [1, 28], [0, 9]], [[1, 28], [-12, 22], [-25, 14]], [[5, 7], [15, 2], [26, -4]], [[-6, 4], [-10, -14], [-12, -33]]];
export const pathDist = (x, z) => { let b = 99; for (const p of PATHS) for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)); b = Math.min(b, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return b; };
export const edge = (a) => 53 + 3 * Math.sin(a * 3 + 2) + 1.5 * Math.sin(a * 8);
export function terrainRaw(x, z) {
  let h = fbm(x * 0.05 + 60, z * 0.05 + 31) * 5 - 1.6; h = lerp(h, 0.6, smooth(4, 1, pathDist(x, z)) * 0.75);
  for (const g of GLADES) h = lerp(h, g.organ ? 1.3 : 0.7, smooth(g.organ ? 14 : 11, g.organ ? 9 : 6.5, D(x, z, g))); return h - 1.4 * smooth(6, 0, edge(Math.atan2(z, x)) - Math.hypot(x, z));
}
export const terrain = (x, z) => (Math.hypot(x, z) > edge(Math.atan2(z, x)) ? -Infinity : terrainRaw(x, z));
// пеньки стоять дугою між жителем і середином галявини; з Деревом — дугою перед стовбуром
export const STUMPS = GLADES.flatMap((g, i) => g.notes.map((note, k) => {
  const away = g.organ ? 0 : Math.atan2(g.x - ORGAN.x, g.z - ORGAN.z), n = g.notes.length, wide = g.organ ? 2.1 : n === 3 ? 1.9 : 2.7, R = g.organ ? 6.6 : 3.3, a = away + (k / (n - 1) - 0.5) * wide * (g.organ ? 1 : -1); // низькі ноти ліворуч
  const x = g.x + Math.sin(a) * R, z = g.z + Math.cos(a) * R; return { g: i, k, note, x, z, y: terrainRaw(x, z) };
}));
/** Де стоїть той, хто співає: за дугою пеньків; в Органа — сам стовбур. */
export const SINGERS = GLADES.map((g) => { if (g.organ) return { x: g.x, z: g.z, y: terrainRaw(g.x, g.z), yaw: 0 }; const a = Math.atan2(g.x - ORGAN.x, g.z - ORGAN.z), x = g.x + Math.sin(a) * 5.6, z = g.z + Math.cos(a) * 5.6; return { x, z, y: terrainRaw(x, z), yaw: a + Math.PI }; });
const r = rng(2026); export const TREES = [];
for (let k = 0; k < 9000 && TREES.length < 130; k++) {
  const a = r() * 6.283, d = Math.sqrt(r()) * 50, x = Math.cos(a) * d, z = Math.sin(a) * d, s = 0.85 + r() * 0.75; if (edge(a) - d < 2.5 || pathDist(x, z) < 3 || D(x, z, SPAWN) < 7 || GLADES.some((g) => D(x, z, g) < (g.organ ? 13 : 9)) || TREES.some((t) => D(x, z, t) < 3.9)) continue;
  let g = 0; GLADES.forEach((q, i) => { if (i < 3 && D(x, z, q) < D(x, z, GLADES[g])) g = i; }); TREES.push({ x, z, s, y: terrainRaw(x, z), g, k: (r() * 3) | 0, a: r() * 6.283 });
}
export const SOLIDS = [{ x: ORGAN.x, z: ORGAN.z, r: ORGAN.r, y0: -9, top: 24 }, ...TREES.map((t) => ({ x: t.x, z: t.z, r: 0.34 * t.s, y0: t.y - 1, top: t.y + 3.4 * t.s })), ...SINGERS.slice(0, 3).map((s) => ({ x: s.x, z: s.z, r: 0.7, y0: s.y - 1, top: s.y + 1.6 }))];
/** Брама додому, за спиною в того, хто щойно прийшов. */
export const GATE = makeGate(0, 50, Math.PI, terrainRaw); SOLIDS.push(...gatePosts(GATE)); export { inGate };
/** Пеньок має пологий моховий край: на нього можна просто зайти. */
const topOf = (s, d) => s.y + STUMP.h * smooth(STUMP.skirt, STUMP.r, d);
export function groundAt(x, z, y = 999) { let h = terrain(x, z), kind = 'grass'; for (const s of STUMPS) { const d = D(x, z, s); if (d < STUMP.skirt) { const t = topOf(s, d); if (t <= y + 0.6 && t > h) { h = t; if (d < STUMP.r) kind = 'rock'; } } } return { h, kind }; }
export const surfaceAt = (x, z, y, kind) => (kind !== 'grass' ? kind : pathDist(x, z) < 1.2 ? 'path' : 'grass');
/** На якому пеньку стоїть гравець. */
export const stumpAt = (p) => (p.grounded ? STUMPS.findIndex((s) => D(p.x, p.z, s) < STUMP.r) : -1);
export { noise, fbm, smooth, lerp, clamp, rng };
