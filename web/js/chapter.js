// Перший розділ: троє мешканців, кожен зі своїм проханням. Хто коли прокидається, що шукати, що казати. Чиста логіка, без Three.js.
import * as W from './world.js';
const D = (x, z, o) => Math.hypot(x - o.x, z - o.z), over = (x, z, up) => ({ x, z, y: Math.max(W.groundAt(x, z).h, W.POND.level) + up });
const cap = (i) => ({ x: W.MUSHROOMS[i].x, z: W.MUSHROOMS[i].z, y: W.MUSHROOMS[i].y + W.MUSHROOMS[i].r * 0.5 + 1.2 });
/** Двері хатинки дивляться в цей бік; ліхтарик стоїть поруч із ними. */
const lamp = (h) => { const a = Math.atan2(-h.x * 0.9, 34 - h.z) + 0.75, d = h.r + 1.5; return over(h.x + Math.sin(a) * d, h.z + Math.cos(a) * d, 0); };
export const PLAZA = over(18.5, 30.5, 0); // тут збираються на свято
export const FRIENDS = [
  { name: 'Рося', puff: 0, kind: 'drop', items: [over(-20.5, 14, 1.1), over(-34, 6, 1.1), over(-43, 14, 1.1)], reach: 1.9,
    meet: 'Рося прокинулася біля озера. Привітайся з нею', back: 'Поверни краплі Росі, вона біля озера', find: (n) => `Знайди краплі роси довкола озера: ${n}\u00a0з\u00a03`,
    ask: 'Озеро повернулося! А мої ранкові краплі розкотилися, поки я спала. Без них лотоси не згадають, як цвісти. Пошукаєш?', remind: 'Краплі десь тут, довкола озера. Одна гойдається просто над водою.',
    thanks: 'Усі три! Поглянь на берег: лотоси згадали, що вже ранок.' },
  { name: 'Сплюша', at: over(33, -30, 0), kind: 'feather', items: [{ x: 24.5, z: -13, y: 18.5 }, cap(1), cap(2)], reach: 2.1,
    meet: 'На скелі біля Каменя Вітру прокинулося совеня. Привітайся', back: 'Поверни пір\'їнки Сплюші, вона на скелі', find: (n) => `Дістань пір'їнки Сплюші: ${n}\u00a0з\u00a03. Одна в потоці, дві на грибах`,
    ask: 'Угу! Вітер мене розбудив і забрав три пір\'їнки. Одна кружляє у світлому потоці, дві впали на великі гриби. Мені туди ще не долетіти.', remind: 'Одна пір\'їнка в потоці біля скелі, дві на шапках великих грибів.',
    thanks: 'Тепер я можу літати! Покличу братів і сестер: вони любили сидіти на валунах уздовж стежок.' },
  { name: 'Клен', puff: 3, kind: 'lamp', items: W.HOUSES.map(lamp), reach: 2.6,
    meet: 'Клен чекає на тебе біля хатинок', back: 'Ліхтарики світяться! Скажи про це Кленові', find: (n) => `Заспівай ліхтарикам біля хатинок: ${n}\u00a0з\u00a03`,
    ask: 'Увесь світ прокинувся! Зберімо друзів на свято. Тільки ліхтарики біля хатинок давно не світили. Заспівай їм, вони тебе почують.', remind: 'Ліхтарики стоять біля дверей кожної хатинки.',
    thanks: 'Як світло! Заплющ очі. А тепер розплющ: усі вже тут.' },
];
export const blankChapter = () => ({ q: [0, 0, 0], got: [[], [], []] }); // q: 0 — ще не знайомі, 1 — шукаємо, 2 — допомогли
export function sanitizeChapter(raw) {
  const c = blankChapter(); if (!raw || !Array.isArray(raw.q) || !Array.isArray(raw.got)) return c;
  for (let i = 0; i < 3; i++) { if ([0, 1, 2].includes(raw.q[i])) c.q[i] = raw.q[i]; if (Array.isArray(raw.got[i])) c.got[i] = [...new Set(raw.got[i].filter((k) => [0, 1, 2].includes(k)))]; if (!c.q[i]) c.got[i] = []; if (c.q[i] === 2) c.got[i] = [0, 1, 2]; }
  return c;
}
/** Чи прокинувся мешканець: Рося — після Каменя Води, Сплюша — Вітру, Клен — після фіналу, коли двом іншим уже допомогли. */
export const awake = (S, i) => (i === 2 ? S.finale && S.chapter.q[0] === 2 && S.chapter.q[1] === 2 : S.stones.includes(i));
export const left = (S, i) => [0, 1, 2].filter((k) => !S.chapter.got[i].includes(k));
export const done = (S) => S.chapter.q.every((v) => v === 2);
/** Чиє прохання зараз веде гравця; −1 — веде основна історія. Після третього каменя першим іде Велике Дерево. */
export const active = (S) => (S.stones.length === 3 && !S.finale ? -1 : [0, 1, 2].findIndex((i) => awake(S, i) && S.chapter.q[i] < 2));
/** Найближча незнайдена річ; prev тримаємо, доки інша не стане помітно ближчою. */
export function nearest(S, i, P, prev = -1) { const f = (k) => D(P.x, P.z, FRIENDS[i].items[k]); let b = -1; for (const k of left(S, i)) if (b < 0 || f(k) < f(b)) b = k; return left(S, i).includes(prev) && f(prev) < f(b) + 4 ? prev : b; }
export function goal(S, i) { const F = FRIENDS[i], n = S.chapter.got[i].length; return S.chapter.q[i] === 0 ? F.meet : n < 3 ? F.find(n) : F.back; }
/** Розмова рухає прохання далі. Повертає, що сказати й що сталося. */
export function talk(S, i) {
  const F = FRIENDS[i], c = S.chapter; if (!awake(S, i) || c.q[i] === 2) return null;
  if (c.q[i] === 0) { c.q[i] = 1; return { what: 'ask', text: F.ask }; } if (c.got[i].length < 3) return { what: 'remind', text: F.remind };
  c.q[i] = 2; return { what: 'thanks', text: F.thanks, end: done(S) };
}
/** Що з речей зараз можна взяти або запалити: [мешканець, номер]. */
export function within(S, P, lamps) { for (let i = 0; i < 3; i++) if (S.chapter.q[i] === 1 && (FRIENDS[i].kind === 'lamp') === lamps) for (const k of left(S, i)) { const o = FRIENDS[i].items[k]; if (D(P.x, P.z, o) < FRIENDS[i].reach && Math.abs(P.y + 0.7 - o.y) < 2.2) return [i, k]; } return null; }
export function take(S, i, k) { if (S.chapter.q[i] === 1 && !S.chapter.got[i].includes(k)) S.chapter.got[i].push(k); return S.chapter.got[i].length; }
