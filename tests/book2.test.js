import test from 'node:test';
import assert from 'node:assert/strict';
import * as Save from '../web/js/save.js';
import * as Book2 from '../web/js/book2-save.js';

test.beforeEach(() => {
  const data = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      get length() {
        return data.size;
      },
      key: (i) => [...data.keys()][i],
      getItem: (k) => data.get(k) ?? null,
      setItem: (k, v) => data.set(k, v),
      removeItem: (k) => data.delete(k),
    },
  });
});

const blank = { v: 2, ford: { stage: 0, visits: 0, pulses: [false, false, false] } };

test('Книга II: версія 2, етап, лічильник і три імпульси перевіряються при читанні', () => {
  for (const raw of [null, undefined, {}, { v: 3 }, { v: 1, ford: null }, 'x', []])
    assert.deepEqual(Book2.book2State(raw), blank);
  assert.deepEqual(Book2.book2State({ v: 2, ford: { stage: 2, visits: 7, pulses: [true, true, true], pos: [0, 0], extra: true } }), {
    v: 2,
    ford: { stage: 2, visits: 7, pulses: [true, true, true] },
  });
  for (const stage of [-1, 3, '1', true, 1.5]) assert.equal(Book2.fordState({ stage }).stage, 0);
  for (const visits of [-1, 0, 1.5, '2', null]) assert.equal(Book2.fordState({ visits }).visits, 0);
  assert.equal(Book2.fordState({ visits: 1e12 }).visits, 1e6);
  for (const pulses of [null, 'x', [1, 'true', null]])
    assert.deepEqual(Book2.fordState({ stage: 1, pulses }).pulses, [false, false, false]);
  assert.deepEqual(Book2.fordState({ stage: 1, pulses: [true, true] }).pulses, [true, true, false]);
  assert.deepEqual(Book2.fordState({ stage: 1, pulses: [true, false, true, true] }).pulses, [true, false, true]);
});

test('Книга II: етап 2 вимагає всі три імпульси, а етап 0 не має імпульсів', () => {
  assert.deepEqual(Book2.fordState({ stage: 2, pulses: [true, true, false] }), { stage: 1, visits: 0, pulses: [true, true, false] });
  assert.deepEqual(Book2.fordState({ stage: 2 }), { stage: 1, visits: 0, pulses: [false, false, false] });
  assert.deepEqual(Book2.fordState({ stage: 1, pulses: [true, true, true] }), { stage: 2, visits: 0, pulses: [true, true, true] });
  assert.deepEqual(Book2.fordState({ stage: 0, pulses: [true, true, true] }), { stage: 0, visits: 0, pulses: [false, false, false] });
});

test('Книга II: старий v1 без імпульсів мігрує у v2 і лишається на своєму етапі', () => {
  assert.deepEqual(Book2.book2State({ v: 1, ford: { stage: 1, visits: 7, pulses: [true, true, true], extra: true } }), {
    v: 2,
    ford: { stage: 1, visits: 7, pulses: [false, false, false] },
  });
  assert.deepEqual(Book2.book2State({ v: 1, ford: { stage: 0, visits: 3 } }), {
    v: 2,
    ford: { stage: 0, visits: 3, pulses: [false, false, false] },
  });
  // Старий активний слот v1 читається через ту саму чергу й переживає наступний запис.
  localStorage.setItem('lumi.book2.v1', JSON.stringify({ v: 1, ford: { stage: 1, visits: 2 } }));
  const saved = Book2.loadBook2();
  assert.deepEqual(saved, { v: 2, ford: { stage: 1, visits: 2, pulses: [false, false, false] } });
  assert.equal(Book2.storeBook2(saved), true);
  assert.deepEqual(JSON.parse(JSON.parse(localStorage.getItem('lumi.book2.v2')).raw), saved);
  // Старий v1 знав лише 0 і 1: зіпсований етап 2 стає 0, а pulses/зайві поля відкидаються.
  assert.deepEqual(Book2.book2State({ v: 1, ford: { stage: 2, visits: 4, pulses: [true, true, true], extra: 1 } }), {
    v: 2,
    ford: { stage: 0, visits: 4, pulses: [false, false, false] },
  });
});

test('Книга II: новий v2 читається, а v3 не стає порожньою новою грою', () => {
  localStorage.setItem('lumi.book2.v2', JSON.stringify({ raw: JSON.stringify({ v: 2, ford: { stage: 1, visits: 2, pulses: [true, false, false] } }), legacy: null, generation: null }));
  assert.deepEqual(Book2.loadBook2(), { v: 2, ford: { stage: 1, visits: 2, pulses: [true, false, false] } });
  assert.equal(Book2.storeBook2(Book2.loadBook2()), true);
  localStorage.setItem('lumi.book2.v2', JSON.stringify({ raw: JSON.stringify({ v: 3, ford: { stage: 1, visits: 2 } }), legacy: null, generation: null }));
  const blocked = Book2.loadBook2();
  assert.deepEqual(blocked, blank);
  assert.equal(Book2.storeBook2(blocked), false);
});

test('Скляний брід: захід, імпульси й завершений етап переживають запис без втрати інших полів Книги II', () => {
  const first = Book2.enterBook2();
  assert.deepEqual(first, { v: 2, ford: { stage: 0, visits: 1, pulses: [false, false, false] } });
  first.ford.stage = 1;
  first.ford.pulses[0] = true;
  assert.equal(Book2.storeBook2(first), true);
  const saved = Book2.loadBook2();
  assert.deepEqual(saved, { v: 2, ford: { stage: 1, visits: 1, pulses: [true, false, false] } });
  assert.equal(Book2.enterBook2(Book2.loadBook2()).ford.visits, 2);
  assert.equal(saved.ford.stage, 1);
  assert.deepEqual(Book2.loadBook2(), { v: 2, ford: { stage: 1, visits: 1, pulses: [true, false, false] } });
  saved.ford.pulses = [true, true, true];
  saved.ford.stage = 2;
  assert.equal(Book2.storeBook2(saved), true);
  assert.deepEqual(Book2.loadBook2(), { v: 2, ford: { stage: 2, visits: 1, pulses: [true, true, true] } });
});

test('Книга II: власний запис, скидання й заборона пізнього запису зі старої вкладки', () => {
  localStorage.setItem('lumi.heart.v1', JSON.stringify({ v: 1, stage: 7, visits: 2 }));
  const a = Book2.enterBook2();
  a.ford.stage = 1;
  a.ford.pulses[1] = true;
  assert.equal(Book2.storeBook2(a), true);
  assert.deepEqual(Book2.loadBook2(), { v: 2, ford: { stage: 1, visits: 1, pulses: [false, true, false] } });
  const b = Book2.loadBook2(),
    c = Book2.loadBook2();
  b.ford.visits = 3;
  assert.equal(Book2.storeBook2(b), true);
  c.ford.visits = 4;
  assert.equal(Book2.storeBook2(c), false);
  const fresh = Book2.wipeBook2(Book2.loadBook2(), Book2.book2State);
  assert.deepEqual(fresh, blank);
  assert.equal(Book2.storeBook2(c), false);
  assert.deepEqual(Book2.loadBook2(), blank);
  assert.equal(Save.loadMap('heart', (raw) => raw ?? {}).stage, 7);
});

test('Книга II: невдалий запис не губить підтверджений стан і дозволяє повтор', () => {
  const s = Book2.loadBook2();
  s.ford.stage = 1;
  s.ford.pulses[2] = true;
  const set = localStorage.setItem;
  localStorage.setItem = (key, value) => {
    if (key === 'lumi.book2.v2') throw Error('quota');
    set(key, value);
  };
  assert.equal(Book2.storeBook2(s), false);
  assert.deepEqual(Book2.loadBook2(), blank);
  localStorage.setItem = set;
  assert.equal(Book2.storeBook2(s), true);
  assert.deepEqual(Book2.loadBook2(), { v: 2, ford: { stage: 1, visits: 0, pulses: [false, false, true] } });
});

test('Забути все прибирає Книгу II, але не чіпає окрему прогулянку', () => {
  const heart = Save.loadMap('heart', (raw) => raw ?? { v: 1, stage: 0, visits: 0 });
  heart.stage = 7;
  heart.visits = 1;
  assert.ok(Save.storeMap('heart', heart, heart));
  const book = Book2.enterBook2();
  book.ford.stage = 1;
  book.ford.pulses = [true, true, true];
  assert.ok(Book2.storeBook2(book));
  const walk = Save.load('walk');
  walk.visits = 2;
  assert.ok(Save.store(walk, 'walk'));
  assert.ok(Save.wipe(Save.load()));
  assert.deepEqual(Book2.loadBook2(), blank);
  assert.equal(localStorage.getItem('lumi.book2.v2'), null);
  assert.equal(Save.loadMap('heart', (raw) => raw ?? {}).stage, undefined);
  assert.equal(Save.load('walk').visits, 2);
});

test('Книга II: пошкоджений слот блокує запис, а не стає порожньою новою грою', () => {
  localStorage.setItem('lumi.book2.v2', JSON.stringify({ raw: '{', legacy: null, generation: null }));
  const s = Book2.loadBook2();
  assert.deepEqual(s, blank);
  s.ford.stage = 1;
  assert.equal(Book2.storeBook2(s), false);
  assert.equal(Book2.wipeBook2(s, Book2.book2State), false);
});

test('Книга II: v2 з голого старого ключа не читається й не перезаписується', () => {
  const old = JSON.stringify({ v: 2, ford: { stage: 1, visits: 1, pulses: [true, false, false] } });
  localStorage.setItem('lumi.book2.v1', old);
  assert.deepEqual(Book2.loadBook2(), blank);
  const state = Book2.loadBook2();
  assert.equal(Book2.storeBook2(state), false);
  assert.equal(localStorage.getItem('lumi.book2.v1'), old);
  assert.equal(localStorage.getItem('lumi.book2.v2'), null);
});

test('Книга II: пряме зниження v2 до v1 відхиляється без зміни байтів', () => {
  const s = Book2.enterBook2();
  s.ford.stage = 1;
  s.ford.pulses[1] = true;
  assert.equal(Book2.storeBook2(s), true);
  const source = Book2.loadBook2(),
    bytes = localStorage.getItem('lumi.book2.v2'),
    v1 = { v: 1, ford: { stage: 0, visits: 3 } };
  assert.equal(Save.storeMap('book2', v1, source), false);
  assert.equal(localStorage.getItem('lumi.book2.v2'), bytes);
  assert.equal(Save.saveExit(source, v1), false);
  assert.equal(
    Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).some((k) => k.startsWith('lumi.exit.')),
    false,
  );
  assert.deepEqual(Book2.loadBook2(), { v: 2, ford: { stage: 1, visits: 1, pulses: [false, true, false] } });
});

test('Книга II: v1-запис можна оновити до v2, а відкладений вихід v1→v2 приймається', () => {
  localStorage.setItem('lumi.book2.v1', JSON.stringify({ v: 1, ford: { stage: 1, visits: 2 } }));
  const source = Book2.loadBook2(),
    next = { ...source, ford: { ...source.ford, pulses: [true, false, false] } };
  assert.equal(Save.saveExit(source, next), 'queued');
  assert.ok(Save.store(Save.load())); // черга виконує recover()
  assert.deepEqual(Book2.loadBook2(), { v: 2, ford: { stage: 1, visits: 2, pulses: [true, false, false] } });
});

test('Книга II: queued v2→v1 не публікується навіть в обхід saveExit', () => {
  const s = Book2.enterBook2();
  s.ford.stage = 1;
  s.ford.pulses[0] = true;
  assert.equal(Book2.storeBook2(s), true);
  const env = JSON.parse(localStorage.getItem('lumi.book2.v2')),
    v2raw = env.raw,
    v1raw = JSON.stringify({ v: 1, ford: { stage: 0, visits: 0 } });
  localStorage.setItem(
    'lumi.exit.test',
    JSON.stringify({ key: 'lumi.book2.v1', raw: v2raw, generation: env.generation, next: v1raw }),
  );
  assert.ok(Save.store(Save.load())); // recover() бачить заявку й відкидає зниження
  assert.equal(JSON.parse(localStorage.getItem('lumi.book2.v2')).raw, v2raw);
  assert.equal(localStorage.getItem('lumi.exit.test'), null);
});

test('Книга II: v2 в активній обгортці працює й з профілем @id', () => {
  const state = { v: 2, ford: { stage: 1, visits: 2, pulses: [true, false, true] } },
    envelope = { raw: JSON.stringify(state), legacy: null, generation: '7:0' };
  localStorage.setItem('lumi.profile.reset', '7');
  localStorage.setItem('lumi.book2.v2@7', JSON.stringify(envelope));
  assert.deepEqual(Book2.loadBook2(), state);
  // Без активної обгортки профілю голий старий ключ не є джерелом.
  localStorage.removeItem('lumi.book2.v2@7');
  localStorage.setItem('lumi.book2.v1', JSON.stringify({ v: 1, ford: { stage: 1, visits: 1 } }));
  assert.deepEqual(Book2.loadBook2(), blank);
});

test('Книга II: після скидання нове покоління знову приймає v1 і мігрує його у v2', () => {
  const s = Book2.enterBook2();
  s.ford.stage = 2;
  s.ford.pulses = [true, true, true];
  assert.equal(Book2.storeBook2(s), true);
  const fresh = Book2.wipeBook2(Book2.loadBook2(), Book2.book2State);
  assert.deepEqual(fresh, blank);
  const source = Book2.loadBook2();
  assert.equal(Save.storeMap('book2', { v: 1, ford: { stage: 1, visits: 2 } }, source), true);
  assert.deepEqual(Book2.loadBook2(), { v: 2, ford: { stage: 1, visits: 2, pulses: [false, false, false] } });
});
