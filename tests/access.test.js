// Право на контент, прогрес глави й режим входу — три різні речі, зведені в canEnter(). Чиста логіка, без Three.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { canEnter, atlas, road, STOPS } from '../web/js/road.js';
import { sanitize, isGuest, setGuest } from '../web/js/save.js';

const DONE = { forest: { v: 1, k: [3, 4, 5, 6], visits: 1 }, lake: { v: 1, got: [1, 1, 1], done: true, visits: 1 }, village: { v: 1, lit: [true, true, true, true], visits: 1 }, isles: { v: 1, mills: [true, true, true], arch: true, visits: 1 } };
const SEEN = { lake: { v: 1, got: [0, 0, 0], done: false, visits: 1 } }; // був, але не пройшов
const V = sanitize({ v: 1, stones: [0, 1, 2], finale: true, visits: 3, chapter: { q: [2, 2, 2], got: [[0, 1, 2], [0, 1, 2], [0, 1, 2]] } });
const stopsWith = (raw = {}) => road((id, read) => read(raw[id] ?? null));

test('canEnter: долина завжди відкрита, озеро — лише коли ліс пройдено', () => {
  const empty = stopsWith();
  assert.deepEqual(canEnter('valley', { valley: sanitize(null), stops: empty }), { allowed: true, reason: 'valley' });
  assert.deepEqual(canEnter('lake', { valley: sanitize(null), stops: empty }), { allowed: false, reason: 'locked' });
  const afterForest = stopsWith({ forest: DONE.forest });
  assert.deepEqual(canEnter('lake', { valley: sanitize(null), stops: afterForest }), { allowed: true, reason: 'next-in-order' });
  assert.deepEqual(canEnter('forest', { valley: sanitize(null), stops: afterForest }), { allowed: true, reason: 'done' });
});

test('canEnter: пройдену чи вже бачену мапу завжди можна відкрити знову (штатний прямий вхід)', () => {
  const seenLake = stopsWith(SEEN); // озеро відкрили прямим посиланням, ліс не пройдено
  assert.deepEqual(canEnter('lake', { valley: sanitize(null), stops: seenLake }, 'story'), { allowed: true, reason: 'seen' });
  const doneAll = stopsWith(DONE);
  for (const id of ['forest', 'lake', 'village', 'isles']) assert.equal(canEnter(id, { valley: V, stops: doneAll }).reason, 'done');
});

test('canEnter: повторний вхід у те саме селище — village перевіряє порядок через попередню зупинку, не лише долину', () => {
  const afterLake = stopsWith({ forest: DONE.forest, lake: DONE.lake });
  assert.deepEqual(canEnter('village', { valley: sanitize(null), stops: afterLake }), { allowed: true, reason: 'next-in-order' });
  assert.deepEqual(canEnter('isles', { valley: sanitize(null), stops: afterLake }), { allowed: false, reason: 'locked' });
});

test('гість: доступна лише долина, навіть якщо мапа вже пройдена чи бачена в реальному збереженні', () => {
  const doneAll = stopsWith(DONE);
  assert.deepEqual(canEnter('valley', { valley: V, stops: doneAll }, 'guest'), { allowed: true, reason: 'valley' });
  for (const id of ['forest', 'lake', 'village', 'isles']) assert.deepEqual(canEnter(id, { valley: V, stops: doneAll }, 'guest'), { allowed: false, reason: 'guest-locked' });
  const empty = stopsWith();
  assert.deepEqual(canEnter('lake', { valley: sanitize(null), stops: empty }, 'guest'), { allowed: false, reason: 'guest-locked' });
});

test('мапа світу в гостьовому режимі: усе, крім долини, стоїть зачиненим — спроба обходу прямим входом нічого не дає', () => {
  const doneAll = stopsWith(DONE); // навіть повністю пройдена гра
  const guest = atlas(V, doneAll, 'guest'), story = atlas(V, doneAll, 'story');
  assert.equal(guest[0].state, 'done'); // долина показана як є
  assert.deepEqual(guest.slice(1, 5).map((p) => p.state), ['shut', 'shut', 'shut', 'shut']);
  assert.deepEqual(guest.slice(1, 5).map((p) => p.reason), ['guest-locked', 'guest-locked', 'guest-locked', 'guest-locked']);
  // звичайний режим з тим самим прогресом лишається як і раніше: усе пройдено
  assert.deepEqual(story.slice(1, 5).map((p) => p.state), ['done', 'done', 'done', 'done']);
});

test('озеро до й після лісу: звичайний атлас не змінився', () => {
  const noForest = atlas(sanitize(null), stopsWith()), withForest = atlas(sanitize(null), stopsWith({ forest: DONE.forest }));
  assert.equal(noForest.find((p) => p.id === 'lake').state, 'shut');
  assert.equal(withForest.find((p) => p.id === 'lake').state, 'open');
});

test('старе збереження без нових полів лишається звичайним гравцем, не гостем', () => {
  assert.equal(isGuest(), false); // немає прапорця в сховищі — не гість
  const v = sanitize({ v: 1, stones: [0, 1], visits: 2 }); // старий формат без chapter/guest
  assert.equal(v.visits, 2); assert.equal(v.stones.length, 2);
});

test('isGuest/setGuest: прапорець окремий від lumi.v1, вмикається й вимикається явно', () => {
  const store = new Map();
  const fake = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  const prev = globalThis.localStorage; globalThis.localStorage = fake;
  try {
    assert.equal(isGuest(), false);
    setGuest(true); assert.equal(isGuest(), true); assert.equal(store.has('lumi.v1'), false);
    setGuest(false); assert.equal(isGuest(), false);
  } finally { globalThis.localStorage = prev; }
});

test('STOPS і road() лишаються джерелом порядку для canEnter: немає другого списку мап', () => {
  assert.deepEqual(STOPS.map((s) => s.id), ['forest', 'lake', 'village', 'isles']);
});
