import test from 'node:test';
import assert from 'node:assert/strict';
import * as Save from '../web/js/save.js';
import * as W from '../web/js/night-world.js';
import { createNight, nightState } from '../web/js/night.js';
import { createPlayer, stepPlayer } from '../web/js/player.js';
import { NIGHT, allFound, storyDone } from '../web/js/mission.js';
import { road, after, atlas, canEnter } from '../web/js/road.js';

test('ніч відкривається після старої й нової арки навіть без знахідок', () => {
  for (const extra of [{}, { feathers: Array(24).fill(0), memories: [0, 0, 0] }]) {
    for (const arch of [false, true]) {
      const stops = road((id, read) => read(id === 'isles' ? { v: 1, mills: [true, true, true], arch, ...extra } : null));
      const valley = Save.sanitize(null);
      assert.equal(canEnter('night', { valley, stops }).allowed, arch);
      assert.equal(canEnter('night', { valley, stops }, 'guest').allowed, false);
      assert.equal(after(stops, 'isles')?.id, arch ? 'night' : undefined);
      assert.deepEqual(
        atlas(valley, stops)
          .slice(-2)
          .map((s) => s.state),
        [arch ? 'open' : 'shut', 'shut'],
      );
    }
  }
});

test('від брами пішки, з відновленням після кожної дії, без таймера й повторної нагороди', () => {
  const p = createPlayer(W);
  let g = createNight({ v: 1, visits: 1 });
  for (let i = 0; i < 7; i++) {
    assert.equal(g.advance({ ...W.stops[i], grounded: false }, i >= 3), false);
    for (let n = 0; n < 600 && !g.near(p); n++) stepPlayer(p, { x: 0, z: -1 }, 1 / 60, 0, W);
    assert.ok(g.near(p));
    assert.equal(g.advance(p, i < 3), false);
    assert.ok(g.advance(p, i >= 3));
    assert.equal(g.advance(p, true), false);
    g = createNight(JSON.parse(JSON.stringify(g.state(p.safe))));
    assert.equal(g.S.stage, i + 1);
    assert.equal(g.done, i === 6);
    assert.equal(allFound(g.S, NIGHT), false);
  }
  assert.equal(g.goal, undefined);
  assert.equal(storyDone(g.S, NIGHT), true);
  for (const bad of [
    null,
    { v: 1, stage: 8 },
    { v: 1, stage: '7' },
    { v: 1, stage: 6.5 },
    { v: 2, stage: 7 },
    { v: 1, done: true, full: true, pos: [0, 49] },
  ]) {
    assert.deepEqual(nightState(bad), nightState(null));
  }
});

test('усі знахідки доступні пішки без жодного сузір’я', () => {
  const p = createPlayer(W), g = createNight();
  const route = [...W.STARS, ...W.MEMORIES].sort((a, b) => b.x - a.x || Math.sign(a.x) * (b.z - a.z));
  assert.equal(route.length, 27);
  for (const q of route) {
    assert.equal(g.collect({ ...q, grounded: false }), undefined);
    let hit;
    for (let n = 0; n < 500 && !hit; n++) {
      const a = Math.atan2(q.x - p.x, q.z - p.z);
      stepPlayer(p, { x: Math.sin(a), z: Math.cos(a) }, 1 / 60, 0, W);
      assert.equal(g.advance(p, false), false);
      hit = g.collect(p);
    }
    assert.equal(hit?.item, q);
    assert.equal(g.collect(p), undefined);
  }
  assert.equal(g.full, false);
  assert.equal(g.S.stage, 0);
});

test('останніми можуть бути зоря, спогад або колискова', () => {
  for (const last of [W.STARS[0], W.MEMORIES[2], null]) {
    let g = createNight();
    const take = q => g.collect({ ...q, grounded: true });
    const finish = () => W.stops.forEach((q, i) => assert.ok(g.advance({ ...q, grounded: true }, i >= 3)));
    if (last) finish();
    for (const q of [...W.STARS, ...W.MEMORIES]) if (q !== last) assert.ok(take(q));
    assert.deepEqual(g.report().slice(3).map(r => r[1]), [last === W.STARS[0] ? 23 : 24, last?.title ? 2 : 3]);
    assert.equal(g.full, false);
    g = createNight(g.state());
    if (last) assert.ok(take(last));
    else finish();
    assert.ok(g.full);
    g = createNight(g.state());
    assert.ok(g.full);
    assert.equal(g.report().at(-1)[0], 'Усе знайдено ✓');
    assert.equal(g.advance({ ...W.stops[6], grounded: true }, true), false);
    assert.equal(take(W.STARS[0]), undefined);
    assert.equal(after(road((id, read) => read(id === 'night' ? g.state() : null)), 'night')?.id, 'heart');
  }
});

test('пошкоджені прапорці й підроблена нагорода не створюють знахідок', () => {
  const g = createNight({ v: 1, stage: 7, stars: [true, '1', -1, 2, null, 1], memories: { 0: 1 }, full: true });
  assert.deepEqual(g.report().slice(3), [['Зорі', 1, 24], ['Спогади', 0, 3]]);
  const saved = g.state();
  saved.stars.fill(1);
  assert.equal(g.S.stars[0], 0);
  assert.equal(g.full, false);
});
