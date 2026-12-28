// Гніздо озера: окреме сховище, яке «Почати знову» не чіпає, а «Забути все» прибирає разом з усім профілем. Чиста логіка, без Three.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadLakeNest, storeLakeNest, loadMap, storeMap, wipeMap, wipe, MAPS } from '../web/js/save.js';
import { createLake, lakeState } from '../web/js/lake.js';
import * as W from '../web/js/lake-world.js';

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

// Мушлі «Усе знайдено» живуть у lumi.lake.v1, поруч із got/misses, а не в окремому ключі гнізда:
// на відміну від гнізда, вони мають скидатися разом з рештою прогресу мапи при «Почати знову».
test('мушлі: лежать у lumi.lake.v2, не чіпають lumi.lake.nest.v2 і не зачіпаються ним', () => {
  const ls = fakeStorage();
  withStorage(ls, () => {
    storeLakeNest(GRASS_A);
    const G = createLake(); G.step({ x: GRASS_A[0] + 90, z: GRASS_A[1], y: 0, vx: 0, vz: 0, grounded: true }, 1 / 60); // точка поза мушлями, лише щоб крок пройшов
    storeMap('lake', G.state({ x: 0, z: 0 }));
    assert.deepEqual(loadLakeNest(), GRASS_A, 'гніздо ціле після запису прогресу мапи');
    assert.ok(ls.getItem('lumi.lake.v2'), 'прогрес мапи записано окремо від гнізда');
  });
});
test('мушлі: «Почати знову» скидає зібрані мушлі разом з рештою прогресу мапи, а гніздо лишає', () => {
  const ls = fakeStorage();
  withStorage(ls, () => {
    storeLakeNest(GRASS_B);
    const S = lakeState({ v: 1, got: [1, 1, 1], done: true, shells: [1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] });
    storeMap('lake', S);
    assert.equal(loadMap('lake', lakeState).shells.filter(Boolean).length, 2, 'прочитали збережені мушлі');
    wipeMap('lake');
    assert.equal(loadMap('lake', lakeState).shells.filter(Boolean).length, 0, 'мушлі скинуто разом з прогресом мапи');
    assert.deepEqual(loadLakeNest(), GRASS_B, 'гніздо не зачепило скидання мушель');
  });
});
test('спогади: лежать у lumi.lake.v2, не чіпають lumi.lake.nest.v2 і не зачіпаються ним', () => {
  const ls = fakeStorage();
  withStorage(ls, () => {
    storeLakeNest(GRASS_A);
    const G = createLake(); G.step({ x: W.MEMORIES[0].x, z: W.MEMORIES[0].z, y: W.MEMORIES[0].y + 0.3, vx: 0, vz: 0, grounded: true }, 1 / 60);
    storeMap('lake', G.state({ x: 0, z: 0 }));
    assert.deepEqual(loadLakeNest(), GRASS_A, 'гніздо ціле після запису прогресу мапи зі спогадом');
    assert.equal(loadMap('lake', lakeState).memories.filter(Boolean).length, 1, 'спогад записано разом з прогресом мапи, не в гнізді');
  });
});
test('спогади: «Почати знову» скидає знайдені спогади разом з рештою прогресу мапи, а гніздо лишає', () => {
  const ls = fakeStorage();
  withStorage(ls, () => {
    storeLakeNest(GRASS_B);
    const S = lakeState({ v: 1, got: [1, 1, 1], done: true, memories: [1, 1, 0] });
    storeMap('lake', S);
    assert.equal(loadMap('lake', lakeState).memories.filter(Boolean).length, 2, 'прочитали збережені спогади');
    wipeMap('lake');
    assert.equal(loadMap('lake', lakeState).memories.filter(Boolean).length, 0, 'спогади скинуто разом з прогресом мапи');
    assert.deepEqual(loadLakeNest(), GRASS_B, 'гніздо не зачепило скидання спогадів');
  });
});
test('гніздо й «Усе знайдено» не залежать одне від одного в жодний бік', () => {
  const ls = fakeStorage();
  withStorage(ls, () => {
    const S = lakeState({ v: 1, got: [1, 1, 1], done: true, shells: Array(20).fill(1), memories: [1, 1, 1] });
    storeMap('lake', S); // усе знайдено, гніздо ще не ставили
    assert.equal(loadLakeNest(), null, 'саме «Усе знайдено» не створює гніздо само собою');
    storeLakeNest(GRASS_A); // тепер ставимо гніздо
    const after = loadMap('lake', lakeState);
    assert.equal(after.shells.filter(Boolean).length, 20, 'гніздо не чіпає мушлі');
    assert.equal(after.memories.filter(Boolean).length, 3, 'гніздо не чіпає спогади');
  });
});
