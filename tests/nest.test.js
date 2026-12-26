// Гніздо озера: окреме сховище, яке «Почати знову» не чіпає, а «Забути все» прибирає разом з усім профілем. Чиста логіка, без Three.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadLakeNest, storeLakeNest, wipeMap, wipe, MAPS } from '../web/js/save.js';

// Справжні перевірені точки трави на березі озера (ті самі, що й у tests/lake.test.js і живих Chrome-сценаріях):
// sanitizeNest тепер звіряє збережену позицію з реальною геометрією (lake-world.js), тож довільні числа
// в тестах уже не проходять — лише місця, де W.surfaceAt() справді повертає 'grass'.
const GRASS_A = [32, 0], GRASS_B = [-32, 0];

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

test('гніздо: регресія на приймання — недосяжна (підроблена чи пошкоджена) позиція в сховищі не ламає завантаження', () => {
  const ls = fakeStorage();
  withStorage(ls, () => {
    ls.setItem('lumi.lake.nest.v1', JSON.stringify([9999, 9999])); assert.equal(loadLakeNest(), null, 'за межами мапи');
    ls.setItem('lumi.lake.nest.v1', JSON.stringify([4.95, 25.21])); assert.equal(loadLakeNest(), null, 'саме та точка над водою зі звіту приймання');
    ls.setItem('lumi.lake.nest.v1', JSON.stringify([0, 0])); assert.equal(loadLakeNest(), null, 'камінь-дais у центрі, не трава');
  });
});

test('гніздо: зберігається й читається на справжній траві', () => {
  const ls = fakeStorage();
  withStorage(ls, () => {
    assert.equal(storeLakeNest(GRASS_A), true);
    assert.deepEqual(loadLakeNest(), GRASS_A);
  });
});

test('гніздо: регресія на приймання — відмова запису (переповнене чи недоступне сховище) не прикидається успіхом', () => {
  const ls = fakeStorage(); const boom = () => { throw new DOMException('quota exceeded', 'QuotaExceededError'); };
  withStorage(ls, () => {
    const real = ls.setItem; ls.setItem = boom;
    assert.equal(storeLakeNest(GRASS_A), false, 'storeLakeNest чесно повертає false, а не ковтає помилку мовчки');
    ls.setItem = real; // сховище знову працює — саме так виглядає «гравець може спробувати ще раз»
    assert.equal(loadLakeNest(), null, 'нічого не записалось, тож і читати нічого — не лишає половинчастого стану');
    assert.equal(storeLakeNest(GRASS_A), true, 'повторна спроба тим самим шляхом вдається');
    assert.deepEqual(loadLakeNest(), GRASS_A);
  });
});

test('гніздо: «Почати знову» (wipeMap) не чіпає гніздо, хоча стирає прогрес мапи — саме так переживає повтор глави', () => {
  const ls = fakeStorage();
  withStorage(ls, () => {
    storeLakeNest(GRASS_A); ls.setItem('lumi.lake.v1', JSON.stringify({ v: 1, got: [1, 1, 1], done: true }));
    wipeMap('lake');
    assert.equal(ls.getItem('lumi.lake.v1'), null, 'прогрес мапи стерто');
    assert.deepEqual(loadLakeNest(), GRASS_A, 'гніздо лишилось');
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
    storeLakeNest(GRASS_B); for (const id of MAPS) ls.setItem(`lumi.${id}.v1`, '{}'); ls.setItem('lumi.v1', '{}');
    wipe();
    assert.equal(loadLakeNest(), null, 'гніздо прибрано разом з усім');
    for (const id of MAPS) assert.equal(ls.getItem(`lumi.${id}.v1`), null);
    assert.equal(ls.getItem('lumi.v1'), null);
  });
});

test('гніздо на межі трави: точне місце переживає повтор, округлене вже на стежці', () => {
  withStorage(fakeStorage(), () => {
    const pos = [5, 28.564];
    assert.equal(storeLakeNest(pos), true);
    assert.deepEqual(loadLakeNest(), pos);
    assert.equal(storeLakeNest([5, 28.56]), false);
    wipeMap('lake');
    assert.deepEqual(loadLakeNest(), pos);
  });
});
