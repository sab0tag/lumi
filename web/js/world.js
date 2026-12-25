// Форма світу: висоти, поверхні, розстановка об'єктів. Чиста логіка, без Three.js.
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export function rng(seed) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j);
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}
export const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1 + 5, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3 + 9) * 0.15;
const D = (x, z, o) => Math.hypot(x - o.x, z - o.z);

export const SPAWN = { x: 0, z: 54 };
export const TREE = { x: 0, z: -8, r: 3.6 };
export const POND = { x: -31, z: 10, r: 11, level: -0.5 };
export const PLATEAU = { x: 39, z: -24, r: 12, h: 12 };
export const PATHS = [
  [[0, 60], [2, 46], [-2, 32], [1, 18], [0, 4]],
  [[-2, 32], [-9, 27], [-16, 22]],
  [[1, 18], [12, 8], [22, -8], [26, -13]],
  [[0, 4], [-12, -8], [-13, -26], [-10, -52]],
  [[2, 46], [14, 38], [24, 32]],
];
export const pathDist = (x, z) => {
  let best = 99;
  for (const p of PATHS) for (let i = 1; i < p.length; i++) {
    const [ax, az] = p[i - 1], [bx, bz] = p[i], dx = bx - ax, dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
};
export const edge = (a) => 67 + 4.5 * Math.sin(3 * a + 1) + 2.5 * Math.sin(7 * a) + 1.2 * Math.sin(13 * a + 2);

/** Висота долини без перевірки краю. */
export function terrainRaw(x, z) {
  let h = fbm(x * 0.045 + 20, z * 0.045 + 7) * 6 - 1.2;
  h += 4 * Math.exp(-(D(x, z, TREE) ** 2) / 260);
  const dp = D(x, z, POND);
  h = lerp(h, 0.7, smooth(POND.r + 12, POND.r + 4, dp));
  h = lerp(h, -3, smooth(POND.r + 3, POND.r - 5, dp));
  const dc = D(x, z, PLATEAU) + (noise(x * 0.3, z * 0.3) - 0.5) * 3;
  h = lerp(h, PLATEAU.h + noise(x * 0.15, z * 0.15), smooth(PLATEAU.r + 4, PLATEAU.r, dc));
  h -= smooth(6, 0, edge(Math.atan2(z, x)) - Math.hypot(x, z)) * 1.3;
  return h;
}
export const terrain = (x, z) => Math.hypot(x, z) > edge(Math.atan2(z, x)) ? -Infinity : terrainRaw(x, z);

export const ISLETS = [
  { x: -14, z: -80, y: 17, r: 6.5 }, { x: -38, z: -92, y: 22, r: 9.5, fall: true },
  { x: -90, z: 28, y: 9, r: 8, fall: true }, { x: 88, z: 6, y: 9, r: 7.5, fall: true },
  { x: 72, z: -72, y: 24, r: 6 }, { x: 30, z: -96, y: 11, r: 5.5 }, { x: 62, z: 64, y: 6, r: 6.5 },
];
const isletTop = (o, d) => o.y + 0.7 * (1 - (d / o.r) ** 2);
/** Острови на обрії. З повними крилами до них можна долетіти, тож на них можна й стояти. Місцем повернення вони не стають: звідти додому не завжди дістатися. */
export const FAR = (() => { const r = rng(5), o = []; for (let i = 0; i < 16; i++) { const a = r() * 6.283, d = 150 + r() * 130, s = 5 + r() * 13; o.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, y: -8 + r() * 62, s, a }); } return o; })();
export const FAR_CAP = 0.22; // висота верху відносно радіуса
export const STONES = [
  { id: 'water', x: -17, z: 22, name: 'Камінь Води' },
  { id: 'wind', x: 41, z: -27, name: 'Камінь Вітру' },
  { id: 'star', x: -40, z: -94, name: 'Камінь Зорі' },
];
export const UPDRAFTS = [
  { x: 24.5, z: -13, r: 3.2, top: 21, after: 1 },
  { x: -10, z: -55, r: 3.6, top: 31, after: 2 },
  { x: -19, z: -83, r: 2.8, top: 34, after: 2 },
  { x: -61, z: 20, r: 3.2, top: 22, after: 1 },
  { x: 60, z: 4, r: 3.2, top: 22, after: 2 },
];
export const MUSHROOMS = [
  [15, -20, 1.9, 3], [20, -29, 2.6, 4.6], [27, -37, 2.2, 3.4], [12, -34, 1.6, 2.4], [33, -44, 2.8, 5.2], [21, -46, 2, 3], [39.5, -43, 2.3, 4],
].map(([x, z, r, h]) => ({ x, z, r, h, y: terrainRaw(x, z) + h }));
export const HOUSES = [[25, 36, 2.6, 2.6], [32, 27, 2.1, 2.1], [18, 43, 1.8, 2.9]].map(([x, z, r, a]) => ({ x, z, r, a }));

const BOULDERS = []; // валуни, на які можна застрибнути
/** Найвища поверхня, на яку можна стати з висоти y. */
export function groundAt(x, z, y = 999) {
  let h = terrain(x, z), kind = 'grass';
  if (x * x + z * z > 16000) { for (const o of FAR) { const d = D(x, z, o) / o.s; if (d < 0.98) { const t = o.y + FAR_CAP * o.s * Math.sqrt(1 - d * d); if (t <= y + 0.6 && t > h) h = t; } } return { h, kind, far: h > -Infinity }; }
  for (const o of ISLETS) { const d = D(x, z, o); if (d < o.r) { const t = isletTop(o, d); if (t <= y + 0.6 && t > h) h = t; } }
  for (const m of MUSHROOMS) { const d = D(x, z, m); if (d < m.r) { const t = m.y + 0.5 * m.r * (1 - (d / m.r) ** 2); if (t <= y + 0.6 && t > h) { h = t; kind = 'cap'; } } }
  for (const o of BOULDERS) { const d = D(x, z, o); if (d < o.r) { const t = o.top - (d / o.r) ** 2 * o.dome; if (t <= y + 0.6 && t > h) { h = t; kind = 'rock'; } } }
  return { h, kind };
}
for (const s of STONES) s.y = groundAt(s.x, s.z).h;
TREE.y = terrainRaw(TREE.x, TREE.z);
for (const u of UPDRAFTS) u.y0 = Math.max(-6, groundAt(u.x, u.z).h);

const at = (x, z, up = 1.2) => ({ x, z, y: Math.max(groundAt(x, z).h, POND.level) + up });
/** Перші слова гри; їх читає оповідач. */
export const INTRO = { title: 'Долина Пробудження', text: 'Колись тут співали зорі. Тепер усе спить, а ти чомусь — ні.' };
export const MEMORIES = [
  { ...at(-1.5, 38, 1.5), title: 'Спогад про ранок', text: 'Тут щоранку збиралися всі: слухали, як зорі гаснуть одна за одною, і кожен наспівував свою ноту.' },
  { ...at(45, -19, 1.5), title: 'Спогад про шлях', text: 'Зорі не впали. Вони пішли тихо, вервечкою, повз цей камінь. Остання озирнулася.' },
  { ...at(-91, 29, 1.6), title: 'Спогад про тебе', text: 'Маленькі лапки поруч із великим сяйвом. «Запам\'ятай за нас», — попросило сяйво. І ти пообіцяв світу співати.' },
];
export const ORBS = [
  at(1, 47), at(1.5, 42), at(-2, 28), at(0, 22), at(1, 12), at(-6, 29), at(-12, 25),
  at(-31, 10, 1), at(-38, 16, 1), at(-24, 3, 1), at(8, 12), at(18, -1),
  { x: 24.5, z: -13, y: 11 }, { x: 24.5, z: -13, y: 16 }, at(36, -30), at(47, -28),
  { x: 20, z: -29, y: MUSHROOMS[1].y + 7 }, { x: 33, z: -44, y: MUSHROOMS[4].y + 7 },
  { x: -10, z: -55, y: 18 }, { x: -10, z: -55, y: 25 }, at(-13, -79), { x: -26, z: -87, y: 28 }, at(-34, -89),
  { x: -72, z: 23, y: 19 }, at(-87, 25), at(88, 7), at(85, 3), at(72, -72), at(30, -96), at(62, 64), at(26, 28), at(-13, -28),
];
export const CREATURES = [
  { ...at(-22, 24, 0), name: 'Рося' }, { ...at(-38, 24, 0), name: 'Мох' }, { ...at(35, -20, 0), name: 'Пух' },
  { ...at(20, 24, 0), name: 'Клен' }, { ...at(-36, -88, 0), name: 'Зоря' },
];

const r = rng(77);
export const TREES = [];
for (let k = 0; k < 2600 && TREES.length < 54; k++) {
  const a = r() * 6.283, d = Math.sqrt(r()) * 63, x = Math.cos(a) * d, z = Math.sin(a) * d, s = 0.8 + r() * 0.65;
  if (edge(a) - d < 5 || pathDist(x, z) < 4 || D(x, z, TREE) < 17 || D(x, z, POND) < POND.r + 5 || D(x, z, SPAWN) < 8) continue;
  const dc = D(x, z, PLATEAU); if (dc < PLATEAU.r + 8) continue;
  if ([...STONES, ...UPDRAFTS].some((o) => D(x, z, o) < 7) || MUSHROOMS.some((o) => D(x, z, o) < o.r + 3) || HOUSES.some((o) => D(x, z, o) < 6)) continue;
  if (TREES.some((o) => D(x, z, o) < 5.2)) continue;
  const n = noise(x * 0.05 + 3, z * 0.05);
  TREES.push({ x, z, y: terrainRaw(x, z), s, kind: n > 0.56 ? 'pink' : n < 0.27 ? 'gold' : 'green' });
}
for (const [x, z, s, kind] of [[-41, -97, 0.9, 'pink'], [-94, 25, 1, 'pink'], [91, 9, 0.9, 'gold'], [74, -74, 0.8, 'pink'], [32, -98, 0.7, 'green'], [64, 66, 0.9, 'green'], [48, -31, 0.85, 'pink']])
  TREES.push({ x, z, y: groundAt(x, z).h, s, kind });

export const SOLIDS = [
  { x: TREE.x, z: TREE.z, r: TREE.r, y0: -9, top: 26 },
  ...TREES.map((t) => ({ x: t.x, z: t.z, r: 0.42 * t.s, y0: t.y - 1, top: t.y + 3 * t.s })),
  ...STONES.map((s) => ({ x: s.x, z: s.z, r: 0.95, y0: s.y - 1, top: s.y + 3 })),
  ...HOUSES.map((h) => ({ x: h.x, z: h.z, r: h.r * 0.95, y0: -9, top: terrainRaw(h.x, h.z) + h.r * 2.4 })),
  ...MUSHROOMS.map((m) => ({ x: m.x, z: m.z, r: m.r * 0.24, y0: -9, top: m.y - 0.6 })),
  // скеляста нижня частина островів звужується донизу
  ...ISLETS.map((o) => ({ x: o.x, z: o.z, r: o.r * 0.95, y0: o.y - o.r * 1.5, top: o.y - 0.3, taper: true })),
  ...FAR.map((o) => ({ x: o.x, z: o.z, r: o.s * 0.95, y0: o.y - o.s * 1.7, top: o.y - 0.3, taper: true })),
];
/** Радіус перешкоди на висоті y. */
export const girth = (s, y) => (s.taper ? s.r * clamp((y - s.y0) / (s.top - s.y0)) ** 0.62 : s.r);

// ---------- демо-ділянка 1.1: від місця пробудження до озера й хатинок ----------
export const SLICE = { x: -5, z: 32, r: 33 };
const free = (x, z, pad) => Math.hypot(x, z) < edge(Math.atan2(z, x)) - 2.5 && D(x, z, POND) > POND.r + 1 && !STONES.some((o) => D(x, z, o) < 3.2 + pad) && !HOUSES.some((o) => D(x, z, o) < o.r * 1.6 + pad) && !TREES.some((o) => D(x, z, o) < 1 + pad) && !MEMORIES.some((o) => D(x, z, o) < 2 + pad) && D(x, z, SPAWN) > 4 && !CREATURES.some((o) => D(x, z, o) < 1.5 + pad);
const q = rng(404), scatter = (n, path, pad, make, near = 0) => { const out = []; for (let k = 0; k < 9000 && out.length < n; k++) { const a = q() * 6.283, d = Math.sqrt(q()) * SLICE.r, x = SLICE.x + Math.cos(a) * d, z = SLICE.z + Math.sin(a) * d, pd = pathDist(x, z); if (pd < path || (near && pd > near && D(x, z, POND) > POND.r + 5) || !free(x, z, pad) || out.some((o) => D(x, z, o) < 1.1 + pad)) continue; out.push({ x, z, y: terrainRaw(x, z), ...make() }); } return out; };
/** Валуни: великі мають тверді межі, малі — оздоблення. */
export const ROCKS = [...scatter(17, 2.6, 1, () => ({ s: 0.85 + q() * 0.75, k: (q() * 4) | 0, a: q() * 6.28 }), 7), ...scatter(60, 1.5, 0, () => ({ s: 0.14 + q() * 0.24, k: (q() * 4) | 0, a: q() * 6.28 }), 4.5)];
export const BUSHES = scatter(34, 2.4, 0.7, () => ({ s: 0.75 + q() * 0.6, c: (q() * 3) | 0 }));
export const FERNS = scatter(80, 2, 0, () => ({ s: 0.7 + q() * 0.7, a: q() * 6.28 }));
for (const r of ROCKS) if (r.s > 0.6) { const h = [1, 0.95, 0.72, 0.95][r.k], top = r.y + h * r.s; SOLIDS.push({ x: r.x, z: r.z, r: 0.72 * r.s, y0: r.y - 1, top: top - 0.35 * r.s, rock: true }); BOULDERS.push({ x: r.x, z: r.z, r: 0.85 * r.s, top, dome: 0.32 * r.s }); }

/** Тип поверхні під лапами: grass | path | sand | rock | cap | water. */
export function surfaceAt(x, z, y, kind) {
  if (kind !== 'grass') return kind; if (y > terrain(x, z) + 0.5) return 'grass';
  const e = 0.5; if (Math.hypot(terrainRaw(x + e, z) - terrainRaw(x - e, z), terrainRaw(x, z + e) - terrainRaw(x, z - e)) > 1.15) return 'rock';
  if (D(x, z, POND) < POND.r + 2.2) return 'sand'; return pathDist(x, z) < 1.35 ? 'path' : 'grass';
}

// ---------- брама до наступної мапи: наприкінці вулиці, навпроти майдану ----------
/** yaw — куди дивиться брама; front — де стає той, хто повернувся. */
export const makeGate = (x, z, yaw, h, back = 8) => ({ x, z, yaw, y: h(x, z), front: { x: x + Math.sin(yaw) * back, z: z + Math.cos(yaw) * back } });
export const gatePosts = (g) => [-1, 1].map((s) => ({ x: g.x + Math.cos(g.yaw) * s * 2.1, z: g.z - Math.sin(g.yaw) * s * 2.1, r: 0.55, y0: g.y - 2, top: g.y + 2.4 }));
/** Чи переступив гравець поріг. */
export const inGate = (g, p) => { const x = p.x - g.x, z = p.z - g.z, a = x * Math.cos(g.yaw) - z * Math.sin(g.yaw), d = x * Math.sin(g.yaw) + z * Math.cos(g.yaw); return Math.abs(a) < 1.6 && Math.abs(d) < 0.7 && Math.abs(p.y - g.y) < 2.6; };
export const GATE = makeGate(36.6, 36.3, Math.atan2(18.5 - 36.6, 30.5 - 36.3), terrainRaw); SOLIDS.push(...gatePosts(GATE));
