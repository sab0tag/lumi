// Право на контент, прогрес глави й режим входу — три різні речі, зведені в canEnter(). Чиста логіка, без Three.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { canEnter, atlas, road, STOPS } from '../web/js/road.js';
import { sanitize, isGuest, setGuest } from '../web/js/save.js';

const DONE = { forest: { v: 1, k: [3, 4, 5, 6], visits: 1 }, lake: { v: 1, got: [1, 1, 1], done: true, visits: 1 }, village: { v: 1, lit: [true, true, true, true], visits: 1 }, isles: { v: 1, mills: [true, true, true], arch: true, visits: 1 }, night: { v: 1, stage: 7, visits: 1 }, heart: { v: 1, stage: 7, visits: 1 } };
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
  for (const id of ['forest', 'lake', 'village', 'isles', 'night', 'heart']) assert.equal(canEnter(id, { valley: V, stops: doneAll }).reason, 'done');
});

test('canEnter: повторний вхід у те саме селище — village перевіряє порядок через попередню зупинку, не лише долину', () => {
  const afterLake = stopsWith({ forest: DONE.forest, lake: DONE.lake });
  assert.deepEqual(canEnter('village', { valley: sanitize(null), stops: afterLake }), { allowed: true, reason: 'next-in-order' });
  assert.deepEqual(canEnter('isles', { valley: sanitize(null), stops: afterLake }), { allowed: false, reason: 'locked' });
});

test('гість: доступна лише долина, навіть якщо мапа вже пройдена чи бачена в реальному збереженні', () => {
  const doneAll = stopsWith(DONE);
  assert.deepEqual(canEnter('valley', { valley: V, stops: doneAll }, 'guest'), { allowed: true, reason: 'valley' });
  for (const id of ['forest', 'lake', 'village', 'isles', 'night', 'heart']) assert.deepEqual(canEnter(id, { valley: V, stops: doneAll }, 'guest'), { allowed: false, reason: 'guest-locked' });
  const empty = stopsWith();
  assert.deepEqual(canEnter('lake', { valley: sanitize(null), stops: empty }, 'guest'), { allowed: false, reason: 'guest-locked' });
});

test('гість: озеро лишається зачиненим, навіть коли там уже «Усе знайдено» (20 мушель і 3 спогади)', () => {
  const lakeAllFound = { v: 1, got: [1, 1, 1], done: true, shells: Array(20).fill(1), memories: [1, 1, 1], full: true, visits: 1 };
  const doneAll = stopsWith({ ...DONE, lake: lakeAllFound });
  assert.deepEqual(canEnter('lake', { valley: V, stops: doneAll }, 'guest'), { allowed: false, reason: 'guest-locked' });
  assert.deepEqual(canEnter('lake', { valley: V, stops: doneAll }, 'story'), { allowed: true, reason: 'done' }); // звичайний режим тим часом заходить без проблем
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

const fakeStorage = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), has: (k) => m.has(k) }; };

test('старе lumi.v1 (без chapter) і стара спільна позначка гостя разом: прогрес цілий, перший isGuest() — false', () => {
  const ls = fakeStorage(), ss = fakeStorage();
  const oldSave = { v: 1, stones: [0, 1], visits: 7, bonds: { Совеня: 2 } }; // формат до запровадження chapter/guest
  ls.setItem('lumi.v1', JSON.stringify(oldSave)); ls.setItem('lumi.guest.v1', '1'); // стара версія могла лишити обидва
  withStorage(ls, ss, () => {
    const loaded = sanitize(JSON.parse(ls.getItem('lumi.v1')));
    assert.equal(loaded.visits, 7); assert.deepEqual(loaded.stones, [0, 1]); assert.equal(loaded.bonds['Совеня'], 2); // нічого не втрачено
    assert.equal(isGuest(), false); // перший виклик: старий прапорець нікого не робить гостем заднім числом
    assert.equal(JSON.parse(ls.getItem('lumi.v1')).visits, 7); // lumi.v1 не чіпали при прибиранні застарілого ключа
  });
});
const withStorage = (ls, ss, f) => { const pl = globalThis.localStorage, ps = globalThis.sessionStorage; globalThis.localStorage = ls; globalThis.sessionStorage = ss; try { f(); } finally { globalThis.localStorage = pl; globalThis.sessionStorage = ps; } };

test('isGuest/setGuest: прапорець вкладки, окремий від lumi.v1, вмикається й вимикається явно', () => {
  const ls = fakeStorage(), ss = fakeStorage();
  withStorage(ls, ss, () => {
    assert.equal(isGuest(), false);
    setGuest(true); assert.equal(isGuest(), true); assert.equal(ls.has('lumi.v1'), false); assert.equal(ls.has('lumi.guest.v1'), false);
    setGuest(false); assert.equal(isGuest(), false);
  });
});

test('старий прапорець у localStorage на чистій вкладці: прибираємо, а не всиновлюємо — перший і другий isGuest() однаково false', () => {
  const ls = fakeStorage(), ss = fakeStorage(); ls.setItem('lumi.guest.v1', '1'); // так писала версія до цього виправлення, активної сесії цієї вкладки немає
  withStorage(ls, ss, () => {
    assert.equal(isGuest(), false); // саме ПЕРШИЙ виклик — дефект був у розбіжності першого й другого
    assert.equal(ls.getItem('lumi.guest.v1'), null); // застарілий ключ прибрано зі спільного сховища
    assert.equal(ss.getItem('lumi.guest.v1'), null); // і НЕ перенесено в sessionStorage цієї вкладки
    assert.equal(isGuest(), false); // другий виклик дає той самий результат — різниці більше немає
  });
});

test('старий прапорець у localStorage поруч із чинною гостьовою сесією вкладки: сесія не губиться', () => {
  const ls = fakeStorage(), ss = fakeStorage(); ss.setItem('lumi.guest.v1', '1'); ls.setItem('lumi.guest.v1', '1'); // ця вкладка вже гість, застарілий ключ теж лишився
  withStorage(ls, ss, () => {
    assert.equal(isGuest(), true); // перший виклик: чинна сесія вкладки головніша за застарілий ключ
    assert.equal(ls.getItem('lumi.guest.v1'), null); // застарілий ключ усе одно прибрано зі спільного сховища
    assert.equal(ss.getItem('lumi.guest.v1'), '1'); // сесія вкладки лишилась як була, не перезаписана
  });
});

test('дві вкладки: гість в одній не замикає штатну гру в іншій, і навпаки', () => {
  const ls = fakeStorage(), ssA = fakeStorage(), ssB = fakeStorage();
  const prevL = globalThis.localStorage, prevS = globalThis.sessionStorage;
  globalThis.localStorage = ls;
  try {
    globalThis.sessionStorage = ssA; setGuest(true); assert.equal(isGuest(), true); // вкладка A: гість
    globalThis.sessionStorage = ssB; assert.equal(isGuest(), false); // вкладка B: своя сесія, не гість
    setGuest(false); // штатний старт сюжету у вкладці B
    globalThis.sessionStorage = ssA; assert.equal(isGuest(), true); // вкладка A лишається гостем — її ніхто не чіпав
  } finally { globalThis.localStorage = prevL; globalThis.sessionStorage = prevS; }
});

test('STOPS і road() лишаються джерелом порядку для canEnter: немає другого списку мап', () => {
  assert.deepEqual(STOPS.map((s) => s.id), ['forest', 'lake', 'village', 'isles', 'night', 'heart']);
});
