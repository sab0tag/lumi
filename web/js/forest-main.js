// Друга мапа: Ліс забутих голосів. Правила пісень — у forest.js, вигляд — у forest-view.js, решта — спільна обв'язка map-shell.js.
import * as W from './forest-world.js';
import { createForest, forestState } from './forest.js';
import { buildForest, NOTE } from './forest-view.js';
import { runMap } from './map-shell.js';
import { withKits } from './lush.js';
import { VALE } from './lighting.js';
import * as A from './audio.js';
const HELLO = [
  'Пташка: «Я загубила ноту. Пройди по пеньках за вогниками й поверни мою пісню!»',
  'Їжачок: «Вистукай лапками мій ритм на пеньках. Стеж за вогниками!»',
  'Олень: «Зіграй мені луну на пеньках. Спершу слухай, які ноти звучать!»',
  'Усі голоси повернулися. Заграй із Деревом велику пісню.',
];
const THANKS = [
  'Пташка: «Дякую! Я знову співаю, а дерева мені підспівують!»',
  'Їжачок: «Тук-тук! Дякую, я згадав свій ритм!»',
  'Олень: «Чуєш? Мій голос знову лунає в лісі. Дякую!»',
  'Ліс співає хором.',
];
const bell = (note, g = 0.2, d = 2.2) => { A.bell(note, g, 0, d); A.bell(note + 12, g * 0.3, 0.02, d); };
const VOICE = [(m, g) => { A.bell(m + 12, g, 0, 0.7); A.bell(m + 24, g * 0.35, 0.05, 0.4); }, (m, g) => { A.bell(m, g, 0, 1.2); A.bell(m - 12, g * 0.6, 0, 0.3); }, (m, g) => { A.spirit(m); A.bell(m, g * 0.6, 0, 2.4); }, (m, g) => { A.bell(m - 12, g, 0, 3); A.bell(m, g * 0.8, 0.02, 3); }];
/** Подія лісу → звук і видимий знак: усе, що чути, також видно. */
function react(X, e) {
  const { P, G: F, view, after, once, say } = X;
  if (e.kind === 'bell' || e.kind === 'memory') {
    const memory = e.kind === 'memory';
    if (memory) A.sfx.memory(); else bell([74, 78, 81][e.i % 3]);
    view.ring(e.x, e.y + 0.65, e.z, memory ? '#dcbaff' : '#ffe490', 2.6);
    if (memory) say(`${e.title}. ${e.text}`, 10);
    if (!X.persist()) say((memory ? e.title + '. ' + e.text + ' ' : '') + 'Не вдалося зберегти гру. Відкрий меню, щоб спробувати ще раз.', 12);
    return;
  }
  const G = W.GLADES[e.g], s = W.SINGERS[e.g], h = X.hear(s), stump = (g, k) => view.stumps.find((q) => q.g === g && q.k === k);
  if (e.kind === 'call') { A.from(h.pan, () => VOICE[e.g](G.notes[G.song[0]], h.gain)); after(0.45, () => A.from(h.pan, () => VOICE[e.g](G.notes[G.song[1]], h.gain * 0.85))); view.ring(s.x, s.y, s.z, '#fff3c4', 14); view.hop(e.g); }
  if (e.kind === 'sing') { const n = G.notes[e.note]; if (e.g === 3) once('organ', HELLO[3], 7); A.from(h.pan * 0.6, () => VOICE[e.g](n, 0.2)); view.hop(e.g); view.ring(s.x, s.y, s.z, e.lit ? NOTE[n] : '#fff3c4', 5); if (e.lit) { const q = stump(e.g, e.note); view.flash(q, 0.75); X.aim({ x: q.x, y: q.y + 1.1, z: q.z }); } }

  if (e.kind === 'miss') { A.miss(view.stumps[e.at].note); once('miss', 'Це інша нота. Послухай ще раз, поспішати нікуди.', 4); }
  if (e.kind === 'press') {
    const q = view.stumps[e.at]; view.flash(q, 1); view.ring(q.x, q.y + 0.4, q.z, NOTE[q.note], 2.6); bell(q.note, e.how === 'free' ? 0.12 : 0.24); if (e.how === 'ok' || e.how === 'done') view.hop(e.g);
    if (e.how === 'done') { A.sfx.bloom(G.notes); say(THANKS[e.g], 5); G.song.forEach((k, i) => after(1.2 + i * 0.3, () => { const u = stump(e.g, k); view.flash(u, 1); bell(u.note, 0.14); })); if (e.g === 3) X.finish(9); }
  }
  if ((e.how === 'ok' || e.how === 'done' || e.kind === 'miss') && !X.persist()) {
    say('Не вдалося зберегти пісню. Відкрий меню, щоб спробувати ще раз.', 12);
  }
}
/** Ожилі дерева відгукуються, коли повз них пробігають. */
const rung = new Map();
function chime(X, dt) { const { P, G: F, view } = X; for (const [k, v] of rung) if (v > dt) rung.set(k, v - dt); else rung.delete(k); if (Math.hypot(P.vx, P.vz) < 2) return; for (const q of W.TREES) { if (rung.has(q) || F.E[q.g].state !== 'done' || Math.hypot(q.x - P.x, q.z - P.z) > 2.6 || P.y > q.y + 4) continue; rung.set(q, 3); view.shake(q); const N = W.GLADES[q.g].notes; A.from(X.hear(q).pan, () => VOICE[q.g](N[(q.k + W.TREES.indexOf(q)) % N.length], 0.1)); } }
const listening = (F) => F.active >= 0;
await runMap({
  id: 'forest', W, beats: 1, read: forestState, create: createForest, build: buildForest, models: withKits('beasts'), day: VALE,
  text: { first: 'Тихо… Хтось кличе. Йди туди, звідки чути голос.', back: 'Ліс пам\'ятає тебе. Знайдені ноти нікуди не поділися.', full: 'Ліс пам\'ятає твою пісню.', forget: 'Справді забути ліс?', end: 'Ліс співає', endNote: 'Усі голоси вдома. Нижче — для дорослого, який спостерігав.', head: ['Пісня', 'Секунд', 'Не та нота', 'Прослухано'] },
  goal(X) {
    const F = X.G, goal = this.storyGoal(X);
    if (F.full || listening(F)) return goal;
    return goal + ` · Дзвіночки: ${F.bells.filter(Boolean).length} з ${W.BELLS.length} · Спогади: ${F.memories.filter(Boolean).length} з ${W.MEMORIES.length}`;
  },
  storyGoal({ G: F }) {
    const n = F.next;
    if (n < 0) return F.full ? 'Ліс співає. Усе знайдено!' : 'Ліс співає. Шукай дзвіночки й кристали спогадів.';
    if (listening(F)) {
      const i = F.active, e = F.E[i];
      return W.GLADES[i].name + ' · ' + (e.state === 'sing' ? 'Слухай' : 'Повтори лапками') + ' · ' + e.k + ' з ' + e.song.length;
    }
    if (n === 3) return 'Усі голоси вдома. Іди до великого Дерева';
    return `Прислухайся: хто кличе? Голосів удома: ${F.voices} з 3`;
  },
  reset() { rung.clear(); },
  step(X, dt) {
    const before = X.G.active;
    const events = X.G.step(X.P, dt, W.STUMPS);
    const i = X.G.active;
    if (i >= 0 && i < 3 && i !== before) X.say(HELLO[i], 8);
    for (const e of events) react(X, e);
    chime(X, dt);
  },
  look: ({ G: F }) => (F.next >= 0 ? W.SINGERS[F.next] : null), quiet: listening, dawn: (F) => (F.next < 0 ? 1 : 0.88 + F.voices * 0.035), vitality: (F) => F.voices / 4 + (F.next < 0 ? 0.25 : 0),
  rest: (F) => W.GLADES.map((g, i) => ({ x: g.x, z: g.z, to: F.E[i].state === 'done' ? (g.organ ? 90 : 26) : 0, sec: g.organ ? 8 : 4 })),
});
