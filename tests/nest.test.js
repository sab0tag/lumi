// Гніздо озера: окреме сховище, яке «Почати знову» не чіпає, а «Забути все» прибирає разом з усім профілем. Чиста логіка, без Three.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadLakeNest, storeLakeNest, wipeMap, wipe, MAPS } from '../web/js/save.js';

const fakeStorage = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), has: (k) => m.has(k) }; };
const withStorage = (ls, f) => { const prev = globalThis.localStorage; globalThis.localStorage = ls; try { f(); } finally { globalThis.localStorage = prev; } };

test('гніздо: порожнє сховище й зіпсований запис безпечні', () => {
  const ls = fakeStorage();
  withStorage(ls, () => {
    assert.equal(loadLakeNest(), null);
    ls.setItem('lumi.lake.nest.v1', 'не json'); assert.equal(loadLakeNest(), null);
    ls.setItem('lumi.lake.nest.v1', JSON.stringify([1])); assert.equal(loadLakeNest(), null);
    ls.setItem('lumi.lake.nest.v1', JSON.stringify(['a', 1])); assert.equal(loadLakeNest(), null);
  });
});

test('гніздо: зберігається й читається', () => {
  const ls = fakeStorage();
  withStorage(ls, () => {
    assert.equal(storeLakeNest([12.34, -5.6]), true);
    assert.deepEqual(loadLakeNest(), [12.34, -5.6]);
  });
});

test('гніздо: «Почати знову» (wipeMap) не чіпає гніздо, хоча стирає прогрес мапи — саме так переживає повтор глави', () => {
  const ls = fakeStorage();
  withStorage(ls, () => {
    storeLakeNest([1, 2]); ls.setItem('lumi.lake.v1', JSON.stringify({ v: 1, got: [1, 1, 1], done: true }));
    wipeMap('lake');
    assert.equal(ls.getItem('lumi.lake.v1'), null, 'прогрес мапи стерто');
    assert.deepEqual(loadLakeNest(), [1, 2], 'гніздо лишилось');
  });
});

test('гніздо: старий профіль без lumi.lake.nest.v1 читається як відсутнє гніздо, нічого не ламає', () => {
  const ls = fakeStorage();
  withStorage(ls, () => {
    ls.setItem('lumi.lake.v1', JSON.stringify({ v: 1, got: [1, 0, 1], done: false, visits: 3 }));
    assert.equal(loadLakeNest(), null);
    assert.deepEqual(JSON.parse(ls.getItem('lumi.lake.v1')), { v: 1, got: [1, 0, 1], done: false, visits: 3 });
  });
});

test('гніздо: «Забути все» (wipe) прибирає й гніздо разом з усім профілем', () => {
  const ls = fakeStorage();
  withStorage(ls, () => {
    storeLakeNest([3, 4]); for (const id of MAPS) ls.setItem(`lumi.${id}.v1`, '{}'); ls.setItem('lumi.v1', '{}');
    wipe();
    assert.equal(loadLakeNest(), null, 'гніздо прибрано разом з усім');
    for (const id of MAPS) assert.equal(ls.getItem(`lumi.${id}.v1`), null);
    assert.equal(ls.getItem('lumi.v1'), null);
  });
});
