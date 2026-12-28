// Місток сайту до профілю й canEnter(): доступ завжди йде через road.js, каталог сам нічого не вирішує. Чиста логіка.
import test from 'node:test';
import assert from 'node:assert/strict';
import { placeState, placeUrl, hasStoryProgress, book1Done } from '../web/js/site-access.js';
import { PLACES } from '../web/js/catalog.js';
import { setGuest } from '../web/js/save.js';

const fakeStorage = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const withStorage = (f) => { const ls = fakeStorage(), ss = fakeStorage(), pl = globalThis.localStorage, ps = globalThis.sessionStorage; globalThis.localStorage = ls; globalThis.sessionStorage = ss; try { return f(ls, ss); } finally { globalThis.localStorage = pl; globalThis.sessionStorage = ps; } };

test('placeState: долина сайту завжди відкрита на чистому профілі, інші місцевості — зачинені', () => {
  withStorage(() => {
    assert.deepEqual(placeState('valley'), { allowed: true, reason: 'valley' });
    for (const p of PLACES.filter((p) => p.id !== 'valley')) assert.equal(placeState(p.id).reason, 'locked');
  });
});

test('placeUrl: без доступу — null, посилання на дозволену місцевість несе from для кнопки "назад"', () => {
  withStorage(() => {
    assert.equal(placeUrl('forest', 'site'), null);
    assert.equal(placeUrl('valley', 'site'), 'index.html?from=site');
  });
});

test('гостьовий режим: усе, крім долини, лишається зачиненим навіть прямим запитом каталогу', () => {
  withStorage(() => {
    setGuest(true);
    assert.equal(placeState('valley', 'guest').allowed, true);
    for (const p of PLACES.filter((p) => p.id !== 'valley')) assert.deepEqual(placeState(p.id, 'guest'), { allowed: false, reason: 'guest-locked' });
  });
});

test('hasStoryProgress: порожній профіль — нема чого продовжувати; після хоча б одного відвідування — є', () => {
  withStorage((ls) => {
    assert.equal(hasStoryProgress(), false);
    ls.setItem('lumi.v1', JSON.stringify({ v: 1, visits: 1 }));
    assert.equal(hasStoryProgress(), true);
  });
});

test('book1Done: false, доки не пройдено долину й усю дорогу; на чистому профілі — точно false', () => {
  withStorage(() => { assert.equal(book1Done(), false); });
});
