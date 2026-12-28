import * as W from './night-world.js';
import { createNight, nightState } from './night.js';
import { buildNight } from './night-view.js';
import { runMap } from './map-shell.js';
import { MODELS } from './lush.js';
import { bell } from './audio.js';

const hints = [
  'Підійди до Ковша',
  'Засвіти Корону кроками',
  'Підійди до Лебедя',
  'Пробуди місячне дерево',
  'Покажи кажаняті безпечний шлях',
  'Допоможи лисичці знайти квіти',
  'Заколиши совенят',
  'Ніч сяє! Гуляй або повертайся до брами',
];
const actions = ['Торкнутися коріння', 'Освітити шлях', 'Розкрити квіти', 'Заспівати'];
const replies = [
  'Ківш зачерпнув місячного світла!',
  'Корона виблискує. Бачиш крила попереду?',
  'Лебідь розправив крила. Світла вистачить для дерева!',
  'Ми загасили ліхтарі, щоб побачити зорі. Понеси моє сяйво друзям.',
  'Кажаня: «Уже бачу стежку! Полечу з тобою».',
  'Лисичка: «Ось вони, мої нічні квіти!»',
  'Тихо-тихо… Совенята заснули, а долина танцює.',
];
function advance(X, action) {
  const { G, P } = X;
  if (!G.advance(P, action)) return;
  X.say(replies[G.S.stage - 1] + (G.full ? ' Усе знайдено!' : ''), 5);
  X.persist();
  [62, 69, 74].forEach((n, i) => bell(n, 0.1, i * 0.16, 2));
  if (G.done) X.finish(10);
}
await runMap({
  id: 'night',
  W,
  read: nightState,
  create: createNight,
  build: buildNight,
  models: MODELS,
  text: {
    first: 'Іди стежкою до сузір’я. Ти сам світишся!',
    back: 'Попереду світиться коло. Іди до нього.',
    full: 'Друзі зберегли твоє сяйво.',
    forget: 'Забути тиху ніч?',
    end: 'Свято тихої ночі',
    endNote: 'Зорі танцюють для тебе. Можна лишитися ще.',
    head: ['У долині', 'Є', 'Усього'],
  },
  goal({ G, P, rig }) {
    const g = G.goal;
    if (!g) return G.full ? 'Усе знайдено! ' + hints[7] : 'Шукай зорі й спогади обабіч стежки';
    const d = Math.hypot(P.x - g.x, P.z - g.z);
    const a = Math.atan2(g.x - P.x, g.z - P.z) - rig.yaw;
    const arrow = Math.cos(a) < -0.6 ? '↓' : Math.sin(a) > 0.36 ? '←' : Math.sin(a) < -0.36 ? '→' : '↑';
    return G.near(P)
      ? (actions[G.S.stage - 3] ?? hints[G.S.stage])
      : arrow + ' ' + hints[G.S.stage] + ' · ' + Math.ceil(d) + '\u00a0м';
  },
  reset({ P, G, rig }) {
    if (G.goal && P.z !== W.SPAWN.z) rig.yaw = P.yaw = Math.atan2(G.goal.x - P.x, G.goal.z - P.z);
  },
  step(X) {
    advance(X, false);
    const find = X.G.collect(X.P);
    if (!find) return;
    const { item, count, total } = find;
    const label = item.title ? 'Спогад «' + item.title + '» у книзі' : 'Зорі';
    X.say(label + ' · ' + count + '/' + total + (X.G.full ? ' · Усе знайдено!' : ''), 3);
    bell(item.title ? 81 : 74, 0.08, 0, 1);
    X.persist();
  },
  look: ({ G }) => G.goal,
  action: ({ G, P }) => (G.near(P) ? (actions[G.S.stage - 3] ?? '') : ''),
  act: (X) => advance(X, true),
  dawn: (G) => (G.done ? 0.19 : 0.05),
  vitality: (G) => G.S.stage / 7,
  rest: () => [],
});
