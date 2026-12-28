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
        [arch ? 'open' : 'shut', 'soon'],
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
