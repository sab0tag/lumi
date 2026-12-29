import * as W from './ford-world.js';
import { buildFord } from './ford-view.js';
import { MODELS } from './lush.js';

export const ford = {
  id: 'ford',
  W,
  models: MODELS,
  build: buildFord,
  beats: 3,
  awake: 3,
  text: {
    first: 'Перейди струмок по каменях до золотого дерева.',
    forget: 'Повернутися на початок броду?',
    end: 'Скляний брід',
    endNote: 'Ти дістався гаю. Можеш дослідити берег або повернутися до долини.',
    head: ['Шлях', 'Стан'],
  },
  create: () => ({
    done: false,
    report() {
      return [['Скляний брід', this.done ? 'Пройдено' : 'У дорозі']];
    },
  }),
  reset({ P, rig }) {
    rig.dist = 5.5;
    rig.pitch = 0.10;
    rig.yaw = P.yaw = Math.PI - 0.04;
  },
  goal({ G, P }) {
    if (G.done) return 'Скляний брід · Гай';
    const target = P.z > 8 ? W.STONES[0] : P.z > -5 ? W.STONES[7] : W.TREE;
    return (
      (target === W.TREE ? 'До золотого дерева' : 'До каменів') +
      ' · ' +
      Math.ceil(Math.hypot(P.x - target.x, P.z - target.z)) +
      ' м'
    );
  },
  step({ G, P, finish }) {
    if (!G.done && P.grounded && Math.hypot(P.x - W.TREE.x, P.z - W.TREE.z) < 4) {
      G.done = true;
      finish(1);
    }
  },
  rest: () => [],
  vitality: () => 1,
  dawn: () => 0.19,
};
