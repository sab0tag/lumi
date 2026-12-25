// Форма світу: висоти, поверхні, розстановка об'єктів. Чиста логіка, без Three.js. Географію долини описано в docs/1.2/living-valley.md
import { HEIGHTS } from './slice-heights.js';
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
/** Плавна крива крізь усі точки: ламану видно згори й під лапами. */
const curve = (L, m = 3) => { const out = [], n = L.length, at = (i) => L[Math.min(n - 1, Math.max(0, i))]; for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) { const t = j / m, [p, q, r, s] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; out.push(q.map((_, c) => 0.5 * (2 * q[c] + (r[c] - p[c]) * t + (2 * p[c] - 5 * q[c] + 4 * r[c] - s[c]) * t * t + (3 * q[c] - p[c] - 3 * r[c] + s[c]) * t * t * t))); } out.push(L[n - 1]); return out; };
export const PATHS = [
  [[0, 60], [2, 46], [-2, 32], [1, 18], [0, 4]],
  [[-2, 32], [-9, 27], [-16, 22]],
  [[1, 18], [12, 8], [22, -8], [26, -13]],
  [[0, 4], [-12, -8], [-13, -26], [-10, -52]],
  [[2, 46], [14, 38], [24, 32]],
  [[12, 8], [30, 5], [47, 1], [57, -13], [66, -36]], // на східний мис
  [[-16, 22], [-26, 29.5], [-40, 28.5], [-49.5, 20.5], [-57, 9], [-68, -8]], // повз озеро, через місток, на західний мис
  [[-13, -26], [-17, -36], [-25, -45], [-36, -47], [-43, -40]], // угору до джерела
].map((l) => curve(l));
const BOX = PATHS.map((l) => [Math.min(...l.map((p) => p[0])), Math.max(...l.map((p) => p[0])), Math.min(...l.map((p) => p[1])), Math.max(...l.map((p) => p[1]))]);
/** Найближча точка ламаної: d — відстань, k — частка шляху 0…1. */
export function along(line, x, z) {
  const f = line.f ??= pack(line), n = f.length / 5; let d = 9801, k = 0;
  for (let i = 0, o = 0; i < n; i++, o += 5) {
    const px = x - f[o], pz = z - f[o + 1], dx = f[o + 2], dz = f[o + 3], v = (px * dx + pz * dz) * f[o + 4], t = v < 0 ? 0 : v > 1 ? 1 : v, ex = px - dx * t, ez = pz - dz * t, q = ex * ex + ez * ez;
    if (q < d) { d = q; k = (i + t) / n; }
  }
  return { d: Math.sqrt(d), k };
}
/** Відрізки ламаної одним масивом: цю відстань рахують сотні тисяч разів, поки печеться долина. */
const pack = (line) => Float64Array.from(line.slice(1).flatMap(([bx, bz], i) => { const [ax, az] = line[i], dx = bx - ax, dz = bz - az; return [ax, az, dx, dz, 1 / (dx * dx + dz * dz)]; }));
export const pathDist = (x, z) => { let best = 99; for (let i = 0; i < PATHS.length; i++) { const b = BOX[i], out = Math.max(b[0] - x, x - b[1], b[2] - z, z - b[3]); if (out < best) best = Math.min(best, along(PATHS[i], x, z).d); } return best; };
/** Берегова лінія: відстань до краю що 15°. Миси, затоки й урвища розставлено навмисно, дрібний злам додає шум. */
const COAST = [69, 61, 57, 60, 69, 66, 70, 80, 70, 60, 68, 75, 70, 84, 77, 64, 71, 66, 63, 58, 68, 77, 84, 66];
export const edge = (a) => {
  const n = COAST.length, k = ((a / 6.283185307 % 1) + 1) % 1 * n, i = Math.floor(k), t = k - i, c = (j) => COAST[(i + j + n) % n], [p, q, r, s] = [c(-1), c(0), c(1), c(2)];
  return 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t * t * t) + 1.3 * Math.sin(11 * a + 1) + 0.8 * Math.sin(23 * a) + 0.5 * Math.sin(41 * a + 2);
};

// ---------- географія: звідки вода, куди тече, що ховають скелі ----------
/** Скеля з аркою над озером: x, y, z, масштаб. Форма й висоти — та сама модель, що на контрольній ділянці. */
export const CLIFF = { x: -31, y: -0.35, z: -2.4, s: 1.35 };
/** Скелястий масив на заході: контур, за яким земля здіймається. */
const MASSIF = [[-19, -3.4], [-43.5, -3.4], [-52, -10], [-58, -22], [-57, -38], [-46, -52], [-30, -55], [-20, -47], [-19.5, -30], [-17.5, -15]];
/** Глибина всередині контуру (від'ємна — зовні). */
function inside(poly, x, z) { let d = 1e9, on = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[j], [bx, bz] = poly[i], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)); d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t)); if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) on = !on; } return on ? d : -d; }
export const SPRING = { x: -40, z: -35 };
/** Струмок: від джерела масивом до водоспаду; витік: з озера під місток і за край. [x, z, рівень води] */
export const BROOK = curve([[-40, -35, 12.6], [-35, -31, 11.2], [-29, -28, 9.9], [-25, -21, 8.7], [-26.5, -13, 8.0], [-25.6, -6, 7.55]], 4);
export const OUTLET = curve([[-40, 13.5, -0.5], [-44.5, 16.5, -0.55], [-49.5, 20.5, -0.65], [-54, 26, -0.8], [-59, 30, -1.1], [-64.5, 33.5, -1.6]], 4);
const RAMP = PATHS[7], RAMP_H = [2, 4.4, 8.2, 11.4, 13.4], GORGE = [[-31.6, -1], [-32.6, -8], [-37, -13.5], [-43, -19]];
/** Забутий сад: улоговина серед скель, куди веде лише арка (або крила). */
export const GARDEN = { x: -44.5, z: -21.5, r: 7.2, h: 0.9 };
/** Місце, де просто стоять і дивляться. yaw — туди, де сідає сонце. */
export const LOOKOUT = { x: 67, z: -37, r: 5, yaw: Math.atan2(0.76, -0.65) };
export const BRIDGE = { x: -49.5, z: 20.5, dx: 0.755, dz: 0.656, l: 4.2, w: 1.25, h: 1.55 };
const HILLS = [[-37, 47, 15, 7.5], [50, 24, 12, 4.5], [10, -44, 13, 3.5], [56, -8, 9, 3], [-66, 4, 11, 3.5]];
const lineH = (hs, k) => { const q = k * (hs.length - 1), i = Math.min(hs.length - 2, Math.floor(q)); return lerp(hs[i], hs[i + 1], q - i); };
const step = (v, h, soft) => { const i = Math.floor(v / h), f = v / h - i; return (i + smooth(0.5 - soft, 0.5 + soft, f)) * h; }; // уступи, як у вивітреної породи
/** Відстань до найближчої течії та рівень води в ній. */
export function flow(x, z) {
  if (x > -14 || x < -78) return { d: 99, y: -99 };
  const a = along(BROOK, x, z), b = along(OUTLET, x, z), q = a.d < b.d ? a : b, L = a.d < b.d ? BROOK : OUTLET; return { d: q.d, y: lineH(L.h ??= L.map((p) => p[2]), q.k), out: L === OUTLET, k: q.k };
}
export const BROOK_W = 1.15; // половина ширини струмка

/** Висота долини без перевірки краю. */
export function terrainRaw(x, z) {
  let h = fbm(x * 0.045 + 20, z * 0.045 + 7) * 6 - 1.2;
  h += 4 * Math.exp(-(D(x, z, TREE) ** 2) / 260);
  const calm = smooth(1.5, 8, pathDist(x, z));
  for (const [hx, hz, r, up] of HILLS) { const d = Math.hypot(x - hx, z - hz) / r; if (d < 2) h += up * Math.exp(-d * d * 1.6) * lerp(0.35, 1, calm); }
  const dp = D(x, z, POND) + (noise(x * 0.16 + 60, z * 0.16) - 0.3) * 5 * smooth(1, 8, z - CLIFF.z); // берег із затоками, а не коло
  h = lerp(h, 0.7, smooth(POND.r + 12, POND.r + 4, dp));
  h = lerp(h, -3, smooth(POND.r + 3, POND.r - 5, dp));
  if (x < -12 && x > -64 && z < 0 && z > -62) {
    const front = smooth(-9, -4, z), sd = inside(MASSIF, x, z) + (noise(x * 0.17 + 8, z * 0.17) - 0.5) * 6 * (1 - front) + (noise(x * 0.5, z * 0.5 + 3) - 0.5) * 1.6 * (1 - front);
    if (sd > -0.1) {
      const rise = 8.5 * smooth(3, 17, sd) * (0.55 + 0.75 * noise(x * 0.075 + 3, z * 0.075 + 1)), top = 7.1 + step(rise, 2.3, 0.2) * 0.75 + rise * 0.25 + (noise(x * 0.3, z * 0.3) - 0.5) * 0.7, low = lerp(3.6, 7.1, front); // біля підніжжя — нижчий уступ
      h = lerp(h, low, smooth(0, 1.5, sd)); h = lerp(h, top, smooth(lerp(2.6, 0.4, front), lerp(4.2, 1.6, front), sd));
    }
    const r = along(RAMP, x, z); h = lerp(h, lineH(RAMP_H, r.k) + (noise(x * 0.4, z * 0.4) - 0.5) * 0.4, smooth(4.6, 1.7, r.d) * smooth(0.02, 0.16, r.k));
    const g = Math.max(smooth(3.5, 1.8, along(GORGE, x, z).d + (noise(x * 0.4 + 9, z * 0.4) - 0.5) * 1.2), smooth(GARDEN.r + 2.4, GARDEN.r, D(x, z, GARDEN) + (noise(x * 0.3, z * 0.3 + 5) - 0.5) * 3));
    h = lerp(h, GARDEN.h + (noise(x * 0.25, z * 0.25) - 0.5) * 0.7, g);
  }
  const dc = D(x, z, PLATEAU), na = Math.atan2(z - PLATEAU.z, x - PLATEAU.x);
  if (dc < PLATEAU.r + 9) { // останець: контрфорси, розщелини й уступи замість рівного «відра»
    const rib = noise(Math.cos(na) * 2.6 + 20, Math.sin(na) * 2.6 + 20) * 0.7 + noise(Math.cos(na) * 7 + 40, Math.sin(na) * 7 + 40) * 0.4, away = smooth(6, 11, Math.hypot(x - 24.5, z + 13)), q = PLATEAU.r + 4.2 - dc + ((rib - 0.5) * 7 + (noise(x * 0.22 + 4, z * 0.22) - 0.5) * 4) * away;
    const cap = PLATEAU.h + noise(x * 0.15, z * 0.15) + 1.6 * smooth(4, 9, q) * noise(x * 0.12 + 7, z * 0.12);
    h = lerp(h, 4.6 + noise(x * 0.4, z * 0.4) * 0.8, smooth(-0.2, 1, q)); h = lerp(h, 8.6 + noise(x * 0.35 + 2, z * 0.35), smooth(1.5, 2.5, q)); h = lerp(h, cap, smooth(3, 4.1, q));
  }
  const f = flow(x, z); if (f.d < 5) { h = Math.min(h, lerp(f.y - 0.42, h, smooth(BROOK_W * 0.75, 3.6, f.d))); if (f.d < 2.6 && !f.out) h = Math.max(h, f.y - 0.42 + 0.55 * smooth(0.9, 1.7, f.d)); } // русло з бережком: вода не висить у повітрі
  h -= smooth(6, 0, edge(Math.atan2(z, x)) - Math.hypot(x, z)) * 1.3;
  return h;
}
export const terrain = (x, z) => Math.hypot(x, z) > edge(Math.atan2(z, x)) ? -Infinity : terrainRaw(x, z);
/** Витік очима гравця: вода разом із берегом опускається до краю й закінчується рівно на ньому. Останні дві точки — напрям, у який вона падає. */
export const OUTFLOW = (() => {
  const rim = (x, z) => edge(Math.atan2(z, x)) - Math.hypot(x, z), low = (x, z, y) => [x, z, y - 1.3 * smooth(6, 0, rim(x, z))], L = [];
  for (let i = 0; i < OUTLET.length; i++) { const [x, z, y] = OUTLET[i]; if (rim(x, z) > 0.05) { L.push(low(x, z, y)); continue; } const [a, b, c] = OUTLET[i - 1]; let lo = 0, hi = 1; for (let k = 0; k < 20; k++) { const m = (lo + hi) / 2; if (rim(lerp(a, x, m), lerp(b, z, m)) > 0) lo = m; else hi = m; } L.push(low(lerp(a, x, lo), lerp(b, z, lo), lerp(c, y, lo))); break; }
  return L;
})();

export const ISLETS = [
  { x: -14, z: -80, y: 17, r: 6.5 }, { x: -38, z: -92, y: 22, r: 9.5, fall: true },
  { x: -90, z: 28, y: 9, r: 8, fall: true }, { x: 88, z: 6, y: 9, r: 7.5, fall: true },
  { x: 72, z: -72, y: 24, r: 6 }, { x: 30, z: -96, y: 11, r: 5.5 }, { x: 62, z: 64, y: 6, r: 6.5 },
];
/** Нерівний обрис острова й горбистий верх: кожен має власний силует. */
export const isletRim = (o, a) => o.r * (1 + 0.1 * Math.sin(a * 2 + o.x) + 0.06 * Math.sin(a * 3 + o.z) + 0.035 * Math.sin(a * 7 + o.x * 2));
export const isletTop = (o, x, z) => { const u = x - o.x, v = z - o.z, k = Math.max(0, 1 - (u * u + v * v) / isletRim(o, Math.atan2(v, u)) ** 2); return o.y + 0.7 * k + 1.7 * k * smooth(0.45, 0.8, noise(x * 0.2 + 5, z * 0.2)); };
// висоти верху скелі з аркою: та сама сітка, з якої зроблено модель
const CG = HEIGHTS.cliff;
export function cliffTop(x, z) {
  const u = ((x - CLIFF.x) / CLIFF.s - CG.x0) / CG.step, v = ((z - CLIFF.z) / CLIFF.s - CG.z0) / CG.step, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= CG.nx - 1 || j >= CG.nz - 1) return -Infinity;
  let h = 0, k = 0; const a = u - i, b = v - j; for (const [p, q, w] of [[0, 0, (1 - a) * (1 - b)], [1, 0, a * (1 - b)], [0, 1, (1 - a) * b], [1, 1, a * b]]) { const y = CG.h[(j + q) * CG.nx + i + p]; if (y !== null) { h += y * w; k += w; } } return k < 0.5 ? -Infinity : CLIFF.y + h / k / 100 * CLIFF.s;
}
const deck = (x, z) => { const B = BRIDGE, u = (x - B.x) * B.dx + (z - B.z) * B.dz, v = (z - B.z) * B.dx - (x - B.x) * B.dz; return Math.abs(u) < B.l && Math.abs(v) < B.w ? B.h - 0.95 * (u / B.l) ** 2 : -Infinity; };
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
  for (const o of ISLETS) { const d = D(x, z, o); if (d < o.r * 1.2 && d < isletRim(o, Math.atan2(z - o.z, x - o.x))) { const t = isletTop(o, x, z); if (t <= y + 0.6 && t > h) h = t; } }
  if (x < -17 && x > -56) { const c = z < 1.8 && z > -7.2 ? cliffTop(x, z) : -Infinity, b = z > 14 ? deck(x, z) : -Infinity; if (c <= y + 0.6 && c > h) h = c; if (b <= y + 0.6 && b > h) { h = b; kind = 'rock'; } }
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
/** Екологія: верба-гліцинія тягнеться до води, дуб — на рівнину й під скелі, золоті — на сухі пагорби, вишні — до стежок і осель. */
const near = (x, z) => Math.min(D(x, z, POND) - POND.r, flow(x, z).d);
const steepAt = (x, z) => Math.hypot(terrainRaw(x + 0.8, z) - terrainRaw(x - 0.8, z), terrainRaw(x, z + 0.8) - terrainRaw(x, z - 0.8)) / 1.6;
function species(x, z, y, n) { const w = near(x, z), p = pathDist(x, z); if (w < 7 && n < 0.6) return 'wisteria'; if (y > 5.5) return n < 0.72 ? 'gold' : 'oak'; if (HOUSES.some((o) => D(x, z, o) < 16) || p < 7) return n < 0.62 ? 'sakura' : n < 0.8 ? 'gold' : 'oak'; return n < 0.66 ? 'oak' : n < 0.84 ? 'sakura' : 'gold'; }
export const free3 = (x, z, pad = 0) => D(x, z, TREE) > 15 && D(x, z, POND) > POND.r + 2.5 && D(x, z, SPAWN) > 8 && D(x, z, PLATEAU) > PLATEAU.r + 7 && flow(x, z).d > 2.6 + pad && D(x, z, GARDEN) > GARDEN.r + 3 && D(x, z, LOOKOUT) > 8 && along(GORGE, x, z).d > 5 && ![...STONES, ...UPDRAFTS].some((o) => D(x, z, o) < 7) && !MUSHROOMS.some((o) => D(x, z, o) < o.r + 3) && !HOUSES.some((o) => D(x, z, o) < 6) && !(z > -9 && z < 3 && x < -17 && x > -46);
/** Гаї: від старого дерева молодші розходяться, на узліссі — підріст; між гаями лишаються луки. */
const GROVES = [[-14, 38, 3], [-27, 38, 4], [-45, 40, 5], [-33, 52, 4], [14, 26, 4], [38, 14, 4], [46, 34, 4], [8, 62, 3], [-14, 10, 3], [22, 4, 3], [56, 14, 4], [54, -46, 3], [-2, -34, 4], [4, -54, 5], [-52, 4, 4], [-24, -36, 4], [-34, -20, 3], [-50, -44, 4], [-30, -50, 3], [-68, -20, 3], [18, 56, 2], [36, -4, 2], [60, -22, 2], [-46.5, 9, 2], [-42, 23, 2], [-22, 25, 1], [-36, 24, 2], [-17.5, 5, 2]];
for (const [gx, gz, n] of GROVES) for (let k = 0, got = 0; k < 60 && got < n; k++) {
  const a = r() * 6.283, d = got ? 3 + r() * 9 : r() * 3, x = gx + Math.cos(a) * d, z = gz + Math.sin(a) * d, s = (got ? 0.62 + r() * r() * 0.75 : 1.15 + r() * 0.45); if (edge(Math.atan2(z, x)) - Math.hypot(x, z) < 3.2 || pathDist(x, z) < 2.6 + s || !free3(x, z) || steepAt(x, z) > 0.85) continue;
  const y = terrainRaw(x, z), kind = species(x, z, y, r()), size = s * (kind === 'oak' ? 1.12 : 1); if (TREES.some((o) => D(x, z, o) < 2.1 * (size + o.s))) continue; TREES.push({ x, z, y, s: size, kind }); got++;
}
for (const [x, z, s, kind] of [[-41, -97, 0.9, 'sakura'], [-94, 25, 1, 'sakura'], [91, 9, 0.9, 'gold'], [74, -74, 0.8, 'sakura'], [32, -98, 0.7, 'oak'], [64, 66, 0.9, 'oak'], [48, -31, 0.85, 'sakura'], [62.5, -42, 1.05, 'gold']])
  TREES.push({ x, z, y: groundAt(x, z).h, s, kind });

/** Дерева островів на обрії. На ці острови можна сісти, тож дерева там справжні: стовбур стоїть на землі й не пропускає крізь себе. */
export const FAR_TREES = FAR.flatMap((o, i) => Array.from({ length: 3 + i % 4 }, (_, k) => {
  const n = 3 + i % 4, a = o.a + k * 2.4, d = (0.2 + 0.52 * Math.sqrt(k / n)) * o.s, x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d, kind = ['oak', 'sakura', 'wisteria', 'gold'][(k + i) % 4];
  return { x, z, y: o.y + FAR_CAP * o.s * Math.sqrt(1 - (d / o.s) ** 2), s: o.s * (k === i % n ? 0.115 : 0.075) * (kind === 'oak' ? 0.75 : 1), kind, a };
})).filter((t) => groundAt(t.x, t.z).h < t.y + 0.05); // деякі острови перекриваються: під сусіднім дерево не росте
const TRUNK = { oak: 0.5, wisteria: 0.36, sakura: 0.36, gold: 0.28 };
export const SOLIDS = [
  { x: TREE.x, z: TREE.z, r: TREE.r, y0: -9, top: 26 },
  ...[...TREES, ...FAR_TREES].map((t) => ({ x: t.x, z: t.z, r: TRUNK[t.kind] * t.s, y0: t.y - 1, top: t.y + 3 * t.s })),
  ...STONES.map((s) => ({ x: s.x, z: s.z, r: 0.95, y0: s.y - 1, top: s.y + 3 })),
  ...HOUSES.map((h) => ({ x: h.x, z: h.z, r: h.r * 0.95, y0: -9, top: terrainRaw(h.x, h.z) + h.r * 2.4 })),
  ...MUSHROOMS.map((m) => ({ x: m.x, z: m.z, r: m.r * 0.24, y0: -9, top: m.y - 0.6 })),
  // стовпи скелі над озером; між другим і третім — прохід під аркою
  ...[[-6.3, 0.4, 1.35, 1.9], [-4.4, 0, 1.6, 4.6], [-2.9, 0, 1.45, 4.6], [2.1, 0, 1.55, 4.6], [4.0, 0, 2.3, 5.0], [6.4, -0.2, 2.4, 5.0], [8.4, -0.3, 2.0, 4.4]].map(([x, z, q, top]) => ({ x: CLIFF.x + x * CLIFF.s, z: CLIFF.z + z * CLIFF.s, r: q * CLIFF.s - 0.2, y0: -5, top: CLIFF.y + top * CLIFF.s })),
  // скеляста нижня частина островів звужується донизу
  ...ISLETS.map((o) => ({ x: o.x, z: o.z, r: o.r * 0.88, y0: o.y - o.r * 1.5, top: o.y - 0.3, taper: true })),
  ...FAR.map((o) => ({ x: o.x, z: o.z, r: o.s * 0.95, y0: o.y - o.s * 1.7, top: o.y - 0.3, taper: true })),
];
/** Радіус перешкоди на висоті y. */
export const girth = (s, y) => (s.taper ? s.r * clamp((y - s.y0) / (s.top - s.y0)) ** 0.62 : s.r);

// ---------- демо-ділянка 1.1: від місця пробудження до озера й хатинок ----------
export const SLICE = { x: -5, z: 32, r: 33 };
const free = (x, z, pad) => Math.hypot(x, z) < edge(Math.atan2(z, x)) - 2.5 && D(x, z, POND) > POND.r + 1 && !STONES.some((o) => D(x, z, o) < 3.2 + pad) && !HOUSES.some((o) => D(x, z, o) < o.r * 1.6 + pad) && !TREES.some((o) => D(x, z, o) < 1 + pad) && !MEMORIES.some((o) => D(x, z, o) < 2 + pad) && D(x, z, SPAWN) > 4 && !CREATURES.some((o) => D(x, z, o) < 1.5 + pad) && flow(x, z).d > 2 + pad;
const q = rng(404), scatter = (n, path, pad, make, near = 0) => { const out = []; for (let k = 0; k < 9000 && out.length < n; k++) { const a = q() * 6.283, d = Math.sqrt(q()) * SLICE.r, x = SLICE.x + Math.cos(a) * d, z = SLICE.z + Math.sin(a) * d, pd = pathDist(x, z); if (pd < path || (near && pd > near && D(x, z, POND) > POND.r + 5) || !free(x, z, pad) || out.some((o) => D(x, z, o) < 1.1 + pad)) continue; out.push({ x, z, y: terrainRaw(x, z), ...make() }); } return out; };
/** Валуни: великі мають тверді межі, малі — оздоблення. */
export const ROCKS = [...scatter(17, 2.6, 1, () => ({ s: 0.85 + q() * 0.75, k: (q() * 4) | 0, a: q() * 6.28 }), 7), ...scatter(60, 1.5, 0, () => ({ s: 0.14 + q() * 0.24, k: (q() * 4) | 0, a: q() * 6.28 }), 4.5)];
export const BUSHES = scatter(34, 2.4, 0.7, () => ({ s: 0.75 + q() * 0.6, c: (q() * 3) | 0 }));
export const FERNS = scatter(80, 2, 0, () => ({ s: 0.7 + q() * 0.7, a: q() * 6.28 }));
for (const r of ROCKS) if (r.s > 0.6) { const h = [1, 0.95, 0.72, 0.95][r.k], top = r.y + h * r.s; SOLIDS.push({ x: r.x, z: r.z, r: 0.72 * r.s, y0: r.y - 1, top: top - 0.35 * r.s, rock: true }); BOULDERS.push({ x: r.x, z: r.z, r: 0.85 * r.s, top, dome: 0.32 * r.s }); }

// ---------- місця з історією: забутий сад, оглядовий камінь, скелясті осипи ----------
/** Колони саду: одні цілі, інші зламані; h — висота. */
export const COLUMNS = [[0.2, 2.9], [0.95, 1.1], [1.75, 3.1], [2.5, 2.2], [3.35, 0.7], [4.9, 3], [5.6, 1.6]].map(([a, h], i) => { const x = GARDEN.x + Math.cos(a) * 5.6, z = GARDEN.z + Math.sin(a) * 5.6; return { x, z, y: terrainRaw(x, z), h, a: i * 1.3 }; });
/** Кам'яний інструмент: дотик будить ноту. Хто й навіщо його склав, світ не пояснює. */
export const CHIMES = [62, 66, 69, 74, 78].map((note, i) => { const a = -2.2 + i * 0.42, x = GARDEN.x - 1 + Math.cos(a) * 3, z = GARDEN.z + 0.6 + Math.sin(a) * 3; return { x, z, y: terrainRaw(x, z), h: 2.3 - i * 0.3, note, ring: 0, near: false }; });
SOLIDS.push(...COLUMNS.map((c) => ({ x: c.x, z: c.z, r: 0.42, y0: c.y - 1, top: c.y + c.h })), ...CHIMES.map((c) => ({ x: c.x, z: c.z, r: 0.2, y0: c.y - 1, top: c.y + c.h })));
export const SEAT = (() => { const x = LOOKOUT.x - 1.6, z = LOOKOUT.z + 1.2, y = terrainRaw(x, z); BOULDERS.push({ x, z, r: 0.95, top: y + 0.5, dome: 0.04 }); return { x, z, y }; })();
/** Великі брили тримаються підніжжя скель і берега, а не розкидані будь-де. */
{ let n = 0; const all = []; for (let k = 0; k < 5000 && n < 46; k++) {
  const a = q() * 6.283, d = Math.sqrt(q()) * 82, x = Math.cos(a) * d, z = Math.sin(a) * d, rim = edge(Math.atan2(z, x)) - d; if (rim < 0.8 || pathDist(x, z) < 3.4 || flow(x, z).d < 2.6 || !free3(x, z) && D(x, z, PLATEAU) > PLATEAU.r + 8) continue;
  if ([...STONES, ...UPDRAFTS, ...HOUSES, ...MEMORIES, ...ORBS, ...CREATURES, SPAWN, LOOKOUT].some((o) => D(x, z, o) < 5) || TREES.some((o) => D(x, z, o) < 2.6) || MUSHROOMS.some((o) => D(x, z, o) < o.r + 2)) continue;
  const y = terrainRaw(x, z), up = Math.max(...[0, 1.57, 3.14, 4.71].map((b) => terrainRaw(x + Math.cos(b) * 3.2, z + Math.sin(b) * 3.2))) - y; if (up < 2.2 && rim > 4.5 || steepAt(x, z) > 1.1) continue; const s = up > 2.2 ? 1.2 + q() * 1.4 : 0.8 + q() * 0.8; if (all.some((o) => D(x, z, o) < (o.s + s) * 1.1)) continue;
  const o = { x, z, y: y - 0.15 * s, s, k: (q() * 4) | 0, a: q() * 6.28 }, top = o.y + [1, 0.95, 0.72, 0.95][o.k] * s; all.push(o); ROCKS.push(o); n++; SOLIDS.push({ x, z, r: 0.72 * s, y0: y - 1, top: top - 0.35 * s, rock: true }); BOULDERS.push({ x, z, r: 0.85 * s, top, dome: 0.32 * s });
} }
/** Папороть росте в тіні: під дубами, вздовж струмка й в ущелині. */
for (let k = 0, n = 0; k < 6000 && n < 190; k++) { const src = k % 3 === 0 ? BROOK[(q() * BROOK.length) | 0] : k % 3 === 1 ? GORGE[1 + ((q() * 3) | 0)] : (() => { const t = TREES[(q() * TREES.length) | 0]; return t.kind === 'oak' || t.kind === 'wisteria' ? [t.x, t.z] : null; })(); if (!src) continue; const a = q() * 6.283, d = 1.2 + q() * 4, x = src[0] + Math.cos(a) * d, z = src[1] + Math.sin(a) * d; if (Math.hypot(x, z) > edge(Math.atan2(z, x)) - 1 || pathDist(x, z) < 1.8 || flow(x, z).d < 1.6 || steepAt(x, z) > 1.1 || D(x, z, POND) < POND.r + 1) continue; FERNS.push({ x, z, y: groundAt(x, z).h, s: 0.7 + q() * 0.8, a: q() * 6.28 }); n++; }

/** Тип поверхні під лапами: grass | path | sand | rock | cap | water. */
export function surfaceAt(x, z, y, kind) {
  if (kind !== 'grass') return kind; if (y > terrain(x, z) + 0.5) return 'grass';
  const e = 0.5; if (Math.hypot(terrainRaw(x + e, z) - terrainRaw(x - e, z), terrainRaw(x, z + e) - terrainRaw(x, z - e)) > 1.15) return 'rock';
  if (POND.now > -1.5 && flow(x, z).d < BROOK_W && y < flow(x, z).y) return 'water'; if (D(x, z, POND) < POND.r + 2.2) return 'sand'; return pathDist(x, z) < 1.35 ? 'path' : 'grass';
}

// ---------- брама до наступної мапи: наприкінці вулиці, навпроти майдану ----------
/** yaw — куди дивиться брама; front — де стає той, хто повернувся. */
export const makeGate = (x, z, yaw, h, back = 8) => ({ x, z, yaw, y: h(x, z), front: { x: x + Math.sin(yaw) * back, z: z + Math.cos(yaw) * back } });
export const gatePosts = (g) => [-1, 1].map((s) => ({ x: g.x + Math.cos(g.yaw) * s * 2.1, z: g.z - Math.sin(g.yaw) * s * 2.1, r: 0.55, y0: g.y - 2, top: g.y + 2.4 }));
/** Чи переступив гравець поріг. */
export const inGate = (g, p) => { const x = p.x - g.x, z = p.z - g.z, a = x * Math.cos(g.yaw) - z * Math.sin(g.yaw), d = x * Math.sin(g.yaw) + z * Math.cos(g.yaw); return Math.abs(a) < 1.6 && Math.abs(d) < 0.7 && Math.abs(p.y - g.y) < 2.6; };
export const GATE = makeGate(36.6, 36.3, Math.atan2(18.5 - 36.6, 30.5 - 36.3), terrainRaw); SOLIDS.push(...gatePosts(GATE));
