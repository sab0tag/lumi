// П'ята мапа: Архіпелаг вітрів. Правила — у isles.js, вигляд — у isles-view.js, решта — спільна обв'язка map-shell.js.
import { ISLES } from './mission.js';
import * as W from './isles-world.js';
import { createIsles, islesState } from './isles.js';
import { buildIsles } from './isles-view.js';
import { runMap } from './map-shell.js';
import { withKits } from './lush.js';
import { VALE } from './lighting.js';
import * as A from './audio.js';
const touch = matchMedia('(pointer: coarse)').matches, HOLD = touch ? 'кнопку стрибка' : 'пробіл', DIVE = touch ? 'потягни кнопку стрибка вниз' : 'разом із пробілом натисни Shift';
const NOTES = [[62, 66, 69], [62, 69, 74], [66, 74, 78], [62, 66, 69, 74, 78, 81]];
const HINT = { ribbon: `Розбіжися, стрибни й тримай ${HOLD}: стрічка вітру понесе`, draft: `Стань у потік і тримай ${HOLD}: він підніме`, glide: 'Лети до вітряка: крила тримають', dive: `Пірнай крізь кільця: ${DIVE}`, arch: 'Лети крізь арку' };
/** Повільно повертає камеру до цілі, доки гравець стоїть або піднімається в потоці; власний огляд має перевагу. У потоці — трохи збоку, щоб зайчик не заступав цілі. */
let gaze = 0, hand = 0; const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
document.getElementById('view').addEventListener('pointermove', (e) => { if (e.buttons && (e.pointerType !== 'touch' || e.clientX > innerWidth * 0.45)) hand = 3; });
function look(X, dt) { const { P, G, rig } = X; hand -= dt; gaze -= dt; const up = P.inDraft && !P.grounded; if (hand > 0 || (!up && (gaze <= 0 || Math.hypot(P.vx, P.vz) > 2))) return; const g = up ? target(G) : G.guide(P); if (g) rig.yaw += wrap(Math.atan2(g.x - P.x, g.z - P.z) + (up ? 0.16 : 0) - rig.yaw) * (1 - Math.exp(-(up ? 2.6 : 1.6) * dt)); }
const target = (G) => { const n = G.next; return n < 0 ? null : n < 3 ? W.MILLS[n] : W.ARCH; };
function react(X, e) {
  const { P, G, view, say, once, after } = X;
  const persist = () => {
    if (!X.persist()) say('Не вдалося зберегти гру. Спробую ще раз за мить.', 5);
  };
  if (e.kind === 'feather' || e.kind === 'memory') {
    view.ring(e.x, e.y + 0.1, e.z, 4);
    if (e.kind === 'memory') { A.sfx.memory(); say(e.title + '. ' + e.text, 10); }
    else A.sfx.orb(e.k);
    persist();
  }
  if (e.kind === 'full') { A.sfx.memory(); view.ring(P.x, P.y, P.z, 10); }
  if (e.kind === 'wake') { const m = W.MILLS[e.k], n = NOTES[e.k]; A.sfx.bloom(n); say(e.friend.name + ' — ' + e.friend.reply + (G.next === 3 ? ' Арка відкрита!' : ''), 5); view.ring(m.x, m.y + 0.6, m.z, 26); after(0.4, () => view.ring(m.x, m.hub, m.z, 14)); persist(); gaze = 5; if (G.next === 3) after(1.6, () => X.aim(W.ARCH, 2)); }
  if (e.kind === 'ring') { view.flash(e.k); A.bell(74 + e.k * 4, 0.2, 0, 1.4); A.bell(86 + e.k * 4, 0.07, 0.05, 1); if (e.fresh) persist(); }
  if (e.kind === 'ride') { A.spirit(62); A.bell(69, 0.1, 0.12); if (G.next === 2 && e.u === 'step') say(`Угорі зазирни вниз: там кільця. ${DIVE[0].toUpperCase() + DIVE.slice(1)}`, 6); else once('ride', `Тримай ${HOLD}: потік підніме високо-високо`, 5); }
  if (e.kind === 'rush') { A.bell(81, 0.12, 0, 0.8); A.bell(88, 0.08, 0.08, 0.8); once('rush', 'Ось це швидкість! Тепер вирівняйся — і злетиш угору', 4); }
  if (e.kind === 'slow') { A.miss(66); say('Крила вітряка лиш гойднулися. Пірни з потоку: вітер буде сильніший', 5); }
  if (e.kind === 'lift') { A.rustle(1); view.ring(P.x, P.y - 0.3, P.z, 4); }
  if (e.kind === 'caught') { A.sfx.caught(); view.puff(P); X.rig.yaw = P.yaw; X.rig.cut = true; once('caught', 'Хмаринка впіймала! Спробуй ще, вона завжди поруч', 4); }
  if (e.kind === 'land') { view.ring(P.x, P.y + 0.1, P.z, 5); persist(); if (G.next >= 0) gaze = 3; }
  if (e.kind === 'arch') { NOTES[3].forEach((m, i) => A.bell(m, 0.16, i * 0.09, 3)); view.ring(P.x, P.y, P.z, 18); if (e.fresh) { A.sfx.bloom(NOTES[3].slice(1, 5)); say('Сплюша — Чуєш? Арка співає! Летімо додому!', 7); persist(); } }
  if (e.kind === 'end') { say('Тепер стрічки вітру з\'єднують усі острови', 6); X.finish(7); }
}
let blown = 0;
await runMap({
  id: 'isles', W, beats: 3, read: islesState, create: createIsles, build: buildIsles, models: withKits('homes', 'beasts'), day: VALE,
  text: { first: 'Троє друзів чекають на вітер. Лети до першого вітряка!', back: 'Острови пам\'ятають тебе. Вітряки, що крутяться, не зупинилися.', full: 'Стрічки вітру несуть куди завгодно. Літай!', forget: 'Справді забути острови?', end: 'Вітер повернувся', endNote: 'Усі острови з\'єднано. Нижче — для дорослого, який спостерігав.', head: ['Місце', 'Секунд', 'Потоків', 'Ловила хмарка'] },
  goal({ G, P }) {
    const counts = ISLES.extra.map((r) => r.label + ' ' + r.have(G.S) + '/' + r.need).join(' · ');
    const request = G.request ? G.request.name + ' — ' + G.request.ask + ' ' : '';
    return request + (G.S.full ? 'Усе знайдено' : hint(G, P)) + ' · Друзі ' + G.mills + '/3 · ' + counts;
  },
  reset({ P, G, rig }) { gaze = 0; blown = 0; const g = G.guide(P); if (g && g.kind !== 'draft') P.yaw = Math.atan2(g.x - P.x, g.z - P.z); rig.yaw = P.yaw; rig.pitch = 0.16; },
  step(X, dt) { for (const e of X.G.step(X.P, dt)) react(X, e); look(X, dt); if (X.G.wind === 'ribbon') { if ((blown -= dt) <= 0) { blown = 0.7; A.bell([74, 78, 81, 86][(X.t * 1.4 | 0) % 4], 0.045, 0, 1.6); } } else blown = 0; },
  look: ({ G, P }) => G.guide(P), dawn: (G) => (G.done ? 0.72 : 0.93 - G.mills * 0.05), vitality: (G) => G.mills / 4 + (G.done ? 0.25 : 0),
  rest: (G) => [{ x: W.HOME.x, z: W.HOME.z, to: G.done ? 420 : 30, sec: G.done ? 9 : 1 }, ...W.MILLS.map((m, i) => ({ x: m.isle.x, z: m.isle.z, to: G.S.mills[i] ? 34 : 0, sec: 4 }))],
});

function hint(G, P) { const g = G.guide(P); if (!g) return 'Острови з\'єднано. Лети куди хочеш'; if (g.kind === 'dive' && G.S.rings.every(Boolean)) return HINT.glide; return G.next === 3 && g.kind === 'draft' ? `Потік до арки: тримай ${HOLD}` : HINT[g.kind]; }
