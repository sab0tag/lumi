import test from 'node:test';
import assert from 'node:assert/strict';
import { STOPS, road, ahead, after, link, internalEntry } from '../web/js/road.js';
import { MAPS, sanitize } from '../web/js/save.js';
test('автоматичний вхід лише з відомих місць світу', () => {
  for (const id of ['site', 'atlas', 'valley', ...STOPS.map((stop) => stop.id)]) {
    assert.equal(internalEntry('?from=' + id), true);
  }
  for (const query of ['', '?from', '?from=unknown', '?from=//elsewhere', '?from=https://example.org', '?from=site%26x']) {
    assert.equal(internalEntry(query), false);
  }
});
const DONE = { forest: { v: 1, k: [3, 4, 5, 6], visits: 1 }, lake: { v: 1, got: [1, 1, 1], done: true, visits: 1 }, village: { v: 1, lit: [true, true, true, true], visits: 1 }, isles: { v: 1, mills: [true, true, true], arch: true, visits: 1 }, night: { v: 1, stage: 7, visits: 1 }, heart: { v: 1, stage: 7, visits: 1 } };
const has = (o) => road((id, read) => read(o[id] ?? null)), pick = (...ids) => Object.fromEntries(ids.map((i) => [i, DONE[i]]));
test('дорога: мапи відкриваються по черзі, брама веде до першої непройденої', () => {
  assert.deepEqual(STOPS.map((s) => s.id), MAPS); const order = STOPS.map((s) => s.id);
  for (let n = 0; n <= order.length; n++) { const r = has(pick(...order.slice(0, n))); assert.deepEqual(r.map((x) => x.done), order.map((_, i) => i < n)); assert.deepEqual(r.map((x) => x.open), order.map((_, i) => i <= n)); assert.equal(ahead(r).id, order[n] ?? 'forest'); if (n) assert.equal(after(r, order[n - 1])?.id, order[n]); if (n < order.length) assert.equal(after(r, order[n]), null); }
});
test('дорога: де вже були, туди можна й далі; зіпсовані збереження безпечні', () => {
  const r = has({ lake: { v: 1, visits: 2 } }); assert.ok(r[1].open && !r[2].open); assert.equal(ahead(r).id, 'forest'); for (const bad of [null, 5, 'x', [], { v: 9 }, { v: 1, visits: 'a' }]) assert.equal(ahead(has({ forest: bad, lake: bad, village: bad, isles: bad })).id, 'forest');
  assert.equal(link(STOPS[0], 'valley'), 'forest.html?from=valley'); assert.equal(link(STOPS[1], 'forest'), 'map.html?m=lake&from=forest'); assert.equal(sanitize(null).forest, false);
});
