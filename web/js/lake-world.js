// Макет третьої мапи: Озеро спогадів. Берег, мілина, камені, міст, арка. Чиста логіка, той самий вигляд, що й world.js.
import { fbm, noise, smooth, lerp, clamp, rng, makeGate, gatePosts, inGate } from './world.js';
import { makeBrook } from './biome.js';
const D = (x, z, o) => Math.hypot(x - o.x, z - o.z), RAD = Math.PI / 180;
/** Рівень води 0. Біля берега мілина по щиколотку, посередині глибше: там зайчик пливе. */
export const POND = { x: 0, z: 0, r: 34, level: 0, now: 0 }, UPDRAFTS = [], SPAWN = { x: 0, z: 36 };
export const SHOAL = -0.12, ARCH = { x: 0, z: 0, R: 4.2 }, DAIS = { r: 2.3, skirt: 4.3, h: 0.55 };
export const STONE = { r: 0.95, skirt: 1.75, h: 0.45 };
export const shore = (a) => 27 + 2 * Math.sin(3 * a + 0.6) + Math.sin(5 * a + 1), edge = (a) => 52 + 1.5 * Math.sin(4 * a + 1) + 2.8 * Math.sin(3 * a - 3.1) + 1.2 * Math.sin(7 * a);
/** Відстань до берегової лінії: додатна на суші. */
export const inland = (x, z) => Math.hypot(x, z) - shore(Math.atan2(z, x));
function base(x, z) {
  const s = inland(x, z); if (s < -0.6) return lerp(-2.2, SHOAL, smooth(-15, -9.5, s));
  const h = s < 1.4 ? lerp(SHOAL, 0.32, (s + 0.6) / 2) : 0.32 + smooth(1.4, 12, s) * (0.9 + fbm(x * 0.06 + 20, z * 0.06 + 7) * 2.4 * smooth(4, 14, s) * smooth(5, 16, Math.abs(x) + Math.max(0, -z)));
  // тераси під вишнями: спереду берег лишається пологим
  return h + 4.2 * smooth(10, 19, s) * smooth(0.32, 0.68, noise(x * 0.05 + 14, z * 0.05 + 2)) * smooth(9, 22, Math.abs(x) + Math.max(0, 14 - z)) - 1.2 * smooth(5, 0, edge(Math.atan2(z, x)) - Math.hypot(x, z));
}
/** Притока: з терас за аркою в озеро. */
export const BROOK = makeBrook([[-24, -42], [-20, -37], [-15, -34], [-12, -29], [-9.5, -25]], (x, z) => Math.max(0.12, base(x, z)), 0.9);
export const flow = BROOK.flow, terrainRaw = (x, z) => (inland(x, z) < 0.2 ? base(x, z) : BROOK.carve(x, z, base(x, z)));
export const terrain = (x, z) => (Math.hypot(x, z) > edge(Math.atan2(z, x)) ? -Infinity : terrainRaw(x, z));
const at = (deg, off) => { const a = deg * RAD, r = shore(a) + off; return { x: Math.cos(a) * r, z: Math.sin(a) * r }; };
/** Загублені речі: їх видно лише у воді. right — під яким каменем; у зірочки постійного місця немає. eye — звідки добре видно відображення. */
export const LOST = [
  { id: 'bottle', name: 'Пляшечка зі світлом', right: 1, eye: at(58, -1), near: 14 },
  { id: 'shell', name: 'Мушля', right: 3, eye: at(183, -8.5), near: 15 },
  { id: 'star', name: 'Зірочка', right: -1, eye: at(-48, -2), near: 15 },
];
// Одна річ — одне прохання. Порядок відповідає LOST і збереженим got.
export const FRIENDS = [
  { name: 'Видра', ...at(64, -7), ask: 'Допоможи мені вберегти світло. Поклич пляшечку з води!', goal: 'Знайди у воді пляшечку й поклич її з каменя.', thanks: 'Дякую! Тепер вогник на арці не згасне.' },
  { name: 'Черепаха', ...at(190, -1), ask: 'Я загубила мушлю. Глянь із води, що росте поруч, і поклич її з берега.', goal: 'Запам’ятай місце мушлі й поклич її з каменя на березі.', thanks: 'Чуєш? У мушлі знову шумить озеро!' },
  { name: 'Мотиль', ...at(-41, -5), ask: 'Моя зірочка тікає. Постій тихо на камені й поклич її, коли підпливе.', goal: 'Постій тихо на камені й поклич зірочку.', thanks: 'Дякую! Тепер я бачу дорогу додому.' },
];
const set = (g, list) => list.map(([deg, off], k) => { const p = at(deg, off); return { g, k, ...p, y: Math.max(SHOAL, terrainRaw(p.x, p.z)), top: Math.max(0, terrainRaw(p.x, p.z)) + STONE.h, a: deg * RAD }; });
export const STONES = [
  ...set(0, [[70, -5], [58, -6], [46, -5]]),
  ...set(1, [[153, 1.8], [168, 1.8], [183, 1.8], [198, 1.8], [213, 1.8]]),
  ...set(2, [[-20, -4.5], [-34, -7], [-48, -4.5], [-62, -7], [-76, -4.5]]),
];
/** Прикмети біля п'яти каменів на березі: різні за формою, щоб місце можна було запам'ятати. */
export const MARKS = STONES.filter((s) => s.g === 1).map((s, k) => ({ k, x: s.x + Math.cos(s.a + 0.055) * 1.9, z: s.z + Math.sin(s.a + 0.055) * 1.9, a: -s.a - Math.PI / 2 })).map((m) => ({ ...m, y: terrainRaw(m.x, m.z) }));
export const stonesOf = (g) => STONES.filter((s) => s.g === g);
/** Міст: доки він лише у воді, on = false і наступити нема на що. */
export const BRIDGE = { on: false, z0: 28.5, z1: 1.6, w: 1.25, n: 13 };
export const along = (z) => clamp((BRIDGE.z0 - z) / (BRIDGE.z0 - BRIDGE.z1));
export const deckY = (z) => { const t = along(z); return lerp(0.36, DAIS.h, t) + 0.8 * Math.sin(Math.PI * t); };
const r = rng(303); export const TREES = [], REEDS = [], ROCKS = [], PADS = [], BUDS = [];
const clear = (x, z, m) => D(x, z, SPAWN) > 7 && Math.abs(x) + Math.max(0, 14 - z) * 0.4 > 6.5 && [...STONES, ...MARKS].every((s) => D(x, z, s) > m);
for (let k = 0; k < 6000 && TREES.length < 74; k++) { const a = r() * 6.283, d = 29 + r() * 20, x = Math.cos(a) * d, z = Math.sin(a) * d; if (inland(x, z) < 4.2 || flow(x, z).d < 2.2 || edge(a) - d < 2.5 || !clear(x, z, 4) || TREES.some((t) => D(x, z, t) < 4.3)) continue; TREES.push({ x, z, y: terrainRaw(x, z), s: 0.8 + r() * 0.6, a: r() * 6.283, k: (r() * 3) | 0 }); }
for (let k = 0; k < 4000 && REEDS.length < 110; k++) { const c = r() * 6.283, a = c + Math.sin(c * 9) * 0.1, d = shore(a) - 0.5 + r() * 1.3, x = Math.cos(a) * d, z = Math.sin(a) * d; if (clear(x, z, 3)) REEDS.push({ x, z, y: terrainRaw(x, z), s: 0.7 + r() * 0.7, a: r() * 6.283 }); }
for (let k = 0; k < 2000 && ROCKS.length < 46; k++) { const a = r() * 6.283, d = shore(a) + r() * 15, x = Math.cos(a) * d, z = Math.sin(a) * d; if (clear(x, z, 3) && edge(a) - d > 3) ROCKS.push({ x, z, y: terrainRaw(x, z), s: 0.25 + r() * 0.5, a: r() * 6.283 }); }
for (let k = 0; k < 4000 && PADS.length < 60; k++) { const a = r() * 6.283, d = shore(a) - 2 - r() * 15, x = Math.cos(a) * d, z = Math.sin(a) * d; if (clear(x, z, 4.4) && LOST.every((l) => D(x, z, l.eye) > 5) && PADS.every((p) => D(x, z, p) > 1.5)) PADS.push({ x, z, s: 0.5 + r() * 0.5, a: r() * 6.283 }); }
BUDS.push(...PADS.filter((_, i) => i % 2 === 0));
export const SOLIDS = [...[-1, 1].map((s) => ({ x: s * ARCH.R, z: 0, r: 0.62, y0: -9, top: 3 })), ...TREES.map((t) => ({ x: t.x, z: t.z, r: 0.32 * t.s, y0: t.y - 1, top: t.y + 3 * t.s }))];
export const GATE = makeGate(0, 48.6, Math.PI, terrainRaw); SOLIDS.push(...gatePosts(GATE)); export { inGate };
/** Кожен камінь має пологий край: на нього можна зайти й з берега, і з води. */
const cone = (d, q, base, top) => lerp(base, top, clamp((q.skirt - d) / (q.skirt - q.r)));
export function groundAt(x, z, y = 999) {
  let h = terrain(x, z), kind = 'grass'; const put = (t, k) => { if (t <= y + 0.6 && t > h) { h = t; kind = k; } };
  for (const s of STONES) { const d = D(x, z, s); if (d < STONE.skirt) put(cone(d, STONE, s.top - 1, s.top), d < STONE.r ? 'rock' : 'grass'); }
  const d = Math.hypot(x, z); if (d < DAIS.skirt) put(cone(d, DAIS, -2.2, DAIS.h), d < DAIS.r ? 'rock' : 'grass');
  if (BRIDGE.on && Math.abs(x) < BRIDGE.w && z < BRIDGE.z0 && z > BRIDGE.z1) put(deckY(z), 'rock'); return { h, kind };
}
export const surfaceAt = (x, z, y, kind) => (kind !== 'grass' ? kind : y < -0.02 || flow(x, z).d < BROOK.w && y < flow(x, z).y ? 'water' : inland(x, z) < 3 ? 'path' : 'grass');
/** 20 мушель на березі, «Усе знайдено» для цієї мапи: розкидані по всьому колу, кожна перевірена
 * тим самим groundAt/surfaceAt, що й гніздо, тож жодна не опиняється у воді, на камені чи за краєм
 * світу, і жодна — на смузі моста (вузька за x, z0..z1), навіть до того, як міст з'явився. */
export const SHELLS = (() => {
  const sr = rng(909), list = [];
  for (let k = 0; k < 6000 && list.length < 20; k++) {
    const a = sr() * 6.283, d = shore(a) + 0.5 + sr() * 9, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (Math.abs(x) < BRIDGE.w + 1.5 && z < BRIDGE.z0 + 1 && z > BRIDGE.z1 - 1) continue;
    if (!clear(x, z, 2.4) || edge(a) - d < 3) continue;
    const g = groundAt(x, z); if (surfaceAt(x, z, g.h, g.kind) !== 'grass') continue;
    if (list.some((s) => D(x, z, s) < 3)) continue;
    list.push({ x, z, y: g.h, a: sr() * 6.283 });
  }
  return list;
})();
/** Три спогади на березі: разом із мушлями рахуються для «Усе знайдено» цієї мапи (lake-main.js знає
 * про обидва). Кожне місце обрано за геометрією карти, не навмання, і перевірене тим самим
 * groundAt/surfaceAt, що й мушлі: мушля-спогад — тиха трава біля очерету, навпроти стоянки загубленої
 * мушлі й каменів; співуча дошка — берег струмка, що впадає в озеро за аркою (саме туди веде "місток",
 * не плутати з головним мостом до арки); вітрило — відкритий берег навпроти, з видом на воду. Усі три —
 * осторонь каменів, міток, мушель і оглядових точок загублених речей. */
export const MEMORIES = (() => {
  const pt = (deg, off) => { const p = at(deg, off); return { x: p.x, z: p.z, y: terrainRaw(p.x, p.z) }; };
  return [
    { ...pt(112, 3.2), title: 'Мушля', text: 'Лумі приклав мушлю до вуха. У ній шелестів очерет. Він опустив лапку. Очерет шелестів далі.' },
    { x: -15.2, z: -30.2, y: terrainRaw(-15.2, -30.2), title: 'Співуча дошка', text: 'Одна дошка на містку співала під лапкою. Дорогою назад Лумі вже знав, на яку ступити.' },
    { ...pt(270, 3.2), title: 'Вітрило', text: 'Лумі здмухнув із носа пушинку. На воді вона стала крихітним вітрилом. Він ішов берегом за нею, аж поки вітер не стих.' },
  ];
})();
/** На якому камені стоїть гравець; −1 — на жодному. */
export const stoneAt = (p) => (p.grounded ? STONES.findIndex((s) => D(p.x, p.z, s) < STONE.r + 0.25 && p.y > s.top - 0.3) : -1);
export const onDais = (p) => p.grounded && Math.hypot(p.x, p.z) < 1.7 && p.y > 0.3;
export const onDeck = (p) => BRIDGE.on && p.grounded && Math.abs(p.x) < BRIDGE.w && p.z < BRIDGE.z0 && p.z > BRIDGE.z1 && Math.abs(p.y - deckY(p.z)) < 0.2;
export { noise, fbm, smooth, lerp, clamp, rng };
