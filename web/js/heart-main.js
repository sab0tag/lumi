import * as W from './heart-world.js';
import { createHeart, heartState } from './heart.js';
import { buildHeart } from './heart-view.js';
import { runMap } from './map-shell.js';
import { bell } from './audio.js';

document.body.classList.add('heart');
const ending = 'Іскра: «Я згадала! Я — голос Великого Дерева. У моїй пісні тепер є й ти».';
const action = ({ G, P }) =>
  !G.near(P) ? '' : G.done ? 'Заспівати ще раз' : G.S.stage === 6 ? 'Заспівати разом' : 'Додати голос';
await runMap({
  id: 'heart',
  W,
  read: heartState,
  create: createHeart,
  build: buildHeart,
  beats: 3,
  awake: 3,
  text: {
    first: 'Іди до золотого кола. Натисни E або торкнися кнопки співу.',
    back: 'Знайди наступне золоте коло. Іскра покаже шлях.',
    full: 'Книга I завершена. У Серці можна заспівати ще раз.',
    forget: 'Забути пісню Серця?',
    end: 'Кінець Книги I',
    endNote: ending + ' Можеш повернутися до друзів на мапі світу.',
    head: ['Пісня світу', 'Є', 'Усього'],
  },
  goal(X) {
    const { G, P, rig, touch } = X,
      g = G.goal;
    const a = Math.atan2(g.x - P.x, g.z - P.z) - rig.yaw;
    const arrow = Math.cos(a) < -0.6 ? '↓' : Math.sin(a) > 0.36 ? '←' : Math.sin(a) < -0.36 ? '→' : '↑';
    const prefix = G.done ? 'Кінець Книги I' : G.S.stage + '/6';
    return (
      prefix +
      ' · ' +
      (action(X)
        ? (touch ? '' : 'E · ') + action(X)
        : arrow + ' ' + g.name + ' · ' + Math.ceil(Math.hypot(g.x - P.x, g.z - P.z)) + ' м')
    );
  },
  reset({ G, P, rig }) {
    rig.yaw = P.yaw = Math.atan2(G.goal.x - P.x, G.goal.z - P.z);
  },
  look: ({ G }) => G.goal,
  action,
  act(X) {
    const { G, P } = X,
      g = G.goal;
    if (!G.sing(P)) return;
    W.voices.slice(0, G.S.stage).forEach(({ note }, i) => bell(note, 0.12, i * (G.done ? 0.45 : 0.21), 2));
    if (G.done) {
      X.say(X.touch ? 'Іскра: «Я — голос Великого Дерева!»' : ending, 7);
      X.finish(7);
    } else {
      X.say(
        X.touch
          ? 'Далі — ' + G.goal.name + '. Іди за Іскрою.'
          : g.name +
              ' звучить! ' +
              (G.S.stage === 6 ? 'Неси пісню до стовпа світла.' : 'Далі — ' + G.goal.name + '. Іди за Іскрою.'),
        4,
      );
      X.aim({ ...G.goal, y: G.goal.y + 1.5 }, 1.8);
    }
    X.persist();
  },
  step() {},
  rest: () => [],
  vitality: (G) => G.S.stage / 7,
  dawn: (G) => [0.1, 0.47, 0.89, 1, 0.72, 0.35, 0.06, 1][G.S.stage],
});
