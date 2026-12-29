import test from 'node:test';
import assert from 'node:assert/strict';
import { debugWanted } from '../web/js/debug-gate.js';
import { createBus } from '../web/js/debug-menu.js';
import { PARAMS } from '../web/js/debug-params.js';
import { MOVE } from '../web/js/config.js';

const loc = (search = '', hostname = 'lumi.example') => ({ search, hostname });
const store = (v) => ({ getItem: (k) => (k === 'lumi.debug.enabled' ? v : null) });

test('debug menu stays off unless asked for', () => {
  assert.equal(debugWanted(loc(), store(null)), false);
  assert.equal(debugWanted(loc('?m=night'), store('0')), false);
  assert.equal(debugWanted(loc('?m=night&debug'), store(null)), true);
  assert.equal(debugWanted(loc('', 'lumi.example'), store('1')), true);
  assert.equal(debugWanted(loc('', 'localhost'), store(null)), true);
  assert.equal(debugWanted(loc('?debug=0', 'localhost'), store('1')), false);
});

const mock = () => {
  const calls = { size: [], resize: 0 };
  const ctx = {
    id: 'night',
    level: 'high',
    level0: 'high',
    Q: { shadow: 2048, dpr: 1.5, ao: true, shadowEvery: 1 },
    LOOK: { lite: false },
    light: { size: (n) => calls.size.push(n), sun: { shadow: {} } },
    bunny: { tune: { body: 1, step: 1, squash: 1, halo: 1 }, furLayers: 0 },
    U: { uRimK: { value: 1 }, uPress: { value: 1 }, uTrail: { value: null } },
    resize: () => calls.resize++,
    refreshMaterials() {},
    baseFov: () => 50,
    camDist0: 6.4,
  };
  return { ctx, calls, bus: createBus(ctx) };
};

test('Reset all clears every override and restores the automatic values', () => {
  const { ctx, bus } = mock();
  const turn = MOVE.turn;
  bus.set('body', 2);
  bus.set('rim', 0.5);
  bus.set('turnFast', 2);
  bus.set('profile', 'low');
  bus.set('shadowEvery', 3);
  assert.equal(ctx.bunny.tune.body, 2);
  assert.equal(ctx.U.uRimK.value, 0.5);
  assert.equal(MOVE.turn, turn * 2);
  assert.equal(ctx.Q.shadowEvery, 3);
  assert.equal(ctx.Q.dpr, 0.8);
  bus.reset();
  assert.deepEqual(bus.over, {});
  assert.equal(ctx.bunny.tune.body, 1);
  assert.equal(ctx.U.uRimK.value, 1);
  assert.equal(MOVE.turn, turn);
  assert.equal(ctx.Q.shadowEvery, 1);
  assert.equal(ctx.Q.dpr, 1.5);
  assert.equal(ctx.Q.ao, true);
  assert.equal(bus.get('profile'), 'auto');
});

test('a manual profile or DPR pick turns Adaptive off until Reset all', () => {
  const { bus } = mock();
  assert.equal(bus.manual, false);
  bus.set('profile', 'low');
  assert.equal(bus.manual, true);
  bus.reset();
  bus.set('dpr', 1);
  assert.equal(bus.manual, true);
  bus.reset();
  assert.equal(bus.manual, false);
});

test('setting a value back to its default drops the override', () => {
  const { bus } = mock();
  bus.set('squash', 0.4);
  assert.deepEqual(bus.over, { squash: 0.4 });
  bus.set('squash', 1);
  assert.deepEqual(bus.over, {});
});

test('debug teleports hold saves until Persist state', async () => {
  const { ctx, bus } = mock();
  let saved = 0;
  ctx.X = { persist: async () => ++saved };
  assert.equal(bus.holdSave(), false);
  bus.markDebugOnly();
  assert.equal(bus.holdSave(), true);
  await bus.persistState();
  assert.equal(bus.holdSave(), false);
  assert.equal(saved, 1);
});

test('hero balance parameters Lumi does not have are disabled with a reason', () => {
  const locked = PARAMS.filter((p) => p.needs?.({ U: { uTrail: { value: {} } } }) && p.tab === 'Hero').map((p) => p.label);
  assert.ok(locked.length >= 9, locked.join());
  for (const p of PARAMS.filter((q) => q.tab === 'Hero' && q.group === 'Feet & balance' && q.key !== 'turnFast')) {
    assert.ok(p.needs, p.key);
  }
});

import { meter } from '../web/js/debug-menu.js';
test('Frame budget compares original intervals strictly, including sub-Float32 excess', () => {
  for (const [limit, key] of [[16.7, 'over16'], [33.4, 'over33']]) {
    for (const delta of [-1e-10, 0, 1e-10]) {
      let t = 0;
      const stats = meter({}, () => t);
      stats.tick();
      t = limit + delta;
      stats.tick();
      assert.equal(stats.read()[key], Number(delta > 0));
      assert.equal(stats.read().p95, t);
      assert.deepEqual(stats.intervals(), [t]);
    }
  }
});
test('Frame snapshot preserves chronological order through ring wrap', () => {
  let t = 0;
  const stats = meter({}, () => t);
  for (let i = 0; i <= 302; i++) { t += i; stats.tick(); }
  assert.deepEqual(stats.intervals(), Array.from({length:300}, (_, i) => i + 3));
});
