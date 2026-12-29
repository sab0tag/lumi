import * as W from './ford-world.js';
import { buildFord } from './ford-view.js';
import { MODELS } from './lush.js';
import { book2State, fordState } from './book2-save.js';

export const ford = {
  id: 'ford',
  W,
  models: MODELS,
  build: buildFord,
  read: book2State,
  beats: 3,
  awake: 3,
  text: {
    first: 'Перейди струмок по каменях до золотого дерева.',
    back: 'Скляний брід чекає. Можеш знову пройти до гаю або почати знову.',
    full: 'Ти вже дістався гаю. Можеш гуляти берегом або почати знову.',
    forget: 'Повернутися на початок броду?',
    end: 'Скляний брід',
    endNote: 'Ти дістався гаю. Можеш дослідити берег або повернутися до долини.',
    head: ['Шлях', 'Стан'],
  },
  create(saved) {
    const S = fordState(saved?.ford ?? saved);
    return {
      S,
      get begun() {
        return S.stage > 0 || S.visits > 1;
      },
      get done() {
        return S.stage >= 1;
      },
      state: () => book2State({ v: 1, ford: S }),
      report() {
        return [['Скляний брід', this.done ? 'Пройдено' : 'У дорозі']];
      },
    };
  },
  reset({ P, rig }) {
    rig.dist = 5.5;
    rig.pitch = 0.19;
    rig.yaw = P.yaw = Math.PI - 0.06;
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
      G.S.stage = 1;
      finish(1);
    }
  },
  rest: () => [],
  vitality: () => 1,
  dawn: () => 0.19,
};
