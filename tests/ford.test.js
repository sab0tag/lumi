import test from 'node:test';
import assert from 'node:assert/strict';
import * as W from '../web/js/ford-world.js';
import { createPlayer, stepPlayer } from '../web/js/player.js';
import { landmarks } from '../web/js/debug-params.js';
import { fordOpen } from '../web/js/ford-access.js';

test('Скляний брід: вісім опор над дном, очерет не перекриває стежку', () => {
  assert.equal(new Set(W.STONES.map((o) => o.k)).size, 8);
  assert.equal(new Set(W.REEDS.map((o) => o.k)).size, 4);
  for (const p of W.STONES) {
    assert(p.y > W.terrainRaw(p.x, p.z));
    assert(Math.abs(W.groundAt(p.x, p.z).h - p.y) < 1e-6);
  }
  for (const p of [...W.STONES, ...W.REEDS, ...W.TREES]) assert(p.s >= 0.7 && p.s <= 1.4);
  for (const p of W.REEDS) assert(W.pathDist(p.x, p.z) > 2.6);
  for (const [, p, , dx, dz] of landmarks(W)) assert(Number.isFinite(W.groundAt(p.x + dx, p.z + dz).h));
  assert.equal(W.groundAt(60, 0).h, -Infinity);
});

test('Скляний брід: в обидва боки без стрибків і порятунку', () => {
  const p = createPlayer(W);
  for (const dir of [-1, 1]) {
    const target = dir === -1 ? -25 : 12;
    for (let i = 0; i < 600 && (target - p.z) * dir > 0; i++) {
      const x = Math.max(-0.5, Math.min(0.5, W.path(p.z + dir) - p.x));
      const events = stepPlayer(p, { x, z: dir }, 1 / 60, 3, W);
      assert(!events.includes('caught'));
      assert(Number.isFinite(p.y));
    }
    assert(Math.abs(target - p.z) < 0.2);
  }
});

test('Скляний брід: доступ лише з чинним фіналом, без запису', (t) => {
  const data = new Map();
  const store = { getItem: (key) => data.get(key) ?? null };
  globalThis.localStorage = globalThis.sessionStorage = store;
  t.after(() => {
    delete globalThis.localStorage;
    delete globalThis.sessionStorage;
  });
  for (const stage of [0, 6, 7, 8]) {
    data.set('lumi.heart.v1', JSON.stringify({ v: 1, stage }));
    assert.equal(fordOpen(), stage === 7);
  }
  data.set('lumi.heart.v1', JSON.stringify({ v: 1, stage: 7 }));
  data.set('lumi.guest.v1', '1');
  assert.equal(fordOpen(), false);
  data.delete('lumi.guest.v1');
  data.set('lumi.heart.v2', 'broken');
  assert.equal(fordOpen(), false);
});
