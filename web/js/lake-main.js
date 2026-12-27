// Третя мапа: Озеро спогадів. Правила — у lake.js, вигляд — у lake-view.js, решта — спільна обв'язка map-shell.js.
import * as W from './lake-world.js';
import { createLake, lakeState, canNest } from './lake.js';
import { buildLake } from './lake-view.js';
import { runMap } from './map-shell.js';
import { MODELS } from './lush.js';
import { VALE } from './lighting.js';
import * as A from './audio.js';
import * as Save from './save.js';
const HELLO = ['Камені порожні. А у воді? Поглянь на відображення.', 'На березі мушлі немає, а у воді є! Запам\'ятай, що росте поруч.', 'Зірочка живе лише у воді. Стань на камінь і постій тихо.'];
const THANKS = ['Пляшечка зі світлом знову справжня!', 'Мушля повернулася на берег!', 'Зірочка знову світить над водою!'], NOTES = [[62, 66, 69], [66, 69, 74], [69, 74, 78]], SCALE = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86, 88, 90];
const TINT = ['#ffd45e', '#ff9ec4', '#ffeeb0'];
function react(X, e) {
  const { G, view, say, once } = X;
  if (e.kind === 'zone') { const p = G.where(e.g); once('z' + e.g, HELLO[e.g], 7); if (e.g !== 1) X.aim({ x: p.x, y: 1.6, z: p.z }, 2.5); }
  if (e.kind === 'move' && G.zone === 2) A.from(X.hear(G.star).pan, () => A.bell(86, 0.05, 0, 1.2));
  if (e.kind === 'come') { A.bell(81, 0.14); A.bell(88, 0.08, 0.12); view.ring(G.star.x, 0.5, G.star.z, TINT[2], 3); once('come', 'Вона поруч, у воді. Поклич!', 5); }
  if (e.kind === 'plank') { A.bell(SCALE[e.k], 0.2, 0, 2.4); view.ring(0, 0.03, W.BRIDGE.z0 - (e.k + 0.5) * 2.07, '#ffe9b8', 5); }
  if (e.kind === 'done') { A.sfx.bloom([62, 66, 69, 74, 78]); say('Арка і її відображення стали одним колом. Озеро все згадало!', 7); for (let i = 0; i < 4; i++) X.after(i * 0.5, () => view.ring(0, 0.03, 0, i % 2 ? '#ff9ec4' : '#bfe9ff', 26, 3.2)); show = { dist: X.rig.dist, yaw: Math.PI + 0.55, t: 6 }; X.persist(); X.finish(9); }
  if (e.kind === 'shell') { view.shell(e.i); A.sfx.orb(e.i); view.ring(e.x, e.y + 0.3, e.z, '#ff9ec4', 2.6, 1.2); X.persist(); }
  if (e.kind === 'memory') { view.memory(e.i); A.sfx.memory(); view.ring(e.x, e.y + 0.3, e.z, '#c9b0ff', 2.8, 1.4); say(`${e.title}. ${e.text}`, 9); X.persist(); }
  if (e.kind === 'full') { A.sfx.memory(); view.ring(0, 0.3, 0, '#ffe9b8', 8, 2.6); say('Усе знайдено.', 6); X.persist(); }
}
let splash = 0, show = null, nest = Save.loadLakeNest();
await runMap({
  id: 'lake', W, beats: 1, read: lakeState, create: createLake, build: buildLake, models: MODELS, day: { ...VALE, high: 0.3 },
  text: { first: 'Озеро пам\'ятає те, чого вже немає на березі. Поглянь у воду.', back: 'Озеро пам\'ятає тебе. Знайдене вже на арці.', full: 'Озеро все згадало. Гуляй, де хочеш.', forget: 'Справді забути озеро?', end: 'Озеро згадало', endNote: 'Усі три речі вдома. Нижче — для дорослого, який спостерігав.', head: ['Річ', 'Секунд', 'Порожній камінь', 'Підказок'] },
  goal({ G }) { const n = G.next, shells = G.shells.filter(Boolean).length, mems = G.memories.filter(Boolean).length, tail = G.full ? ' Усе знайдено.' : (shells || mems) ? ` Мушлі: ${shells} з ${W.SHELLS.length}. Спогади: ${mems} з ${W.MEMORIES.length}.` : ''; if (n < 0) return (nest ? 'Гніздо лишилося тут назавжди. Гуляй, де хочеш.' : 'Знайди тиху траву на березі й звий тут гніздо.') + tail; if (n === 3) return 'Міст справжній. Іди до арки'; return `${G.zone < 0 ? 'Шукай у воді те, чого немає на березі.' : ['Під яким каменем пляшечка?', 'Де на березі місце мушлі?', 'Стань на камінь і постій тихо.'][G.zone]} Знайдено:\u00a0${G.found}\u00a0з\u00a03`; },
  reset(X) { splash = 0; X.view.reset(X.G); X.view.nest(nest); if (show) X.rig.dist = show.dist; show = null; },
  step(X, dt, events) {
    const { P, G, view, rig, once } = X;
    const changes = G.step(P, dt);
    for (const e of changes) {
      // Позначка вже збережена з останньою знахідкою. Дати дочитати репліку до кінця.
      if (e.kind === 'full') X.after(changes.some((c) => c.kind === 'done') ? 7 : 9, () => react(X, e));
      else react(X, e);
    }
    const wet = P.grounded && P.y < -0.02, sp = Math.hypot(P.vx, P.vz); splash -= dt; if (wet && sp > 1.5 && splash <= 0) { splash = 0.34; view.ring(P.x, 0.03, P.z, '#ffffff', 1.9, 1.1); } if (events.includes('land') && P.y < 0) A.sfx.splash();
    if (W.onDais(P) && !G.open) once('early', 'Арка чекає на три речі, які пам\'ятає вода.', 5);
    // фінал: камера відходить убік, щоб було видно все коло, арку й відображення; пішов далі — повертається
    if (show && Math.hypot(P.x, P.z) > 3) { rig.dist = show.dist; show = null; } if (show && show.t > 0) { show.t -= dt; const k = 1 - Math.exp(-1.4 * dt); rig.dist += (12.5 - rig.dist) * k; rig.pitch += (0.14 - rig.pitch) * k; rig.yaw += Math.atan2(Math.sin(show.yaw - rig.yaw), Math.cos(show.yaw - rig.yaw)) * k; }
  },
  action: ({ G, P }) => (canNest(G.done, P.surf, P.grounded, !!nest) ? 'Звити гніздо' : G.stone ? 'Покликати' : ''),
  async act(X) {
    const { G, view, say, once, P } = X;
    if (canNest(G.done, P.surf, P.grounded, !!nest)) {
      // На межі трави навіть округлення до сотих може перенести гніздо на стежку.
      const pos = [P.x, P.z];
      if (await X.nest(pos)) { nest = pos; view.nest(nest); A.sfx.bloom([62, 67, 71]); say('Тут назавжди лишиться гніздо.', 6); }
      else say('Не вдалося зберегти гніздо. Спробуй ще раз.', 5);
      return;
    }
    const e = G.call(); if (!e) return; view.ring(e.x, e.y + 0.05, e.z, e.how === 'got' ? TINT[e.g] : '#ffffff', e.how === 'got' ? 9 : 3);
    if (e.how === 'got') { view.rise(e.g, e.g === 2 ? { ...G.star, y: e.y + 0.6 } : e); A.sfx.splash(); A.sfx.bloom(NOTES[e.g]); X.aim({ x: e.x, y: e.y + 2, z: e.z }, 3); say(THANKS[e.g], 5); if (e.open) X.after(5, () => { say('Вода повернула міст. Він веде до арки.', 7); A.sfx.memory(); X.aim({ x: 0, y: 2, z: 27 }, 4); }); }
    if (e.how === 'empty') { A.miss(66); say(e.g ? 'Тут мушлі немає. Глянь з води ще раз: що росте біля неї?' : 'Під цим каменем порожньо. Поглянь у воду поруч.', 4); }
    if (e.how === 'wait') { A.miss(74); once('wait', 'Зірочка ще пливе. Постій тихо, вона почує.', 4); } X.persist();
  },
  look: ({ G }) => (G.next < 0 ? null : G.next === 3 ? { x: 0, z: 0 } : G.where(G.next)), dawn: (G) => (G.done ? 1 : 0.86 + G.found * 0.04), vitality: (G) => G.found / 4 + (G.done ? 0.25 : 0),
  rest: (G) => [...W.LOST.map((l, i) => ({ x: l.eye.x, z: l.eye.z, to: G.got[i] ? 24 : 0, sec: 4 })), { x: 0, z: 0, to: G.done ? 80 : 0, sec: 8 }],
});
