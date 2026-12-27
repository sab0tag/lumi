// Макет третьої мапи: річ видно лише у воді; знайди її місце й поклич. Без часу, програшу й штрафів. Чиста логіка, без Three.js.
import { FRIENDS, LOST, STONES, BRIDGE, SHELLS, MEMORIES, stonesOf, stoneAt, onDais, onDeck, along, groundAt, surfaceAt } from './lake-world.js';
import { LAKE, allFound } from './mission.js';
/** lost, stuck — с до підказки здалеку й зблизька; misses — після скількох порожніх каменів показати місце; still — скільки постояти тихо; dwell — скільки зірочка гостює на камені; speed — м/с. */
export const RULE = { lost: 30, stuck: 40, misses: 3, still: 0.8, dwell: 2.6, speed: 3.2, high: 0.15 };
const nat = (v, max) => (Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);
/** Безпечний стан озера з будь-чого прочитаного: got — які речі вже справжні. */
export function lakeState(raw) {
  const S = { v: 1, got: [0, 0, 0], done: false, misses: [0, 0, 0, 0], hints: [0, 0, 0, 0], spent: [0, 0, 0, 0], visits: 0, pos: null, shells: SHELLS.map(() => 0), memories: MEMORIES.map(() => 0), full: false }; if (!raw || typeof raw !== 'object' || raw.v !== 1) return S;
  if (Array.isArray(raw.got)) S.got = S.got.map((_, i) => Number(raw.got[i] === 1));
  S.done = raw.done === true && S.got.every(Boolean); for (const n of ['misses', 'hints', 'spent']) S[n] = S[n].map((_, i) => nat(raw[n]?.[i], 1e6));
  S.visits = nat(raw.visits, 1e6); if (Array.isArray(raw.pos) && raw.pos.length === 2 && raw.pos.every(Number.isFinite)) S.pos = [...raw.pos];
  for (const key of ['shells', 'memories']) {
    if (Array.isArray(raw[key])) S[key] = S[key].map((_, i) => Number(raw[key][i] === 1));
  }
  S.full = raw.full === true && allFound(S, LAKE);
  return S;
}
/** Скільки мушель із двадцяти чи спогадів із трьох уже знайдено. */
export const shellsFound = (S) => S.shells.filter(Boolean).length;
export const memoriesFound = (S) => S.memories.filter(Boolean).length;
/** Чи можна тут звити гніздо: лише коли арка складена, гравець стоїть на землі (не в повітрі — у
 * польоті p.surf лишається тим, яким був на момент останнього приземлення, і більше не описує
 * поточні x/z: саме так стрибок зі спринту над водою записував гніздо над водою), ще не ставили,
 * і це звичайна трава (не камінь, не вода, не стежка біля берега). */
export const canNest = (done, surf, grounded, placed) => done && grounded && !placed && surf === 'grass';
/** Безпечне місце гнізда зі сховища: масив двох чисел, які справді лежать на траві берега — перевіряємо
 * тим самим groundAt/surfaceAt, що й саме розміщення, а не лише форму даних. Зіпсоване чи підроблене
 * значення (поза картою, у воді, на камені) повертає null — те саме, що й «гніздо ще не ставили»,
 * тож гравець може спробувати ще раз, а не застрягає з непоказаним чи зламаним слідом.
 * Окремий від lakeState, бо гніздо не чіпає «Почати знову». */
export const sanitizeNest = (raw) => {
  if (!Array.isArray(raw) || raw.length !== 2 || !raw.every(Number.isFinite)) return null;
  const [x, z] = raw, g = groundAt(x, z);
  return surfaceAt(x, z, g.h, g.kind) === 'grass' ? [x, z] : null;
};
export function createLake(saved = null) {
  const S = lakeState(saved), ring = stonesOf(2), fresh = () => LOST.map(() => 0), F = {
    got: S.got, done: S.done, misses: S.misses, hints: S.hints, spent: S.spent, on: -1, still: 0, lost: 0, stuck: fresh(), zone: -1, planks: S.done ? BRIDGE.n : 0,
    star: { x: ring[0].x, z: ring[0].z, y: ring[0].top + RULE.high, at: 0, to: 0, t: 0, tame: false }, shells: S.shells, memories: S.memories, full: S.full,
    state: (p) => ({ v: 1, got: [...F.got], done: F.done, misses: [...F.misses], hints: [...F.hints], spent: F.spent.map(Math.round), visits: S.visits, pos: p ? [+p.x.toFixed(2), +p.z.toFixed(2)] : null, shells: [...F.shells], memories: [...F.memories], full: F.full }),
    get found() { return F.got.filter(Boolean).length; }, get open() { return F.found === 3; },
    /** Що далі: 0–2 — речі, 3 — міст до арки, −1 — усе зроблено. Брати речі можна в будь-якому порядку. */
    get next() { if (F.done) return -1; if (F.open) return 3; return F.zone >= 0 && !F.got[F.zone] ? F.zone : F.got.findIndex((g) => !g); },
    get begun() { return F.found > 0; },
    /** Де зараз відображення i-ї речі: точка над водою, куди вона стане справжньою. */
    where(i) { if (i === 2) return F.star; const s = STONES.find((q) => q.g === i && q.k === LOST[i].right); return { x: s.x, z: s.z, y: s.top }; },
    /** Камінь під лапами, на якому ще можна когось покликати. */
    get stone() { const s = STONES[F.on]; return s && !F.got[s.g] ? s : null; },
    /** got — річ стала справжньою, empty — тут нічого немає, wait — зірочка ще не підпливла. */
    call() {
      const s = F.stone; if (!s) return null; const e = { kind: 'call', g: s.g, k: s.k, x: s.x, z: s.z, y: s.top }, ok = s.g === 2 ? F.star.at === s.k : LOST[s.g].right === s.k;
      if (ok) { F.got[s.g] = 1; F.lost = 0; return { ...e, how: 'got', open: F.open }; } if (s.g === 2) return { ...e, how: 'wait' }; F.misses[s.g]++; return { ...e, how: 'empty' };
    },
    /** Куди стати променю: здалеку — туди, звідки видно відображення, зблизька — на саме місце. */
    get hint() {
      const n = F.next; if (n < 0) return null; if (n === 3) return F.lost > RULE.lost ? { x: 0, z: 0, y: 0.5, near: false } : null;
      if (F.zone === n) return F.stuck[n] > RULE.stuck || F.misses[n] >= RULE.misses ? { ...F.where(n), near: true } : null; return F.lost > RULE.lost ? { ...LOST[n].eye, y: 0, near: false } : null;
    },
    /** Події кроку: zone — гравець прийшов туди, де щось видно; move, come — зірочка; plank — наступна дошка світиться; done — коло замкнулося. */
    step(p, dt) {
      const out = [], had = F.hint; BRIDGE.on = F.open; F.on = stoneAt(p); F.still = Math.hypot(p.vx, p.vz) < 0.6 ? F.still + dt : 0;
      let z = -1; LOST.forEach((l, i) => { if (!F.got[i] && Math.hypot(p.x - l.eye.x, p.z - l.eye.z) < l.near) z = i; }); if (z !== F.zone) { F.zone = z; if (z >= 0) out.push({ kind: 'zone', g: z }); }
      // Мушлі: лежать на місці від старту мапи, підбір лише раз на кожну — повторний дотик нічого не додає.
      SHELLS.forEach((s, i) => { if (!F.shells[i] && Math.hypot(p.x - s.x, p.z - s.z) < 1.4 && Math.abs(p.y - s.y - 0.3) < 1.3) { F.shells[i] = 1; out.push({ kind: 'shell', i, x: s.x, y: s.y, z: s.z }); } });
      // Спогади: та сама логіка, що й у мушель — лежать на місці, кожен рахується рівно раз.
      MEMORIES.forEach((m, i) => { if (!F.memories[i] && Math.hypot(p.x - m.x, p.z - m.z) < 1.4 && Math.abs(p.y - m.y - 0.3) < 1.3) { F.memories[i] = 1; out.push({ kind: 'memory', i, x: m.x, y: m.y, z: m.z, title: m.title, text: m.text }); } });
      const n = F.next; if (n >= 0) F.spent[n] += dt; if (z >= 0) { F.stuck[z] += dt; F.lost = 0; } else if (n < 0 || onDeck(p)) F.lost = 0; else F.lost += dt;
      if (!F.got[2]) starStep(p, dt, out);
      if (F.open && !F.done) {
        const k = onDais(p) ? BRIDGE.n : onDeck(p) ? Math.min(BRIDGE.n, Math.ceil(along(p.z) * BRIDGE.n + 0.6)) : 0; while (F.planks < k) out.push({ kind: 'plank', k: F.planks++ });
        if (onDais(p)) { F.done = true; out.push({ kind: 'done' }); }
      }
      if (!had && F.hint) F.hints[F.next]++;
      if (!F.full && allFound(F, LAKE)) { F.full = true; out.push({ kind: 'full' }); }
      return out;
    },
    /** Для дорослого, який спостерігає за грою дитини. */
    report: () => [...[...LOST.map((l) => l.name), 'Міст і арка'].map((n, i) => [(i < 3 ? FRIENDS[i].name + " · " : "") + n + ((i < 3 ? F.got[i] : F.done) ? ' ✓' : ''), Math.round(F.spent[i]), F.misses[i], F.hints[i]]), [`Мушлі ${F.shells.filter(Boolean).length} / ${SHELLS.length}`, '', '', ''], [`Спогади ${F.memories.filter(Boolean).length} / ${MEMORIES.length}`, '', '', '']],
  };
  /** Зірочка кружляє від каменя до каменя, а до того, хто стоїть тихо, припливає сама й лишається поруч. */
  function starStep(p, dt, out) {
    const s = F.star, me = STONES[F.on], call = me?.g === 2 && (F.still > RULE.still || s.tame && s.to === me.k); s.t += dt; s.tame = call;
    if (call) { if (s.to !== me.k) { s.to = me.k; s.at = -1; out.push({ kind: 'move', k: s.to }); } } else if (s.at >= 0 && s.t > RULE.dwell) { s.to = (s.at + 1) % ring.length; s.at = -1; out.push({ kind: 'move', k: s.to }); }
    const g = ring[s.to], dx = g.x - s.x, dz = g.z - s.z, d = Math.hypot(dx, dz), v = RULE.speed * (call ? 1.8 : 1) * dt; if (d > v) { s.x += dx / d * v; s.z += dz / d * v; } else { s.x = g.x; s.z = g.z; if (s.at !== s.to) { s.at = s.to; s.t = 0; if (call) out.push({ kind: 'come', k: s.at }); } }
  }
  BRIDGE.on = F.open; return F;
}
