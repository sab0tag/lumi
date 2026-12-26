// Каталог сайту: стабільні ідентифікатори книг і місцевостей, майбутні розділи без посилань. Чиста логіка.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BOOKS, PLACES, FUTURE, placeById } from '../web/js/catalog.js';
import { STOPS } from '../web/js/road.js';

test('каталог: книга I веде в гру, її місцевості йдуть у порядку дороги road.js', () => {
  assert.deepEqual(BOOKS.map((b) => b.id), ['book-1']);
  assert.equal(BOOKS[0].url, 'index.html');
  assert.deepEqual(PLACES.map((p) => p.id), ['valley', ...STOPS.map((s) => s.id)]);
  assert.ok(PLACES.every((p) => p.bookId === 'book-1'));
  assert.ok(PLACES.every((p) => typeof p.name === 'string' && p.name.length > 0));
});

test('каталог: майбутні розділи видно, але клікабельної пустишки немає — немає поля url', () => {
  assert.ok(FUTURE.length > 0);
  for (const f of FUTURE) { assert.equal(f.url, undefined); assert.ok(f.tease, f.id); assert.ok(f.name, f.id); }
  // нові книги й кімнати, а не дублі вже наявних місцевостей
  assert.ok(FUTURE.every((f) => !PLACES.some((p) => p.id === f.id)));
});

test('placeById знаходить місцевість каталогу за id, а на невідомий — undefined', () => {
  assert.equal(placeById('valley').name, 'Долина Пробудження');
  assert.equal(placeById('nowhere'), undefined);
});
