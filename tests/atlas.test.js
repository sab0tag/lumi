import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { road, atlas, current, SOON } from '../web/js/road.js';
import { sanitize } from '../web/js/save.js';
import { fresh } from '../tools/offline.js';
const DONE = { forest: { v: 1, k: [3, 4, 5, 6], visits: 1 }, lake: { v: 1, got: [1, 1, 1], done: true, visits: 1 }, village: { v: 1, lit: [true, true, true, true], visits: 1 }, isles: { v: 1, mills: [true, true, true], arch: true, visits: 1 }, night: { v: 1, stage: 7, visits: 1 }, heart: { v: 1, stage: 7, visits: 1 } };
const V = sanitize({ v: 1, stones: [0, 1, 2], finale: true, visits: 3, chapter: { q: [2, 2, 2], got: [[0, 1, 2], [0, 1, 2], [0, 1, 2]] } }), order = Object.keys(DONE);
const see = (v, ids = []) => atlas(v, road((id, read) => read(ids.includes(id) ? DONE[id] : null)));
test('мапа світу: відкрито лише те, до чого дійшли; незроблене завжди під замком', () => {
  assert.deepEqual(see(sanitize(null)).map((p) => p.state), ['open', 'shut', 'shut', 'shut', 'shut', 'shut', 'shut']);
  for (let n = 0; n <= order.length; n++) { const a = see(V, order.slice(0, n)), s = a.map((p) => p.state); assert.deepEqual(s, ['done', ...order.map((_, i) => (i < n ? 'done' : i === n ? 'open' : 'shut'))]); assert.equal(current(a).id, order[n] ?? 'valley'); }
  for (const p of see(V, order)) assert.equal(!!p.url, p.state !== 'soon'); assert.equal(see(sanitize(null))[1].after, 'Долина Пробудження'); assert.equal(SOON.length, 0);
});
test('мапа світу: де вже були, туди можна, навіть якщо долину почато знову', () => assert.deepEqual(see(sanitize(null), ['forest']).slice(0, 3).map((p) => p.state), ['open', 'done', 'open']));
test('гра працює без мережі: перелік файлів свіжий, зовнішніх адрес немає', () => {
  assert.ok(fresh(), 'перелік застарів: npm run offline');
  for (const f of ['index', 'forest', 'map', 'atlas', 'site', 'memories']) assert.doesNotMatch(fs.readFileSync(new URL(`../web/${f}.html`, import.meta.url), 'utf8').replaceAll('http://www.w3.org', ''), /(src|href|:)\s*=?\s*"https?:/, f);
});
