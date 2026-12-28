// Макет четвертої мапи: Селище згаслих ліхтарів. Рельєф, хатинки, криниця, ліхтар, загублені речі. Чиста логіка, той самий вигляд, що й world.js.
import { fbm, noise, smooth, lerp, clamp, rng, makeGate, gatePosts, inGate } from './world.js';
import { makeBrook } from './biome.js';
const D = (x, z, o) => Math.hypot(x - o.x, z - o.z);
export const POND = { x: 999, z: 999, r: 0, level: -9, now: -9 }, UPDRAFTS = [], SPAWN = { x: 0, z: 40 };
export const LANTERN = { x: 0, z: 0, r: 1.5 }, WELL = { x: 14, z: -9, r: 1.45 }, MILL = { x: 11, z: -35, r: 2.3, h: 7 }, SQUARE = 10;
/** Стіна r, дах від карниза eave до верху peak: на дах можна вилізти. at — куди дивиться хатинка. */
export const HOUSE = { r: 2.7, roof: 3.7, eave: 3.3, peak: 5.6 };
export const PATHS = [[[0, 48], [1.5, 27], [0, 11]], [[1.5, 27], [-5, 25.5]], [[9, 3], [16, 7.5]], [[-9, 3], [-18, 8], [-30, 7]], [[-7, -7], [-12, -11.5]], [[8, -5], [12, -6.5], [18, -13], [27, -19]], [[4, -9], [4, -20], [9, -30]]];
export const pathDist = (x, z) => { let b = 99; for (const p of PATHS) for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)); b = Math.min(b, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return b; };
export const edge = (a) => 52 + 3 * Math.sin(a * 3 + 1) + 2.5 * Math.sin(a * 5 - 6.2) + 1.5 * Math.sin(a * 7);
const SPOTS = [[-9.5, 24.5, 0, 32], [20.5, 8.5, 5, 12], [-16.5, -14.5, -5, -4]]; // хатинка x, z → куди дивиться
const FLAT = [...SPOTS.map(([x, z]) => ({ x, z, r: 6 })), { x: 0, z: 0, r: SQUARE }, { ...WELL, r: 4 }];
function base(x, z) {
  let h = fbm(x * 0.045 + 12, z * 0.045 + 77) * 4 - 1.2; h += smooth(28, 44, Math.hypot(x, z)) * smooth(0.3, 0.7, noise(x * 0.05 + 30, z * 0.05 + 4)) * 4.5 * smooth(5, 13, pathDist(x, z)); h = lerp(h, 0.6, smooth(5, 1.5, pathDist(x, z)) * 0.8);
  for (const f of FLAT) h = lerp(h, 0.7, smooth(f.r + 5, f.r, D(x, z, f)));
  h += MILL.h * smooth(16, 3.5, D(x, z, MILL)); return h - 1.4 * smooth(6, 0, edge(Math.atan2(z, x)) - Math.hypot(x, z));
}
/** Струмок збігає з пагорба вітряка повз задні дворики. */
export const BROOK = makeBrook([[-1, -40], [-9, -33], [-20, -29], [-29, -22], [-34, -12], [-41, -6], [-53, -4]], base, 1.05);
export const flow = BROOK.flow, terrainRaw = (x, z) => BROOK.carve(x, z, base(x, z));
export const terrain = (x, z) => (Math.hypot(x, z) > edge(Math.atan2(z, x)) ? -Infinity : terrainRaw(x, z));
/** Хатинки. Обрис (slot) — на стіні, що дивиться на вулицю; door — місце перед ним. */
export const HOUSES = SPOTS.map(([x, z, tx, tz], i) => { const yaw = Math.atan2(tx - x, tz - z), s = Math.sin(yaw), c = Math.cos(yaw), y = terrainRaw(x, z), at = (d) => ({ x: x + s * d, z: z + c * d }); return { i, x, z, y, yaw, name: ['Хатинка з віконцем', 'Хатинка із зіркою', 'Хатинка з квітником'][i], slot: { ...at(2.95), y: y + [1.75, 2.0, 1.12][i] }, door: at(4.6) }; });
/** Місця, куди ставлять: три хатинки й великий ліхтар. reach — звідки дістати. */
export const SLOTS = [...HOUSES.map((h) => ({ ...h.door, reach: 2.7 })), { x: LANTERN.x, z: LANTERN.z, reach: 4.6 }];
/** Де що загубилося; четвертий — вогник, що прокидається в криниці. Форма підказує місце: коло, зірка, квітник, крапля. */
export const PARTS = [{ x: 5.2, z: 30 }, { x: -31, z: 5.5 }, { x: 28.5, z: -20.5 }, { x: WELL.x - 2.4, z: WELL.z + 1.7 }].map((p, i) => ({ ...p, i, name: ['віконце', 'зірка-ліхтарик', 'квітник', 'вогник'][i] }));
/** Вуличні ліхтарі по черзі обабіч стежок і довкола площі. */
export const LAMPS = [];
{ const add = (x, z) => { if ([...HOUSES, WELL, ...PARTS].every((o) => D(x, z, o) > 5) && LAMPS.every((o) => D(x, z, o) > 5) && D(x, z, SPAWN) > 5 && Math.abs(z - 48) > 5 && terrain(x, z) > -1) LAMPS.push({ x, z, y: terrainRaw(x, z) }); };
  for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283 + 0.39; add(Math.sin(a) * 9.4, Math.cos(a) * 9.4); } let side = 1;
  for (const p of PATHS) for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i], l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l; for (let d = 4; d < l; d += 6.5, side = -side) add(ax + ux * d - uz * 2.4 * side, az + uz * d + ux * 2.4 * side); } }
const r = rng(404); export const TREES = [];
for (let k = 0; k < 6000 && TREES.length < 62; k++) { const a = r() * 6.283, d = 12 + Math.sqrt(r()) * 37, x = Math.cos(a) * d, z = Math.sin(a) * d, s = 0.8 + r() * 0.6; if (edge(a) - d < 2.5 || pathDist(x, z) < 3.4 || flow(x, z).d < 2.4 || D(x, z, SPAWN) < 9 || D(x, z, MILL) < 8 || D(x, z, WELL) < 6 || HOUSES.some((h) => D(x, z, h) < 8 || D(x, z, h.door) < 8) || PARTS.some((p) => D(x, z, p) < 4) || LAMPS.some((p) => D(x, z, p) < 3) || TREES.some((t) => D(x, z, t) < 4.4)) continue; TREES.push({ x, z, s, y: terrainRaw(x, z), k: (r() * 2) | 0, a: r() * 6.283 }); }
// Стіна хатинки — коло до карниза; вище починається дах, по якому можна ходити (groundAt).
export const SOLIDS = [
  ...HOUSES.map((h) => ({ x: h.x, z: h.z, r: HOUSE.r, y0: h.y - 3, top: h.y + HOUSE.eave - 0.15 })),
  { x: LANTERN.x, z: LANTERN.z, r: LANTERN.r, y0: -9, top: 12 }, { x: WELL.x, z: WELL.z, r: WELL.r, y0: -9, top: 6.5 }, { x: MILL.x, z: MILL.z, r: MILL.r, y0: -9, top: terrainRaw(MILL.x, MILL.z) + 12 },
  ...LAMPS.map((l) => ({ x: l.x, z: l.z, r: 0.18, y0: l.y - 1, top: l.y + 2.9 })), ...TREES.map((t) => ({ x: t.x, z: t.z, r: 0.34 * t.s, y0: t.y - 1, top: t.y + 3.4 * t.s })),
];
export const GATE = makeGate(0, 45.5, Math.PI, terrainRaw); SOLIDS.push(...gatePosts(GATE)); export { inGate };
export const roofAt = (h, d) => h.y + HOUSE.eave + (HOUSE.peak - HOUSE.eave) * (1 - (d / HOUSE.roof) ** 1.6);
export function groundAt(x, z, y = 999) { let h = terrain(x, z), kind = 'grass'; for (const o of HOUSES) { const d = D(x, z, o); if (d < HOUSE.roof) { const t = roofAt(o, d); if (t <= y + 0.6 && t > h) { h = t; kind = 'rock'; } } } return { h, kind }; }
export const surfaceAt = (x, z, y, kind) => (kind !== 'grass' ? kind : pathDist(x, z) < 1.3 || Math.hypot(x, z) < SQUARE - 1 ? 'path' : 'grass');
/** Чи може річ лежати тут: на землі, не в стіні, не на краю й не в брамі. */
export function lies(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z) || edge(Math.atan2(z, x)) - Math.hypot(x, z) < 2) return false; if (D(x, z, GATE) < 3.4 || SOLIDS.some((s) => D(x, z, s) < s.r + 0.65)) return false;
  const e = 0.4; return Math.hypot(terrainRaw(x + e, z) - terrainRaw(x - e, z), terrainRaw(x, z + e) - terrainRaw(x, z - e)) / (2 * e) < 1.4;
}
/** Найближче добре місце до точки; yaw — з якого боку шукати спершу. */
export function restNear(x, z, yaw = 0, from = 1.2) { for (const d of [from, 1.8, 2.6, 0, 3.6, 5]) for (const a of [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2, 3.14]) { const nx = x + Math.sin(yaw + a) * d, nz = z + Math.cos(yaw + a) * d; if (lies(nx, nz)) return [nx, nz]; } return null; }
export { noise, fbm, smooth, lerp, clamp, rng };

// Порядок у кожному списку — індекси прапорців у lumi.village.v1.
const findAt = ([x, z]) => ({ x, z, y: terrainRaw(x, z) });
export const LIGHTS = [
  [9, 36], [15, 32], [25, 28], [28, 22], [30, 15], [33, 0], [33, -9],
  [27, -13], [22, -23], [17, -30], [-2, -29], [-11, -24], [-21, -21],
  [-27, -14], [-30, -6], [-24, 0], [-23, 10], [-22, 18], [-14, 32], [-5, 36],
].map(findAt);
export const MEMORIES = [
  { ...findAt([32, 8]), title: 'Зайва ложка', text: 'Білченя накрило на стіл. А кому ще одна ложка? За хвильку у двері постукали мої лапки.' },
  { ...findAt([6, -35]), title: 'Борошняний сніг', text: 'Ми з лисеням чхнули в млині. Аж до криниці за нами бігли дві стежки білих слідів.' },
  { ...findAt([-19, 25]), title: 'На варті', text: 'Їжачок забув у траві дерев’яного коника. Я вкрив його листочком. До ранку з-під листочка стирчало одне вухо.' },
];
