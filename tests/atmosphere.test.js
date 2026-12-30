import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ATMO } from '../web/js/config.js';
import { atmoFlag, resolveAtmosphere, ATMOSPHERE_PROFILES } from '../web/js/atmosphere.js';

const T = ATMO.tree;
const on = (over = {}) => ({ flag: true, finale: true, dawn: 1, distance: 5, quality: 'high', calm: false, play: true, walking: false, ...over });

test('atmoFlag: лише точне atmo=tree у рядку запиту', () => {
  assert.equal(atmoFlag('?atmo=tree'), true);
  assert.equal(atmoFlag('?x=1&atmo=tree'), true);
  assert.equal(atmoFlag('atmo=tree'), true);
  for (const s of ['', '?atmo=', '?atmo=Tree', '?atmo=tree%20', '?atmo=trees', '?atmo=off', '?atmo=tree&atmo=off', '?other=tree', null, undefined])
    assert.equal(atmoFlag(s), false, String(s));
});

test('резолвер: без прапорця, не у фіналі, у прогулянці або не в грі — null', () => {
  assert.equal(resolveAtmosphere(), null);
  assert.equal(resolveAtmosphere(on({ flag: false })), null);
  assert.equal(resolveAtmosphere(on({ finale: false })), null);
  assert.equal(resolveAtmosphere(on({ walking: true })), null);
  assert.equal(resolveAtmosphere(on({ play: false })), null);
  assert.equal(resolveAtmosphere(on({ finale: 'yes' })), null);
});

test('резолвер: світанок і відстань — точні межі', () => {
  assert.equal(resolveAtmosphere(on({ dawn: T.dawnMin - 0.001 })), null);
  assert.notEqual(resolveAtmosphere(on({ dawn: T.dawnMin })), null);
  assert.notEqual(resolveAtmosphere(on({ dawn: 1 })), null);
  for (const dawn of [NaN, Infinity, -1, '1', null]) assert.equal(resolveAtmosphere(on({ dawn })), null);
  assert.equal(resolveAtmosphere(on({ distance: T.radius + 0.01 })), null);
  assert.notEqual(resolveAtmosphere(on({ distance: T.radius })), null);
  for (const distance of [NaN, Infinity, -1, '5', null]) assert.equal(resolveAtmosphere(on({ distance })), null);
});

test('резолвер: якість визначає профіль і не просить вимкнених ефектів', () => {
  const low = resolveAtmosphere(on({ quality: 'low' }));
  const mobile = resolveAtmosphere(on({ quality: 'mobile' }));
  const medium = resolveAtmosphere(on({ quality: 'medium' }));
  const high = resolveAtmosphere(on({ quality: 'high' }));
  assert.equal(low, ATMOSPHERE_PROFILES.low);
  assert.equal(mobile, ATMOSPHERE_PROFILES.low, 'mobile не має окремого важчого профілю');
  assert.equal(low.bloom, null);
  assert.equal(low.aoK, 1);
  assert.equal(low.rayK, 1);
  assert.equal(medium.bloom.join(','), T.bloom.join(','));
  assert.equal(medium.rayK, T.rayK);
  assert.equal(medium.aoK, 1, 'medium не має AO');
  assert.equal(high.bloom.join(','), T.bloom.join(','));
  assert.equal(high.rayK, T.rayK);
  assert.equal(high.aoK, T.aoK);
  for (const p of [low, medium, high]) {
    for (const [k, v] of Object.entries(p)) {
      if (k === 'bloom') continue;
      if (typeof v === 'string') assert.match(v, /^#[0-9a-f]{6}$/i, k);
      else assert.ok(Number.isFinite(v), k);
    }
  }
});

test('резолвер: профіль статичний, заморожений і серіалізовний; calm його не змінює', () => {
  const a = resolveAtmosphere(on());
  const b = resolveAtmosphere(on({ calm: true }));
  assert.equal(a, b, 'той самий заморожений обʼєкт, без алокацій щокадру');
  assert.ok(Object.isFrozen(a));
  assert.ok(Object.isFrozen(a.bloom));
  assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify({ ...ATMOSPHERE_PROFILES.high, bloom: [...ATMOSPHERE_PROFILES.high.bloom] })));
  // Повторні виклики не мутуять профіль і повертають той самий результат.
  resolveAtmosphere(on({ quality: 'low' }));
  assert.equal(resolveAtmosphere(on()), a);
});

test('атмосфера: чистий модуль без Three.js, DOM, сховища й мережі', () => {
  const src = readFileSync(new URL('../web/js/atmosphere.js', import.meta.url), 'utf8');
  for (const bad of ['three', 'document', 'localStorage', 'sessionStorage', 'window', 'fetch', 'innerHTML'])
    assert.equal(src.includes(bad), false, bad);
  assert.deepEqual([...src.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]), ['./config.js']);
});
