import * as W from './ford-world.js';
import { buildFord } from './ford-view.js';
import { MODELS } from './lush.js';
import { book2State, fordState } from './book2-save.js';
import { allSent, confirmPulse, isPulse, nearTree, selectPulse, sentCount } from './ford-pulse.js';
import { bell, miss } from './audio.js';

// Fixed indices match the three saved notes. Decorative only.
const BEDS = [-1, 0, 1].map(side => ({
  x: W.TREE.x + side * 1.85, z: W.TREE.z - (side ? 0 : 1.35),
}));
const PULSE_NOTES = [69, 74, 78];
const TEXT = {
  first: 'Перейди струмок по каменях до золотого дерева.',
  back: (G) =>
    G.S.stage === 1
      ? `Шлях пройдено. Лишилося імпульсів: ${3 - sentCount(G.S.pulses)}. Повернися до золотого дерева, обери імпульс і надішли його.`
      : 'Скляний брід чекає. Можеш знову пройти до гаю або почати знову.',
  full: 'Дерево прокинулося! Скляний брід пройдено. Можеш гуляти берегом або почати знову.',
  pulse: 'Золоте дерево чекає на імпульси. Обери 1, 2 або 3 і надішли біля дерева.',
  forget: (G) =>
    sentCount(G.S.pulses) > 0
      ? 'Почати знову? Уже надіслані імпульси зникнуть.'
      : 'Повернутися на початок броду?',
  end: 'Скляний брід',
  endNote:
    'Дерево прокинулося! Три імпульси надіслано. Можеш дослідити берег або повернутися до долини.',
  head: ['Шлях', 'Стан'],
};

export const ford = {
  id: 'ford',
  W,
  models: MODELS,
  build: buildFord,
  read: book2State,
  beats: 3,
  awake: 3,
  text: TEXT,
  create(saved) {
    const S = fordState(saved?.ford ?? saved);
    return {
      S,
      selected: -1,
      confirming: false,
      atTree: false,
      get begun() {
        return S.stage > 0 || S.visits > 1;
      },
      get done() {
        return S.stage >= 2;
      },
      get pulseDone() {
        return allSent(S.pulses);
      },
      near(P) {
        return nearTree(P, W.TREE);
      },
      select(index) {
        if (S.stage !== 1 || allSent(S.pulses)) return false;
        const next = selectPulse(this.selected, index, S.pulses);
        this.selected = next;
        return next === index && isPulse(index);
      },
      state: () => book2State({ v: 2, ford: S }),
      stateWith(next) {
        return book2State({ v: 2, ford: { ...S, stage: next.stage, pulses: next.pulses } });
      },
      report() {
        const n = sentCount(S.pulses);
        return [['Скляний брід', this.done ? 'Пройдено' : S.stage === 1 ? `Імпульси ${n}/3` : 'У дорозі']];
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
    if (G.S.stage === 1) return 'Скляний брід · Імпульси ' + sentCount(G.S.pulses) + '/3';
    const target = P.z > 8 ? W.STONES[0] : P.z > -5 ? W.STONES[7] : W.TREE;
    return (
      (target === W.TREE ? 'До золотого дерева' : 'До каменів') +
      ' · ' +
      Math.ceil(Math.hypot(P.x - target.x, P.z - target.z)) +
      ' м'
    );
  },
  step(X) {
    const { G, P } = X,
      near = G.near(P);
    if (near !== G.atTree) {
      G.atTree = near;
      if (!near && G.selected !== -1) G.selected = -1;
      X.hud?.();
    }
    if (G.S.stage === 0 && near) {
      G.S.stage = 1;
      G.selected = -1;
      X.hud?.();
      bell(69, 0.1, 0, 1.6);
      X.status?.(TEXT.pulse);
      X.persist();
    }
  },
  action({ G, P }) {
    if (G.S.stage !== 1 || G.pulseDone || !G.near(P)) return '';
    return isPulse(G.selected) && G.S.pulses[G.selected] === false
      ? `Надіслати імпульс ${G.selected + 1}`
      : 'Обери імпульс';
  },
  async act(X) {
    const { G, P } = X;
    if (G.confirming) return;
    const near = G.near(P),
      index = G.selected,
      result = confirmPulse(G.S.stage, G.S.pulses, index, near);
    if (!result) {
      if (G.S.stage === 1 && near) {
        if (!isPulse(index)) {
          X.say('Спершу обери імпульс 1, 2 або 3', 4);
        } else if (G.S.pulses[index] === true) {
          X.say('Цей імпульс уже надіслано', 4);
        }
        miss(69);
      }
      return;
    }
    const scene = G;
    scene.confirming = true;
    try {
      const ok = await X.store(scene.stateWith(result), 'Не вдалося зберегти. Спробуй ще раз.', () => {
        if (X.G !== scene) return;
        scene.S.stage = result.stage;
        scene.S.pulses = result.pulses;
        scene.selected = -1;
      });
      // Поки тривав запис, гру могли скинути або змінити сцену: стара обіцянка не має права її чіпати.
      if (X.G !== scene) return;
      if (!ok) {
        const message = X.stale()
          ? 'Гру змінено в іншій вкладці. Завантаж останню версію.'
          : 'Не вдалося зберегти. Спробуй ще раз.';
        X.say(message, 10);
        X.hud?.(); // вибір і невідправлений імпульс лишаються, можна повторити
        return;
      }
      // Якщо гра вже виходить (наприклад, додому), стан закомічено й збережеться у X.persist(), але без святкування.
      if (X.leaving) return;
      X.hud?.();
      if (!X.calm) X.view?.lush?.shake?.(W.TREES[0]);
      if (result.stage === 2) {
        [69, 74, 78].forEach((m, k) => bell(m, 0.12, 0.12 * k, 2.4));
        X.say('Дерево прокинулося!', 9);
        X.finish(4);
      } else {
        bell(PULSE_NOTES[index], 0.16, 0, 1.8);
        const message = `Імпульс ${index + 1} надіслано! Лишилося ${3 - result.count}`;
        X.say(message, 5);
      }
    } finally {
      scene.confirming = false;
    }
  },
  rest: (G) => BEDS.map((bed, i) => ({ ...bed, to: G.S.pulses[i] ? 1 : 0, sec: 0.65 })),
  vitality: () => 1,
  dawn: () => 0.19,
};
