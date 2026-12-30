import test from 'node:test';
import assert from 'node:assert/strict';
import * as Save from '../web/js/save.js';
import * as Book2 from '../web/js/book2-save.js';

test.beforeEach(() => {
  const data = new Map();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    get length() { return data.size; }, key: i => [...data.keys()][i], getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k),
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
  assert.equal(Save.storeMap('lake', { v: 1, visits: 2 }, a), false);
  const b = Save.loadMap('lake', read);
  assert.ok(Save.storeMap('lake', { v: 1, visits: 1 }, b));
  assert.ok(Save.storeMap('lake', { v: 1, visits: 2 }, b));
  Save.wipe();
  assert.equal(Save.storeMap('lake', { v: 1, visits: 3 }, b), false);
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
  localStorage.setItem(key, '{"v":1,"visits":3}');
  const s = Save.loadMap('lake', read);
  assert.ok(Save.storeLakeNest([32, 0], s));
  assert.ok(Save.wipeMap('lake', s));
  localStorage.setItem(key, '{"v":1,"visits":4}');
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
  assert.deepEqual(Save.MAPS.map(id => Save.loadMap(id, x => x ?? {}).visits ?? 0), Array(Save.MAPS.length).fill(result ? 0 : 9));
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

test('перерване прибирання після фіксації не відновлює мапи, гніздо або старі заявки', () => {
  const s = Save.load(), guest = Save.load('walk');
  s.visits = 7; guest.visits = 2;
  assert.ok(Save.store(s)); assert.ok(Save.store(guest, 'walk'));
  assert.ok(Save.storeLakeNest([32, 0]));
  for (const id of Save.MAPS) assert.ok(Save.storeMap(id, { v: 1, visits: 9 }));
  s.visits++;
  assert.equal(Save.saveExit(s), 'queued');
  const remove = localStorage.removeItem;
  localStorage.removeItem = k => { if (k === 'lumi.lake.v2') throw Error('interrupted'); remove(k); };
  const fresh = Save.wipe(s);
  assert.ok(fresh);
  assert.ok(Save.cleanupPending());
  assert.equal(Save.load().visits, 0);
  assert.equal(Save.loadLakeNest(), null);
  for (const id of Save.MAPS) assert.equal(Save.loadMap(id, r => r ?? {}).visits, undefined);
  assert.equal(Save.load('walk').visits, 2);
  localStorage.removeItem = remove;
  fresh.visits = 1;
  assert.ok(Save.store(fresh));
  assert.equal(Save.cleanupPending(), false);
  assert.equal(Save.load().visits, 1);
  assert.equal(localStorage.getItem('lumi.lake.v2'), null);
  assert.equal(localStorage.getItem('lumi.v2'), null);
  assert.equal(Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).some(k => k.startsWith('lumi.exit.')), false);
});

test('скидання глави фіксується до очищення v1, нове покоління та гніздо незалежні', async () => {
  const key = 'lumi.lake.v1', read = raw => raw ?? { v: 1, visits: 0 };
  localStorage.setItem(key, '{"v":1,"visits":7}');
  localStorage.setItem('lumi.lake.nest.v1', '[32,0]');
  const old = Save.loadMap('lake', read);
  const { setItem, removeItem } = localStorage;
  localStorage.setItem = (k, v) => { if (k === 'lumi.lake.v2') throw Error('quota'); setItem(k, v); };
  assert.equal(await Save.wipeMap('lake', old, read), false);
  assert.equal(Save.loadMap('lake', read).visits, 7);
  localStorage.setItem = setItem;
  localStorage.removeItem = k => { if (k === key) throw Error('interrupted'); removeItem(k); };
  const fresh = await Save.wipeMap('lake', old, read);
  assert.equal(fresh.visits, 0);
  assert.equal(await Save.wipeMap('lake', old, read), false);
  assert.equal(await Save.storeMap('lake', old), false);
  fresh.visits = 3;
  assert.equal(await Save.storeMap('lake', fresh), true);
  localStorage.removeItem = removeItem;
  assert.equal(Save.loadMap('lake', read).visits, 3);
  assert.deepEqual(Save.loadLakeNest(), [32, 0]);
});

import { createNight, nightState } from '../web/js/night.js';
test('ніч: дві вкладки, відмова запису, скидання глави й профілю', () => {
  const load = () => Save.loadMap('night',nightState);
  const a = load(), b = load(), g = createNight(a);
  g.S.visits = 1;
  g.S.stage = 4;
  assert.ok(Save.storeMap('night',g.state(),a));
  assert.equal(Save.storeMap('night',createNight(b).state(),b),false);
  assert.equal(Save.wipeMap('night',b,nightState),false);
  const set = localStorage.setItem;
  localStorage.setItem = (k,v) => { if (k==='lumi.night.v2') throw Error('quota'); set(k,v); };
  g.S.stage = 7;
  assert.equal(Save.storeMap('night',g.state(),a),false);
  assert.equal(Save.wipeMap('night',a,nightState),false);
  assert.equal(load().stage,4);
  localStorage.setItem = set;
  assert.ok(Save.storeMap('night',g.state(),a));
  assert.equal(load().stage,7);
  const fresh = Save.wipeMap('night',a,nightState);
  assert.equal(fresh.stage,0);
  Save.saveExit(a,g.state());
  assert.equal(load().stage,0);
  assert.ok(Save.storeMap('night',g.state(),fresh));
  assert.ok(Save.wipe());
  assert.equal(Save.storeMap('night',g.state(),fresh),false);
  assert.deepEqual(load(),nightState(null));
});

test('старе свято v2 зберігається при додаванні знахідок, відмові запису й конфлікті', () => {
  const load = () => Save.loadMap('night', nightState);
  assert.ok(Save.storeMap('night', { v: 1, stage: 7, visits: 2 }, load()));
  const a = load(), b = load(), g = createNight(a);
  assert.ok(g.done);
  assert.equal(g.full, false);
  const set = localStorage.setItem;
  localStorage.setItem = () => { throw Error('quota'); };
  g.S.stars[0] = 1;
  assert.equal(Save.storeMap('night', g.state(), a), false);
  assert.deepEqual(load(), a);
  localStorage.setItem = set;
  g.S.memories[1] = 1;
  assert.ok(Save.storeMap('night', g.state(), a));
  Save.saveExit(b, b);
  assert.equal(Save.storeMap('night', b), false);
  assert.deepEqual(load(), g.state());
});

test('ніч: не перезаписуємо пошкоджений знімок знахідкою', () => {
  const key = 'lumi.night.v2', broken = JSON.stringify({ raw: '{', legacy: null, generation: null });
  localStorage.setItem(key, broken);
  const saved = Save.loadMap('night', nightState);
  const g = createNight(saved);
  g.S.memories[0] = 1;
  assert.equal(Save.storeMap('night', g.state(), saved), false);
  Save.saveExit(saved, g.state());
  assert.equal(localStorage.getItem(key), broken);
});

import { heartState } from '../web/js/heart.js';
test('серце: відмова й повтор, стара вкладка та скидання не пошкоджують ніч', () => {
  const night = Save.loadMap('night', nightState);
  assert.ok(Save.storeMap('night', { v: 1, stage: 7, stars: Array(24).fill(1), memories: [1,1,1] }, night));
  const before = localStorage.getItem('lumi.night.v2');
  const load = () => Save.loadMap('heart', heartState);
  const a = load(), b = load();
  a.stage = 6;
  assert.ok(Save.storeMap('heart', a));
  assert.equal(Save.wipeMap('heart', b, heartState), false);
  const set = localStorage.setItem;
  localStorage.setItem = (k,v) => { if (k === 'lumi.heart.v2') throw Error('quota'); set(k,v); };
  a.stage = 7;
  assert.equal(Save.storeMap('heart', a), false);
  assert.equal(load().stage, 6);
  localStorage.setItem = set;
  assert.ok(Save.storeMap('heart', a));
  assert.equal(load().stage, 7);
  assert.equal(Save.storeMap('heart', b), false);
  assert.ok(Save.wipeMap('heart', a, heartState));
  Save.saveExit(a, a);
  assert.equal(load().stage, 0);
  assert.equal(localStorage.getItem('lumi.night.v2'), before);
});

test('Книга II: черга й вихід не відкочують v2-імпульси до v1', () => {
  const s = Book2.enterBook2();
  s.ford.stage = 2;
  s.ford.pulses = [true, true, true];
  assert.equal(Book2.storeBook2(s), true);
  const source = Book2.loadBook2(),
    bytes = localStorage.getItem('lumi.book2.v2'),
    old = { v: 1, ford: { stage: 0, visits: 2 } };
  assert.equal(Save.storeMap('book2', old, source), false);
  assert.equal(Save.saveExit(source, old), false);
  assert.equal(localStorage.getItem('lumi.book2.v2'), bytes);
  assert.deepEqual(Book2.loadBook2(), { v: 2, ford: { stage: 2, visits: 1, pulses: [true, true, true] } });
});
