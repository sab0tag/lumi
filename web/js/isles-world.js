// Макет п'ятої мапи: Архіпелаг вітрів. Острови, вітряки, потоки, стрічки вітру, арка. Чиста логіка, той самий вигляд, що й world.js.
import { noise, smooth, lerp, clamp, damp, rng, makeGate, gatePosts, inGate } from './world.js';
const D = (x, z, o) => Math.hypot(x - o.x, z - o.z), dir = (a, b) => { const x = b.x - a.x, z = b.z - a.z, d = Math.hypot(x, z) || 1; return { x: x / d, z: z / d }; }, step = (o, v, k, side = 0) => ({ x: o.x + v.x * k - v.z * side, z: o.z + v.z * k + v.x * side });
export const POND = { x: 9999, z: 9999, r: 0, level: -99, now: -99 }, CLOUD = -20, FAR = 185; // рівень хмар; далі цієї відстані від арки вітер повертає додому
/** Острови стоять колом, найвищий — посередині: його арку видно звідусіль. */
export const ISLES = [
  { id: 'home', x: 0, z: 85, y: 6, r: 17 }, { id: 'm1', x: -70, z: 40, y: 5, r: 16 }, { id: 'm2', x: -60, z: -55, y: 14, r: 16 },
  { id: 'm3', x: 62, z: -55, y: 10, r: 17 }, { id: 'step', x: 21, z: -58, y: 4, r: 8 }, { id: 'arch', x: 0, z: 0, y: 40, r: 18 },
];
export const [HOME, I1, I2, I3, STEP, TOP] = ISLES;
const rim = (o, a) => o.r * (1 + 0.05 * Math.sin(a * 3 + o.x) + 0.03 * Math.sin(a * 7 + o.z));
export const edge = rim, isleAt = (x, z) => ISLES.find((o) => D(x, z, o) < rim(o, Math.atan2(z - o.z, x - o.x)));
export const topOf = (o, x, z) => { const d = D(x, z, o) / o.r; return o.y + (noise(x * 0.16 + 9, z * 0.16) - 0.5) * 0.9 * smooth(1, 0.6, d) - 0.7 * smooth(0.75, 1, d); };
export const terrainRaw = (x, z) => { const o = isleAt(x, z); return o ? topOf(o, x, z) : -Infinity; };
export function groundAt(x, z, y = 999) { const o = isleAt(x, z), h = o ? topOf(o, x, z) : -Infinity; return { h: h <= y + 0.6 ? h : -Infinity, kind: 'grass' }; }

const go1 = dir(HOME, I1), go2 = dir(I1, I2), go3 = dir(I2, STEP), dive = dir(STEP, I3), fly = dir(I3, TOP);
export const GATE = (() => { const p = step(HOME, go1, -11.5); return makeGate(p.x, p.z, Math.atan2(go1.x, go1.z), terrainRaw); })();
export const SPAWN = { ...GATE.front };
/** Вітряки: перший і другий прокидаються, коли до них долетіли, третьому потрібен розгін. yaw — звідки прилітає гравець. */
export const MILLS = [
  { ...step(I1, go1, 5.5, -8), isle: I1, yaw: Math.atan2(-go1.x, -go1.z), name: 'Вітряк на луці' }, { ...step(I2, go2, 5.5, -8), isle: I2, yaw: Math.atan2(-go2.x, -go2.z), name: 'Високий вітряк' }, { ...step(I3, dive, 4, -7), isle: I3, yaw: Math.atan2(-dive.x, -dive.z), name: 'Швидкий вітряк' },
].map((m) => ({ ...m, y: terrainRaw(m.x, m.z), hub: terrainRaw(m.x, m.z) + 8.2 }));
export const MILL = { near: 13, tall: 18, swoop: 14, tower: 1.7 };

/** Що вже відкрито: змінюють правила (isles.js), читають потоки й стрічки. */
export const OPEN = { mills: [false, false, false], arch: false, get all() { return this.mills.every(Boolean); } };
const HIGH = 64, draft = (id, p, r, base, on) => { const isle = isleAt(p.x, p.z); return { id, ...p, isle, r, base, y0: isle.y, on, get top() { return OPEN.all && id !== 'arch' ? HIGH : base; }, get after() { return on() ? 0 : 99; } }; };
/** Вітряк закрутився — і біля нього здіймається потік. Коли крутяться всі три, потоки сягають арки. */
export const UPDRAFTS = [
  draft('home', step(HOME, go1, 1, 11), 3.2, HIGH, () => OPEN.all), draft('m1', step(I1, go2, 9.5), 3.6, 42, () => OPEN.mills[0]), draft('m2', step(I2, go3, 9.5), 3.8, 48, () => OPEN.mills[1]),
  draft('step', { x: STEP.x, z: STEP.z }, 5.5, 42, () => true), draft('m3', step(I3, fly, 9.5), 4, HIGH, () => OPEN.all), draft('arch', step(TOP, fly, -11, 8), 3, 54, () => true),
];
export const [U0, U1, U2, U3, U4, U5] = UPDRAFTS;

/** Арка: кільце, крізь яке пролітають. n — напрям прольоту, t — уздовж кільця. */
export const ARCH = { x: 0, z: 0, y: TOP.y + 7.2, R: 9, hole: 7.8, n: fly, t: { x: -fly.z, z: fly.x } };
/** Кільця піке: від вершини потоку вниз, повз третій вітряк. */
export const RINGS = [[15, 0, 33.5], [25, 0, 26], [36, 0, 19.5]].map(([k, s, y]) => ({ ...step(STEP, dive, k, s), y, r: 4.2, yaw: Math.atan2(dive.x, dive.z), tilt: 0.75 })); RINGS[2].tilt = 0.45;

// ---------- стрічки вітру ----------
const V = (p, y) => [p.x, y, p.z], cat = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
const curve = (P) => { const o = []; for (let i = 0; i < P.length - 1; i++) { const q = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]], n = Math.ceil(Math.hypot(...[0, 1, 2].map((k) => P[i + 1][k] - P[i][k])) / 1.5); for (let j = 0; j < n; j++) o.push([0, 1, 2].map((k) => cat(...q.map((v) => v[k]), j / n))); } o.push(P.at(-1)); return o; };
const ribbon = (id, on, P, reach = 7) => ({ id, on, reach, pts: curve(P) }); // reach — як далеко підхоплює
export const RIBBONS = [
  ribbon('first', () => true, [V(step(HOME, go1, 11), 10.5), V(step(HOME, go1, 30, 3), 12), V(step(HOME, go1, 52, -3), 11), V(step(I1, go1, -7), 8)], 12),
  ribbon('dive', () => OPEN.mills[1], [V(U2, 46), V(step(U2, go3, 25, -6), 42), V(step(U2, go3, 50, 5), 36), V(U3, 30)]),
  ribbon('back', () => OPEN.arch, [V(U1, 40), V(step(U1, go2, 25, 6), 36), V(step(U1, go2, 50, -5), 30), V(step(I2, go2, -5), 19)]),
  ribbon('great', () => OPEN.all, [V(U4, 59), V(step(U4, fly, 26, 5), 56), V(step(TOP, fly, -16), 49.5), V(ARCH, 48), V(step(TOP, fly, 18), 46), [-46, 36, 26], [-80, 27, 48], [-76, 20, 84], [-42, 15, 103], [-12, 10.5, 92]]),
];
/** Найближча точка стрічки: {d — відстань, p, dir — напрям, i, k — частка шляху}. */
export function nearest(r, x, y, z) { let d = 1e9, i = 0; r.pts.forEach((q, j) => { const e = (q[0] - x) ** 2 + (q[1] - y) ** 2 + (q[2] - z) ** 2; if (e < d) { d = e; i = j; } }); const a = r.pts[Math.max(0, i - 1)], b = r.pts[Math.min(r.pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return { d: Math.sqrt(d), p: r.pts[i], i, k: i / (r.pts.length - 1), dir: { x: (b[0] - a[0]) / l, z: (b[2] - a[2]) / l } }; }

// ---------- дерева й перешкоди ----------
const r = rng(515); export const TREES = [];
const busy = (x, z) => [...MILLS.map((m) => [m, 5]), ...UPDRAFTS.map((u) => [u, u.r + 2.5]), [GATE, 5], [GATE.front, 6]].some(([o, d]) => D(x, z, o) < d);
for (let k = 0; k < 900 && TREES.length < 34; k++) {
  const o = ISLES[(r() * 6) | 0], a = r() * 6.283, d = (0.45 + r() * 0.4) * o.r, x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d, s = 0.7 + r() * 0.5; if (o === STEP || busy(x, z) || TREES.some((t) => D(x, z, t) < 4.5)) continue;
  // дерева не стоять там, де злітають і сідають
  const lane = (p, v, w) => Math.abs((x - p.x) * v.z - (z - p.z) * v.x) < w; if (lane(o, o === HOME || o === I1 ? go1 : o === I2 ? go2 : o === I3 ? dive : fly, 6.5) || ((o === I1 || o === I3) && lane(o, o === I1 ? go2 : fly, 4))) continue;
  TREES.push({ x, z, y: topOf(o, x, z), s, a: r() * 6.283, k: (r() * 2) | 0 });
}
export const SOLIDS = [
  ...ISLES.map((o) => ({ x: o.x, z: o.z, r: o.r * 0.93, y0: o.y - o.r * 1.5, top: o.y - 1.1, taper: true })), ...MILLS.map((m) => ({ x: m.x, z: m.z, r: MILL.tower, y0: m.y - 1, top: m.y + 9 })),
  ...[-1, 1].map((s) => ({ ...step(ARCH, ARCH.t, s * ARCH.R), r: 1.3, y0: TOP.y - 1, top: ARCH.y + 4 })), ...TREES.map((t) => ({ x: t.x, z: t.z, r: 0.34 * t.s, y0: t.y - 1, top: t.y + 3 * t.s })), ...gatePosts(GATE),
];
export const surfaceAt = (x, z, y, kind) => kind;
export { noise, smooth, lerp, clamp, damp, rng, inGate, D };

// Порядок — індекси збереження. Стежки огинають місця зльоту й посадки.
const find = (o, dx, dz) => {
  const x = o.x + dx, z = o.z + dz;
  return { x, z, y: terrainRaw(x, z) };
};
export const FEATHERS = [
  find(HOME, 5, -3), find(HOME, 0, -8), find(HOME, -5, -9),
  find(HOME, -10, 0), find(HOME, -4, 7), find(HOME, 3, 9),
  find(I1, 8, 5), find(I1, 3, 9), find(I1, -3, 10),
  find(I1, -5, 5), find(I1, -10, -2), find(I1, -7, -8),
  find(I2, -5, 9), find(I2, -10, 1), find(I2, -3, -9),
  find(I2, 2, -11), find(I2, 6, -5), find(I2, 4, 5),
  find(I3, -5, -4), find(I3, 0, -6), find(I3, 9, -5),
  find(I3, 12, 0), find(I3, 7, 6), find(I3, 2, 5),
];
export const MEMORIES = [
  { ...find(I1, -4, -12), title: 'Вузлик', text: 'На краю мосту теліпалася мотузка. Дракончик зав’язав на ній вузлик. «Тримайся, я спробую злетіти». І міцно заплющив очі.' },
  { ...find(I2, 2, 11), title: 'Дві тіні', text: 'Я тримався за вузлик, а дракончик махав крильми. По хмарі під нами бігли дві тіні. «Розплющ очі! Ми вже летимо!»' },
  { ...find(I3, -2, 3), title: 'Міст', text: 'На тому березі ми прив’язали мотузку до стовпчика. Додому дракончик полетів сам. А я побіг поруч по нашому мосту.' },
];
