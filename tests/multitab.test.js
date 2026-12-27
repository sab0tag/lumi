import test from 'node:test';
import assert from 'node:assert/strict';
import * as Save from '../web/js/save.js';

test.beforeEach(() => {
  const data = new Map();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k),
  } });
});

test('pagehide старої вкладки не стирає новий візит і знахідки', () => {
  localStorage.setItem('lumi.v1', '{"v":1,"visits":3,"mute":true}');
  const a = Save.load(); a.visits++;
  assert.ok(Save.store(a));
  const b = Save.load(); b.visits++;
  assert.ok(Save.store(b));
  b.memories.push(1); b.stones.push(2);
  assert.ok(Save.store(b));
  const expected = localStorage.getItem('lumi.v1');
  a.stones.push(0);
  Save.load(); // стороннє читання не поновлює права запису
  assert.equal(Save.store(a), false);
  assert.equal(Save.store(a), false);
  assert.equal(localStorage.getItem('lumi.v1'), expected);
  assert.deepEqual(Save.load(), b);
});

test('скидання навіть до однакового стану відділяє нову гру від старої', () => {
  const a = Save.load(), guest = Save.load('walk');
  a.visits = 1; Save.store(a);
  const b = Save.wipe(); b.visits = 1; assert.ok(Save.store(b));
  a.memories.push(2);
  assert.equal(Save.store(a), false);
  assert.ok(Save.store(guest, 'walk'));
  assert.deepEqual(Save.load().memories, []);
});

test('повтор глави та повне скидання блокують навіть стару порожню мапу', () => {
  const read = raw => raw ?? { visits: 0 };
  const a = Save.loadMap('lake', read);
  Save.wipeMap('lake');
  assert.equal(Save.storeMap('lake', { visits: 2 }, a), false);
  const b = Save.loadMap('lake', read);
  assert.ok(Save.storeMap('lake', { visits: 1 }, b));
  assert.ok(Save.storeMap('lake', { visits: 2 }, b));
  Save.wipe();
  assert.equal(Save.storeMap('lake', { visits: 3 }, b), false);
  assert.equal(localStorage.getItem('lumi.lake.v1'), null);
});

test('невдалий запис не губить локальні зміни й дозволяє повтор', () => {
  const a = Save.load(), set = localStorage.setItem;
  a.memories.push(1);
  localStorage.setItem = () => { throw Error('quota'); };
  assert.equal(Save.store(a), false);
  localStorage.setItem = set;
  assert.ok(Save.store(a));
  assert.deepEqual(Save.load().memories, [1]);
});

test('тимчасова помилка читання не дозволяє запис поверх невідомого профілю', () => {
  const get = localStorage.getItem;
  localStorage.setItem('lumi.v1', '{"v":1,"visits":7}');
  localStorage.getItem = () => { throw Error('blocked'); };
  const empty = Save.load();
  assert.equal(Save.store(empty), false);
  localStorage.getItem = get;
  assert.equal(Save.store(empty), false);
  assert.equal(Save.load().visits, 7);
});

test('старий клієнт після міграції має окрему гру, скидання забороняє повторний імпорт', () => {
  const key = 'lumi.v1';
  localStorage.setItem(key, '{"v":1,"visits":4,"stones":[0]}');
  const s = Save.load();
  s.visits++; s.memories.push(0);
  assert.equal(Save.store(s), true);
  const independent = '{"v":1,"visits":6,"stones":[2]}';
  localStorage.setItem(key, independent);
  assert.deepEqual(Save.load(), s);
  assert.equal(Save.store(s), true);
  assert.equal(localStorage.getItem(key), independent);
  assert.ok(Save.wipe(s));
  localStorage.setItem(key, independent);
  assert.equal(Save.load().visits, 0);
  assert.equal(Save.store(s), false);
});

test('невдала міграція не публікує зміни, невдале оновлення не замінює підтверджений стан', () => {
  const key = 'lumi.v1', set = localStorage.setItem;
  set(key, '{"v":1,"visits":4}');
  const s = Save.load(); s.visits++;
  localStorage.setItem = () => { throw Error('quota'); };
  assert.equal(Save.store(s), false);
  assert.equal(Save.load().visits, 4);
  assert.equal(localStorage.getItem('lumi.v2'), null);
  localStorage.setItem = set;
  assert.ok(Save.store(s));
  set(key, '{"v":1,"visits":8}');
  localStorage.setItem = () => { throw Error('quota'); };
  s.visits++;
  assert.equal(Save.store(s), false);
  assert.equal(Save.load().visits, 5);
  assert.equal(Save.wipe(s), false);
  assert.equal(Save.load().visits, 5);
});

test('повтор озера й повне стирання відсікають пізні записи v1, гніздо має власний слот', () => {
  const key = 'lumi.lake.v1', nest = 'lumi.lake.nest.v1', read = r => r ?? { visits: 0 };
  localStorage.setItem(key, '{"visits":3}');
  const s = Save.loadMap('lake', read);
  assert.ok(Save.storeLakeNest([32, 0], s));
  assert.ok(Save.wipeMap('lake', s));
  localStorage.setItem(key, '{"visits":4}');
  localStorage.setItem(nest, '[-32,0]');
  assert.equal(Save.loadMap('lake', read).visits, 0);
  assert.deepEqual(Save.loadLakeNest(), [32, 0]);
  assert.ok(Save.wipe());
  localStorage.setItem(nest, '[32,0]');
  assert.equal(Save.loadLakeNest(), null);
});

test('нечитабельна raw не є порожнім слотом, навіть коли є старий v1', () => {
  for (const raw of ['{"v":1,"visits":7,', '{"v":2}', '{}', 'null', '[]', 'false']) {
    const original = JSON.stringify({ raw, legacy: null, generation: null });
    localStorage.setItem('lumi.v1', '{"v":1,"visits":5}');
    localStorage.setItem('lumi.v2', original);
    const s = Save.load();
    assert.equal(s.visits, 0);
    s.visits++;
    assert.equal(Save.store(s), false);
    assert.equal(Save.store(s), false);
    assert.equal(Save.saveExit(s), false);
    assert.equal(localStorage.getItem('lumi.v2'), original);
  }
});

test('відмова на другій мапі не залишає часткового скидання', () => {
  for (const id of Save.MAPS) localStorage.setItem('lumi.' + id + '.v1', '{"v":1,"visits":9}');
  const set = localStorage.setItem;
  localStorage.setItem = (key, value) => {
    if (key === 'lumi.lake.v2') throw Error('quota');
    set(key, value);
  };
  const result = Save.wipe();
  assert.deepEqual(Save.MAPS.map(id => Save.loadMap(id, x => x ?? {}).visits ?? 0), Array(4).fill(result ? 0 : 9));
});

test('відмова фіксації зберігає старі дані, повтор блокує пізні записи', () => {
  const s = Save.load(); s.visits = 7;
  assert.ok(Save.store(s));
  const original = localStorage.getItem('lumi.v2'), set = localStorage.setItem;
  localStorage.setItem = (key, value) => {
    if (key === 'lumi.profile.reset') throw Error('quota');
    set(key, value);
  };
  assert.equal(Save.wipe(s), false);
  assert.equal(localStorage.getItem('lumi.v2'), original);
  localStorage.setItem = set;
  assert.ok(Save.wipe(s));
  assert.equal(Save.store(s), false);
  assert.equal(Save.saveExit(s), false);
  assert.equal(Save.load().visits, 0);
});
