import test from 'node:test';
import assert from 'node:assert/strict';
import { createHeart, heartState } from '../web/js/heart.js';
import { voices, core, groundAt, GATE } from '../web/js/heart-world.js';
import { HEART, allFound } from '../web/js/mission.js';
import { road, after, canEnter } from '../web/js/road.js';

test('серце: старе й нове свято, але не сам пошук, відкривають спів', () => {
  for (const stage of [6, 7])
    for (const extras of [{}, { stars: Array(24).fill(1), memories: [1, 1, 1] }]) {
      const stops = road((id, read) => read(id === 'night' ? { v: 1, stage, ...extras } : null));
      assert.equal(canEnter('heart', { stops }).allowed, stage === 7);
      assert.equal(after(stops, 'night')?.id, stage === 7 ? 'heart' : undefined);
      assert.equal(canEnter('heart', { stops }, 'guest').allowed, false);
    }
});
test('кожен голос додається один раз на землі, у серцевині пісню можна повторити', () => {
  let g = createHeart();
  const at = (q) => ({ ...q, grounded: true });
  for (const v of voices) {
    assert.equal(g.sing(at(core)), false);
    assert.equal(g.sing(v), false);
    assert.equal(g.sing(at(v)), true);
    assert.equal(g.sing(at(v)), false);
    g = createHeart(g.state(v));
    assert.equal(g.done, false);
  }
  for (let i = 0; i < 2; i++) {
    assert.ok(g.sing(at(core)));
    g = createHeart(g.state(core));
    assert.ok(g.done);
    assert.equal(allFound(g.S, HEART), false);
    assert.deepEqual(
      g.report().map((r) => r[1]),
      [6, 1],
    );
  }
});
test('пошкоджені поля не дають фіналу або візиту', () => {
  for (const stage of [-1, 7.1, 8, '7', true, null])
    assert.deepEqual(heartState({ v: 1, stage, visits: -1, pos: [0, 43], done: true }), heartState());
});

test('кожна нота на землі й доступна після відновлення, брама лишається вільною', () => {
  for (const q of [...voices, core]) {
    assert.equal(groundAt(q.x, q.z).h, q.y);
    assert.ok(Math.hypot(q.x - GATE.x, q.z - GATE.z) > 5);
    assert.deepEqual(heartState({ v: 1, pos: [q.x, q.z] }).pos, [q.x, q.z]);
  }
  const stops = road((id, read) => read(id === 'heart' ? { v: 1, visits: 1 } : null));
  assert.equal(canEnter('heart', { stops }).reason, 'seen');
  assert.equal(canEnter('heart', { stops }, 'guest').allowed, false);
  assert.equal(after(stops, 'heart'), null);
});
