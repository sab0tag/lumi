import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayer, stepPlayer } from '../web/js/player.js';

const SOLID = { x: 0, z: 0, r: 0.3, y0: -2, top: 4 };
const W = {
  SPAWN: { x: 0, z: 10 },
  POND: { x: -999, z: -999, r: 1, level: -1, now: -4 },
  UPDRAFTS: [],
  SOLIDS: [SOLID],
  groundAt: () => ({ h: 0, kind: 'grass' }),
  surfaceAt: () => 'grass',
};
const input = (z = -1, hold = true) => ({ x: 0, z, jump: false, hold, sprint: false, dive: false });
function flying(dt, speed = 21) {
  const p = createPlayer(W);
  Object.assign(p, {
    x: 0, z: 0.9, y: 1.5, vx: 0, vy: 0, vz: -speed, yaw: Math.PI,
    grounded: false, gliding: true, wasGliding: true, air: 21, airT: 1,
  });
  stepPlayer(p, input(), dt, 0, W);
  return p;
}

test('політ: швидкий герой не проходить крізь тонкий стовбур на низькому FPS', () => {
  for (const dt of [1 / 60, 1 / 30, 0.05, 0.1]) {
    const p = flying(dt);
    assert.ok(p.z >= SOLID.r + 0.42 - 1e-6, `dt=${dt.toFixed(4)}: героя виштовхнуло на протилежний бік (${p.z})`);
    assert.ok(p.z > 0, `dt=${dt.toFixed(4)}: герой пройшов крізь стовбур`);
  }
});

test('політ: довгий крок не тунелює під різними кутами', () => {
  for (const angle of [0, 0.4, 1.1, 2.2, 3.5, 5.4]) {
    const p = createPlayer(W), sx = Math.sin(angle), sz = Math.cos(angle), r = SOLID.r + 0.42;
    Object.assign(p, {
      x: sx * 1.4, z: sz * 1.4, y: 1.5, vx: -sx * 21, vy: 0, vz: -sz * 21,
      yaw: Math.atan2(-sx, -sz), grounded: false, gliding: true, wasGliding: true, air: 21, airT: 1,
    });
    stepPlayer(p, input(-1, true), 0.1, 0, W);
    const along = p.x * sx + p.z * sz;
    assert.ok(along > 0, `кут ${angle}: герой перетнув стовбур (${p.x.toFixed(3)}, ${p.z.toFixed(3)})`);
    assert.ok(Math.hypot(p.x, p.z) >= r - 1e-6, `кут ${angle}: герой усередині колайдера`);
  }
});

test('хода: той самий крок 60 Гц не змінює контакт із твердим об’єктом', () => {
  const p = createPlayer(W);
  Object.assign(p, { x: 0, z: 1.2, y: 0, grounded: true, gliding: false });
  stepPlayer(p, input(-1, false), 1 / 60, 0, W);
  assert.ok(p.z >= SOLID.r + 0.42 - 1e-6);
});
