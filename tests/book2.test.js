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

test('Книга II: версія, поля й лічильник заходів перевіряються при читанні', () => {
  const blank = { v: 1, ford: { stage: 0, visits: 0 } };
  for (const raw of [null, undefined, {}, { v: 2 }, { v: 1, ford: null }, 'x', []])
    assert.deepEqual(Book2.book2State(raw), blank);
  assert.deepEqual(Book2.book2State({ v: 1, ford: { stage: 1, visits: 7, pos: [0, 0], extra: true } }), {
    v: 1,
    ford: { stage: 1, visits: 7 },
  });
  for (const stage of [-1, 2, '1', true, 1.5]) assert.equal(Book2.fordState({ stage }).stage, 0);
  for (const visits of [-1, 0, 1.5, '2', null]) assert.equal(Book2.fordState({ visits }).visits, 0);
  assert.equal(Book2.fordState({ visits: 1e12 }).visits, 1e6);
});

test('Скляний брід: захід і завершений етап переживають запис без втрати інших полів Книги II', () => {
  const first = Book2.enterBook2();
  assert.deepEqual(first, { v: 1, ford: { stage: 0, visits: 1 } });
  first.ford.stage = 1;
  assert.equal(Book2.storeBook2(first), true);
  const saved = Book2.loadBook2();
  assert.deepEqual(saved, { v: 1, ford: { stage: 1, visits: 1 } });
  assert.equal(Book2.enterBook2(saved).ford.visits, 2);
  assert.equal(saved.ford.stage, 1);
  assert.deepEqual(Book2.loadBook2(), { v: 1, ford: { stage: 1, visits: 1 } });
});

test('Книга II: власний запис, скидання й заборона пізнього запису зі старої вкладки', () => {
  localStorage.setItem('lumi.heart.v1', JSON.stringify({ v: 1, stage: 7, visits: 2 }));
  const a = Book2.enterBook2();
  a.ford.stage = 1;
  assert.equal(Book2.storeBook2(a), true);
  assert.deepEqual(Book2.loadBook2(), { v: 1, ford: { stage: 1, visits: 1 } });
  const b = Book2.loadBook2(),
    c = Book2.loadBook2();
  b.ford.visits = 3;
  assert.equal(Book2.storeBook2(b), true);
  c.ford.visits = 4;
  assert.equal(Book2.storeBook2(c), false);
  const fresh = Book2.wipeBook2(Book2.loadBook2(), Book2.book2State);
  assert.deepEqual(fresh, { v: 1, ford: { stage: 0, visits: 0 } });
  assert.equal(Book2.storeBook2(c), false);
  assert.deepEqual(Book2.loadBook2(), { v: 1, ford: { stage: 0, visits: 0 } });
  assert.equal(Save.loadMap('heart', (raw) => raw ?? {}).stage, 7);
});

test('Книга II: невдалий запис не губить підтверджений стан і дозволяє повтор', () => {
  const s = Book2.loadBook2();
  s.ford.stage = 1;
  const set = localStorage.setItem;
  localStorage.setItem = (key, value) => {
    if (key === 'lumi.book2.v2') throw Error('quota');
    set(key, value);
  };
  assert.equal(Book2.storeBook2(s), false);
  assert.deepEqual(Book2.loadBook2(), { v: 1, ford: { stage: 0, visits: 0 } });
  localStorage.setItem = set;
  assert.equal(Book2.storeBook2(s), true);
  assert.deepEqual(Book2.loadBook2(), { v: 1, ford: { stage: 1, visits: 0 } });
});

test('Забути все прибирає Книгу II, але не чіпає окрему прогулянку', () => {
  const heart = Save.loadMap('heart', (raw) => raw ?? { v: 1, stage: 0, visits: 0 });
  heart.stage = 7;
  heart.visits = 1;
  assert.ok(Save.storeMap('heart', heart, heart));
  const book = Book2.enterBook2();
  book.ford.stage = 1;
  assert.ok(Book2.storeBook2(book));
  const walk = Save.load('walk');
  walk.visits = 2;
  assert.ok(Save.store(walk, 'walk'));
  assert.ok(Save.wipe(Save.load()));
  assert.deepEqual(Book2.loadBook2(), { v: 1, ford: { stage: 0, visits: 0 } });
  assert.equal(localStorage.getItem('lumi.book2.v2'), null);
  assert.equal(Save.loadMap('heart', (raw) => raw ?? {}).stage, undefined);
  assert.equal(Save.load('walk').visits, 2);
});

test('Книга II: пошкоджений слот блокує запис, а не стає порожньою новою грою', () => {
  localStorage.setItem('lumi.book2.v2', JSON.stringify({ raw: '{', legacy: null, generation: null }));
  const s = Book2.loadBook2();
  assert.deepEqual(s, { v: 1, ford: { stage: 0, visits: 0 } });
  s.ford.stage = 1;
  assert.equal(Book2.storeBook2(s), false);
  assert.equal(Book2.wipeBook2(s, Book2.book2State), false);
});
