// Контрольна ділянка 1.2: рельєф, тверді тіла, повітряні потоки. Чиста логіка без Three.js; той самий вигляд, що й world.js,
// тож рух, політ і камера гри працюють тут без змін.
import { noise, fbm, smooth, lerp, clamp, rng } from './world.js';
import { HEIGHTS } from './slice-heights.js';
export const POND = { x: 9.5, z: -7.5, r: 8.2, y: -0.35, now: -0.35 }, HOUSE = { x: -8.6, z: -9.5, y: 0.42, s: 1.72, a: 0.62 }, SPAWN = { x: 0.75, z: 7.6 };
export const PATH = [[1.2, 15], [0.6, 8], [-1.4, 2], [-1.0, -4], [-4.4, -7.2], [-8.0, -6.8]], PATH2 = [[-1.0, -4], [0.6, -11], [-1.6, -20]];
const seg = (P, x, z) => { let b = 99; for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)); b = Math.min(b, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return b; };
export const pathD = (x, z) => Math.min(seg(PATH, x, z), seg(PATH2, x, z)), edge = (a) => 33 + 3 * Math.sin(a * 3 + 1) + 1.6 * Math.sin(a * 7), pondD = (x, z) => Math.hypot(x - POND.x, z - POND.z) + (noise(x * 0.35 + 40, z * 0.35 + 9) - 0.5) * 2.4 - POND.r;
/** Висота землі без перевірки краю. */
export function terrainRaw(x, z) {
  let h = (fbm(x * 0.07 + 11, z * 0.07 + 5) - 0.42) * 3.2; h = lerp(h, 0.15 + (noise(x * 0.2, z * 0.2) - 0.5) * 0.3, smooth(3.4, 0.8, pathD(x, z))); h = lerp(h, 0.45, smooth(5, 2.6, Math.hypot(x - HOUSE.x, z - HOUSE.z)));
  h += 1.5 * Math.exp(-((x + 9.5) ** 2 + (z - 6.5) ** 2) / 14) + 1.6 * smooth(-12, -20, z) * smooth(2, -6, x); const p = pondD(x, z); h = lerp(h, 0.05, smooth(4.5, 1.2, p)); h = lerp(h, -2.0, smooth(1.3, -4.4, p)); return h - 2.5 * smooth(4, 0, edge(Math.atan2(z, x)) - Math.hypot(x, z));
}
export const terrain = (x, z) => (Math.hypot(x, z) > edge(Math.atan2(z, x)) - 0.4 ? -Infinity : terrainRaw(x, z));

/** Моделі, на яких можна стояти: [сітка, x, y, z, масштаб, поворот]. */
export const CLIFF = ['cliff', 10.2, -0.3, -15.6, 1, 0];
export const ROCKS = [['rockA', 4.6, 4.2, 0.85, 0.4], ['rockB', 6.0, 4.9, 0.8, 2], ['rockC', -4.2, 8.2, 0.75, 1], ['rockB', -5.4, 8.8, 0.95, 3], ['rockA', 2.6, -5.0, 0.7, 2.6], ['rockC', 3.6, -3.9, 0.7, 0.2], ['rockA', 16.8, -4.4, 1.3, 1.2], ['rockB', 15.4, -2.0, 1.0, 0], ['rockA', 7.4, -13.0, 1.0, 4], ['rockB', 9.6, -12.4, 0.8, 1], ['rockC', 17, -11.5, 1.2, 2], ['rockB', -11.8, -7.4, 0.8, 2], ['rockC', -2.8, -15, 1.2, 0]].map(([n, x, z, s, a]) => [n, x, terrainRaw(x, z) + 0.12 * s, z, s, a]);
export const ISLES = [[-24, 10, -74, 2.3], [40, 17, -92, 3.2], [5, 15, -120, 3.6], [-66, 17, -95, 3.0], [80, 10, -60, 2.4], [-50, 6, -44, 1.6]].map(([x, y, z, s]) => ['island', x, y, z, s, x]);
const MODELS = [CLIFF, ...ROCKS, ...ISLES].map((m) => { const g = HEIGHTS[m[0]]; return { m, g, c: Math.cos(m[5]), w: Math.sin(m[5]), R: m[4] * Math.max(...[g.x0, g.z0, g.x0 + g.nx * g.step, g.z0 + g.nz * g.step].map(Math.abs)) * 1.42 }; });
/** Верх моделі в точці світу або −∞. Між вузлами сітки висота плавна. */
function topOf(M, x, z) {
  const { m: [, mx, my, mz, s], g, c, w, R } = M, dx = x - mx, dz = z - mz; if (Math.abs(dx) > R || Math.abs(dz) > R) return -Infinity;
  const u = ((dx * c - dz * w) / s - g.x0) / g.step, v = ((dx * w + dz * c) / s - g.z0) / g.step, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= g.nx - 1 || j >= g.nz - 1) return -Infinity;
  let h = 0, k = 0; const fu = u - i, fv = v - j; for (const [a, b, q] of [[0, 0, (1 - fu) * (1 - fv)], [1, 0, fu * (1 - fv)], [0, 1, (1 - fu) * fv], [1, 1, fu * fv]]) { const y = g.h[(j + b) * g.nx + i + a]; if (y !== null) { h += y * q; k += q; } }
  return k < 0.5 ? -Infinity : my + h / k / 100 * s;
}
/** Найвища поверхня, на яку можна стати з висоти y. */
export function groundAt(x, z, y = 999) {
  let h = terrain(x, z), kind = 'grass'; for (const M of MODELS) { const t = topOf(M, x, z); if (t <= y + 0.6 && t > h) { h = t; kind = M.m[0] === 'island' ? 'grass' : M.m[0] === 'cliff' ? 'moss' : 'rock'; } } return { h, kind };
}
export const standY = (x, z) => groundAt(x, z).h; // верх усього, що є в точці
export function surfaceAt(x, z, y, kind) {
  if (kind === 'moss') return 'grass'; if (kind !== 'grass') return kind; if (y > terrain(x, z) + 0.5) return 'grass';
  if (pondD(x, z) < 1) return 'sand'; return pathD(x, z) < 1 ? 'path' : 'grass';
}
/** порода, x, z, масштаб, поворот */
export const TREES = [['oak', -11.4, 5.4, 1.9, 0.4], ['sakura', -11.6, -2.6, 1.2, 0.5], ['sakura', 16.6, 1.6, 1.4, 2.2], ['gold', -2.9, -12.6, 1.05, 1], ['wisteria', 0.9, -14.4, 1.2, 0.2], ['oak', -13.5, -16.5, 1.15, 2], ['sakura', -4.6, -18.5, 1.3, 4], ['gold', 3.2, -21, 1.2, 0], ['oak', 20.5, -8, 1.0, 1], ['sakura', 15.4, -15.9, 0.95, 1.4]].map(([k, x, z, s, a]) => ({ k, x, z, s, a, y: standY(x, z) - (standY(x, z) > 3 ? 0.12 : 0) }));
/** Кущі: x, z, розмір, колір квітів (0 — без квітів). */
export const BUSHES = [[-11.9, -11.9, 0.8, 0], [-5.6, -11.4, 0.7, 1], [6.8, 3.0, 0.6, 1], [-6.6, 3.0, 0.75, 2], [20.4, -3.6, 0.8, 0], [3.2, -13.8, 0.7, 2], [6.2, -15.6, 0.6, 0], [17.4, -15.4, 0.8, 1], [10.6, -15.9, 0.55, 2], [3.4, -15.8, 0.6, 0], [-3.2, -9.4, 0.5, 1], [12.2, 2.6, 0.7, 2], [-11.2, -5.6, 0.55, 0], [2.9, 9.6, 0.55, 1], [-2.6, 11.4, 0.6, 2]].map(([x, z, s, c]) => ({ x, z, s, c, y: standY(x, z) }));
export const LANTERNS = [[1.5, -1.2, 0.4], [-10.9, -5.2, 0.3], [-1.9, -9.6, 1.0]];
const C = 0.42, base = (x, z) => terrainRaw(x, z);
export const SOLIDS = [
  ...TREES.map((t) => ({ x: t.x, z: t.z, r: { oak: 0.62, sakura: 0.36, gold: 0.28, wisteria: 0.34 }[t.k] * t.s, y0: t.y - 1, top: t.y + 2.6 * t.s })),
  { x: HOUSE.x, z: HOUSE.z, r: 1.62, y0: -5, top: HOUSE.y + 3.3 },
  // стовпи скелі; між другим і третім прохід під аркою
  ...[[-6.3, 0.4, 1.35, 1.9], [-4.4, 0, 1.6, 4.6], [-2.9, 0, 1.45, 4.6], [2.1, 0, 1.55, 4.6], [4.0, 0, 2.3, 5.0], [6.4, -0.2, 2.4, 5.0], [8.4, -0.3, 2.0, 4.4]].map(([x, z, r, top]) => ({ x: CLIFF[1] + x, z: CLIFF[3] + z, r: r - C * 0.4, y0: -5, top: CLIFF[2] + top })),
  ...ROCKS.map(([n, x, y, z, s]) => ({ x, z, r: { rockA: 0.72, rockB: 0.5, rockC: 0.6 }[n] * s, y0: y - 2, top: y + 0.12 * s })),
  ...ISLES.map(([, x, y, z, s]) => ({ x, z, r: 3.1 * s, y0: y - 5.5 * s, top: y + 0.1 * s })),
  ...LANTERNS.map(([x, z]) => ({ x, z, r: 0.06, y0: base(x, z) - 1, top: base(x, z) + 2 })),
];
/** Потоки: біля стежки, над краєм у бік острова і на самому острові, щоб повернутися. */
export const UPDRAFTS = [{ x: -3.4, z: -24.5, r: 3.4, top: 27, after: 0 }, { x: -17, z: -61, r: 3.4, top: 28, after: 0 }].map((u) => { const h = standY(u.x, u.z); return { ...u, y0: Number.isFinite(h) ? h : 4 }; });
export const HERE = { x: ISLES[0][1], z: ISLES[0][3], y: standY(ISLES[0][1], ISLES[0][3]) }; // острів, на який можна долетіти
/** Плями трави: 0 — темна оливкова, 1 — світла. Один опис для землі, травинок і перевірок. */
export const grassTone = (x, z) => ({ light: smooth(0.32, 0.68, fbm(x * 0.13 + 3, z * 0.13)), dry: smooth(0.55, 0.85, noise(x * 0.09 + 30, z * 0.09)), dark: smooth(0.5, 0.78, noise(x * 0.21 + 70, z * 0.21 + 4)) });
export { clamp, lerp, smooth, noise, fbm, rng };
