import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../web/js/ford-pulse.js';

test('Імпульси: чиста логіка вибору не мутує стан і не чіпає надіслане', () => {
  const pulses = [false, false, false];
  assert.deepEqual(P.cleanPulses(null), [false, false, false]);
  assert.deepEqual(P.cleanPulses([true, 'true', 1, true]), [true, false, false]);
  assert.equal(P.selectPulse(-1, 1, pulses), 1);
  assert.equal(P.selectPulse(1, 0, pulses), 0);
  // Вибір уже надісланого не змінює ні вибір, ні масив.
  const some = [true, false, false];
  assert.equal(P.selectPulse(1, 0, some), 1);
  assert.equal(P.selectPulse(-1, 0, some), -1);
  assert.equal(P.selectPulse(0, 2, some), 2);
  assert.deepEqual(some, [true, false, false]);
  assert.equal(P.selectPulse(0, 7, some), -1);
  assert.equal(P.selectPulse(1, 7, some), 1);
});

test('Імпульси: підтвердження лише на землі біля дерева, у будь-якому порядку, кожен раз', () => {
  const tree = { x: 2, z: -26 },
    near = (x, z, grounded = true) => P.nearTree({ x, z, grounded }, tree);
  assert.equal(near(2, -22.01), true);
  assert.equal(near(2, -22), false, 'рівно 4 м — ще не зона взаємодії');
  assert.equal(near(2, -24, false), false, 'у повітрі не рахується');
  assert.equal(P.canConfirm(1, [false, false, false], 0, true), true);
  assert.equal(P.canConfirm(0, [false, false, false], 0, true), false);
  assert.equal(P.canConfirm(2, [true, true, true], 0, true), false);
  assert.equal(P.canConfirm(1, [false, false, false], 0, false), false);
  assert.equal(P.canConfirm(1, [true, false, false], 0, true), false);
  assert.equal(P.canConfirm(1, [false, false, false], -1, true), false);
  assert.equal(P.sendPulse([true, false, false], 0), null);
  assert.equal(P.sendPulse([false, false, false], 9), null);
  let stage = 1,
    pulses = [false, false, false];
  for (const index of [2, 0, 1]) {
    const result = P.confirmPulse(stage, pulses, index, true);
    assert.deepEqual(result.pulses.filter(Boolean).length, P.sentCount(result.pulses));
    assert.equal(result.stage, index === 1 ? 2 : 1);
    stage = result.stage;
    pulses = result.pulses;
  }
  assert.deepEqual(pulses, [true, true, true]);
  assert.equal(stage, 2);
  assert.equal(P.confirmPulse(stage, pulses, 0, true), null);
  assert.equal(P.stageAfter(1, [true, true, true]), 2);
  assert.equal(P.stageAfter(1, [true, true, false]), 1);
  assert.equal(P.stageAfter(0, [true, true, true]), 0);
  assert.deepEqual(pulses, [true, true, true], 'підтвердження не мутує вихідний масив');
  const source = [true, true, false],
    last = P.confirmPulse(1, source, 2, true);
  assert.deepEqual(source, [true, true, false]);
  assert.deepEqual(last.pulses, [true, true, true]);
  assert.equal(last.stage, 2);
});

test('Імпульси: невдале підтвердження не змінює етап і не скидає вже надіслане', () => {
  const pulses = [true, false, false];
  for (const [stage, index, near] of [
    [0, 1, true],
    [1, 1, false],
    [2, 1, true],
    [1, 0, true],
    [1, -1, true],
  ])
    assert.equal(P.confirmPulse(stage, pulses, index, near), null);
  assert.deepEqual(pulses, [true, false, false]);
  assert.equal(P.sentCount(pulses), 1);
  assert.equal(P.sentCount(null), 0);
  assert.equal(P.allSent([true, true, true]), true);
  assert.equal(P.allSent([true, true, false]), false);
});
