import test from 'node:test';
import assert from 'node:assert/strict';
import { LAKE, allFound, storyDone } from '../web/js/mission.js';
import * as W from '../web/js/lake-world.js';
import { RULE, createLake, lakeState, canNest, sanitizeNest, shellsFound, memoriesFound } from '../web/js/lake.js';
import { createPlayer, stepPlayer } from '../web/js/player.js';
const dt = 1 / 60, far = (p, o) => Math.hypot(p.x - o.x, p.z - o.z), still = { x: 0, z: 0, jump: false, hold: false };
/** Бот справжньої фізики: іде просто на точку; застряг — підстрибує й обходить, як дитина. */
function bot(G) {
  const p = createPlayer(W), log = [], tick = (i) => { stepPlayer(p, i, dt, 0, W); for (const e of G.step(p, dt)) log.push(e); };
  const walk = (o, r = 0.5, max = 40, jump = true) => { let best = 99, idle = 0; for (let i = 0; i < max * 60; i++) { const d = far(p, o); if (d < r) return true; if (d < best - 0.05) { best = d; idle = 0; } else idle++; const a = Math.atan2(o.x - p.x, o.z - p.z) + (idle > 60 ? 1.1 * Math.sign(Math.sin(i / 90)) : 0); if (idle > 240) best = 99; tick({ ...still, x: Math.sin(a), z: Math.cos(a), jump: jump && idle > 60 && i % 30 === 0 }); } return false; };
  return { p, log, tick, walk, wait: (s) => { for (let i = 0; i < s * 60; i++) tick(still); } };
}
test('озеро: усе стоїть на своєму місці, камені й брама вільні', () => {
  assert.ok(W.TREES.length > 55 && W.REEDS.length > 80 && W.PADS.length > 30); for (const o of [...W.TREES, ...W.STONES, ...W.MARKS, W.SPAWN, W.GATE.front]) assert.ok(Number.isFinite(W.terrain(o.x, o.z)));
  W.STONES.forEach((s, i) => { for (const q of W.STONES.slice(i + 1)) assert.ok(far(s, q) > 2 * W.STONE.skirt, `камені ${i}`); for (const o of W.SOLIDS) assert.ok(far(s, o) > o.r + W.STONE.skirt, `перешкода біля каменя ${i}`); });
  for (const s of W.STONES) assert.equal(W.inland(s.x, s.z) > 0, s.g === 1, 'мушля — на березі, решта — у воді'); for (const o of [W.SPAWN, W.GATE.front]) for (const s of W.SOLIDS) assert.ok(far(s, o) > s.r + 0.6);
  assert.ok(!W.inGate(W.GATE, { ...W.SPAWN, y: W.GATE.y }) && !W.inGate(W.GATE, { ...W.GATE.front, y: W.GATE.y }));
});
test('уся історія проходиться пішки в будь-якому порядку й назад крізь браму', () => {
  for (const order of [[0, 1, 2], [2, 1, 0], [1, 0, 2]]) {
    const G = createLake(), b = bot(G); assert.equal(W.BRIDGE.on, false); assert.equal(W.groundAt(0, 15).kind, 'grass', 'мосту ще немає');
    for (const g of order) {
      assert.ok(b.walk(W.LOST[g].eye, 1.5, 60), `оглядове місце ${g}`); assert.equal(G.zone, g); const S = W.stonesOf(g), s = S[g === 2 ? 1 : W.LOST[g].right], no = S.find((q) => q !== s);
      if (g < 2) { assert.ok(b.walk(no)); b.tick(still); assert.equal(G.call().how, 'empty'); assert.equal(G.got[g], 0); } assert.ok(b.walk(s, 0.4), `камінь ${g}`); b.wait(g === 2 ? 9 : 0.5); const e = G.call(); assert.equal(e?.how, 'got', `річ ${g}`); assert.equal(G.stone, null); assert.equal(e.open, g === order[2]);
    }
    assert.ok(G.open && G.next === 3); assert.ok(b.walk({ x: 0, z: 31 }, 1.2, 90), 'до мосту'); assert.ok(b.walk({ x: 0, z: 27 }, 0.6)); assert.ok(b.walk(W.ARCH, 1, 30, false), 'мостом до арки без стрибків'); b.wait(0.2);
    assert.ok(G.done); assert.equal(G.next, -1); assert.deepEqual(b.log.filter((e) => e.kind === 'plank').map((e) => e.k), [...Array(W.BRIDGE.n).keys()], 'дошки засвічуються по черзі'); assert.equal(b.log.filter((e) => e.kind === 'done').length, 1);
    assert.ok(b.walk({ x: 0, z: 30 }, 0.8)); assert.ok(b.walk(W.GATE.front, 1)); let ok = false; for (let i = 0; i < 600 && !ok; i++) { b.tick({ ...still, z: 1, x: -b.p.x * 0.3 }); ok = W.inGate(W.GATE, b.p); } assert.ok(ok, 'брама додому');
  }
});
test('вода безпечна: звідусіль можна вийти на берег, на камінь і на острівець без стрибків', () => {
  createLake(); let swam = 0;
  for (let k = 0; k < 48; k++) { const a = k * 0.1309, p = createPlayer(W); Object.assign(p, { x: Math.cos(a) * 9, z: Math.sin(a) * 9, y: -0.62 }); let d = 0; for (let i = 0; i < 20 * 60 && d < 1.5; i++) { stepPlayer(p, { ...still, x: Math.cos(a), z: Math.sin(a) }, dt, 0, W); swam += p.swimming; assert.ok(p.y > -0.7 && Number.isFinite(p.y)); d = W.inland(p.x, p.z); } assert.ok(d >= 1.5, `берег ${Math.round(a * 57.3)}°: спинився на ${d.toFixed(1)}`); }
  for (let k = 0; k < 12; k++) { const a = k * 0.5236 + 0.26, p = createPlayer(W); Object.assign(p, { x: Math.cos(a) * 10, z: Math.sin(a) * 10, y: -0.62 }); for (let i = 0; i < 900 && !W.onDais(p); i++) stepPlayer(p, { ...still, x: -p.x / 9, z: -p.z / 9 }, dt, 0, W); assert.ok(W.onDais(p), `острівець ${k}`); }
  for (const s of W.STONES) for (let k = 0; k < 8; k++) { const a = k * 0.785, x = s.x + Math.cos(a) * 3, z = s.z + Math.sin(a) * 3, p = createPlayer(W); Object.assign(p, { x, z, y: W.groundAt(x, z).h }); for (let i = 0; i < 300 && far(p, s) > 0.4; i++) stepPlayer(p, { ...still, x: s.x - p.x, z: s.z - p.z }, dt, 0, W); assert.ok(far(p, s) <= 0.4 && p.y > s.top - 0.05, `на камінь ${s.g}/${s.k} з боку ${k}`); }
  assert.ok(swam > 1000);
});
test('політ: з арки чи моста можна зістрибнути у воду й вийти; з краю світу повертає', () => {
  const G = createLake({ v: 1, got: [1, 1, 1] }), b = bot(G); assert.ok(W.BRIDGE.on); Object.assign(b.p, { x: 0, z: 14, y: W.deckY(14) }); b.p.maxBeats = b.p.beats = 1; for (let i = 0; i < 240; i++) b.tick({ x: 1, z: 0, jump: i === 5 || i === 40, hold: i > 40 }); b.wait(2); assert.ok(b.p.grounded); assert.ok(b.walk({ x: 0, z: 33 }, 1.5, 60));
  Object.assign(b.p, { x: 56, z: 0, y: 3, grounded: false, safe: { x: 32, y: W.terrain(32, 0), z: 0 } }); b.wait(9); assert.ok(b.p.grounded && Number.isFinite(W.terrain(b.p.x, b.p.z)));
  // під мостом пропливти теж можна
  Object.assign(b.p, { x: 6, z: 14, y: -0.62, vx: 0, vz: 0 }); assert.ok(b.walk({ x: -6, z: 14 }, 1, 20));
});
test('зірочка припливає до того, хто стоїть тихо, і лишається', () => {
  const G = createLake(), S = W.stonesOf(2), p = { x: S[4].x, z: S[4].z, y: S[4].top, vx: 0, vz: 0, grounded: true }, run = (s) => { const o = []; for (let i = 0; i < s * 60; i++) o.push(...G.step(p, dt)); return o; };
  run(0.1); assert.equal(G.call().how, 'wait'); assert.equal(G.misses[2], 0, 'чекати — не помилка'); assert.ok(run(9).some((e) => e.kind === 'come' && e.k === 4)); run(20); assert.equal(G.star.at, 4, 'не втікає'); assert.equal(G.call().how, 'got');
  const F = createLake(), seen = new Set(), q = { x: 0, z: 36, y: 1, vx: 5, vz: 0, grounded: true }; for (let i = 0; i < 60 * 60; i++) { F.step(q, dt); if (F.star.at >= 0) seen.add(F.star.at); } assert.equal(seen.size, 5, 'без гравця обходить усі камені');
});
test('промінь: здалеку веде туди, звідки видно відображення, зблизька показує камінь', () => {
  const G = createLake(), p = { x: 0, z: 36, y: 1, vx: 0, vz: 0, grounded: true }, run = (s) => { for (let i = 0; i < s * 60; i++) G.step(p, dt); }; run(RULE.lost - 1); assert.equal(G.hint, null); run(2); assert.equal(G.hint.x, W.LOST[0].eye.x); assert.equal(G.hints[0], 1);
  Object.assign(p, W.LOST[1].eye); run(1); assert.equal(G.next, 1, 'ціль там, де гравець'); assert.equal(G.hint, null); const S = W.stonesOf(1); for (const k of [0, 1, 2]) { Object.assign(p, { x: S[k].x, z: S[k].z, y: S[k].top }); run(0.1); G.call(); } assert.ok(G.hint.near); assert.equal(G.hint.x, S[3].x);
});
test('озеро пам\'ятає знайдене, а пошкоджене збереження безпечне', () => {
  const raw = JSON.parse(JSON.stringify({ ...createLake({ v: 1, got: [1, 0, 1], misses: [2, 1, 0, 0], spent: [5, 6, 7, 0], hints: [0, 1, 0, 0], visits: 3 }).state({ x: 1.234, z: 5 }) })); assert.deepEqual(raw.pos, [1.23, 5]); assert.equal(raw.visits, 3); const B = createLake(raw); assert.equal(B.next, 1); assert.ok(B.begun && !B.open); assert.deepEqual(B.state({ x: 1.234, z: 5 }), raw);
  for (const bad of [null, undefined, 5, 'x', [], { v: 2 }, { v: 1 }, { v: 1, got: 'ab', misses: null, pos: [1] }, { v: 1, got: [NaN, -4, 'q'], done: true, pos: ['a', 1], spent: { 0: Infinity } }]) { const S = lakeState(bad); assert.deepEqual(S.got, [0, 0, 0]); assert.equal(S.done, false); assert.equal(S.pos, null); const G = createLake(bad); assert.equal(W.BRIDGE.on, false); G.step(createPlayer(W), dt); assert.equal(G.report().length, 6); }
  const full = createLake({ v: 1, got: [1, 1, 1], done: true }); assert.equal(full.next, -1); assert.equal(full.planks, W.BRIDGE.n); assert.ok(W.BRIDGE.on); createLake(null); assert.equal(W.BRIDGE.on, false, 'почати знову ховає міст');
});
test('гніздо: перший постійний слід — лише на траві, лише на землі, лише після арки, лише раз', () => {
  assert.equal(canNest(false, 'grass', true, false), false, 'історію ще не пройдено');
  assert.equal(canNest(true, 'grass', true, true), false, 'уже стоїть — вдруге не можна');
  assert.equal(canNest(true, 'grass', false, false), false, 'у повітрі — не можна, навіть якщо surf ще каже grass');
  for (const surf of ['water', 'rock', 'path']) assert.equal(canNest(true, surf, true, false), false, surf);
  assert.equal(canNest(true, 'grass', true, false), true, 'пройдено, на землі, трава, ще не ставили');
  // справжнє місце на березі, яким скористається живий Chrome-сценарій: далеко від каменів, міток і берега
  const x = 32, z = 0, g = W.groundAt(x, z), surf = W.surfaceAt(x, z, g.h, g.kind);
  assert.equal(g.kind, 'grass'); assert.equal(surf, 'grass'); assert.ok(W.inland(x, z) > 3, 'не смуга стежки біля води');
  for (const o of [...W.STONES, ...W.MARKS, ...W.LOST.map((l) => l.eye), W.SPAWN]) assert.ok(Math.hypot(x - o.x, z - o.z) > 5, 'не заважає жодному орієнтиру');
  assert.equal(canNest(true, surf, true, false), true);
});
test('гніздо: регресія на приймання — стрибок зі спринту над водою не пише гніздо над водою', () => {
  // Відтворення звіту приймання: зі спринту й стрибка з [5, 33] у бік -Z гравець опиняється в повітрі
  // над водою в [4.95, 25.21]; p.surf у польоті лишається тим, яким був на момент відриву від землі
  // (player.js оновлює p.surf лише всередині `if (p.grounded)`), тож саме лишається 'grass', хоч під
  // гравцем уже вода. canEnter мусить відмовити через `grounded`, не покладаючись на застаріле surf.
  const start = W.groundAt(5, 33); assert.equal(W.surfaceAt(5, 33, start.h, start.kind), 'grass', 'стартова точка справді трава');
  const mid = W.groundAt(4.95, 25.21); assert.equal(W.surfaceAt(4.95, 25.21, mid.h, mid.kind), 'water', 'а над цією точкою — вода');
  assert.equal(canNest(true, 'grass', false, false), false, 'застаріле surf і grounded=false — відмова');
});
test('гніздо: безпечне місце зі сховища — лише справжня трава, недосяжні координати відкидаються', () => {
  assert.deepEqual(sanitizeNest([32, 0]), [32, 0]); assert.deepEqual(sanitizeNest([-32, 0]), [-32, 0]);
  for (const bad of [null, undefined, 5, 'x', [], [1], [1, 2, 3], [1, 'a'], [NaN, 1], { 0: 1, 1: 2 }]) assert.equal(sanitizeNest(bad), null, JSON.stringify(bad));
  // регресія: підроблене чи пошкоджене значення з реальними, але недосяжними координатами
  assert.equal(sanitizeNest([9999, 9999]), null, 'за межами мапи — вода за краєм'); // приклад зі звіту приймання
  assert.equal(sanitizeNest([4.95, 25.21]), null, 'саме та точка над водою зі звіту приймання'); // не ламає завантаження, лише означає «ще не ставили»
  assert.equal(sanitizeNest([0, 0]), null, 'камінь-дais у центрі, не трава');
});
test('мушлі «Усе знайдено»: усі двадцять точок справді на березі — не у воді, не на камені, не за краєм, не на містку', () => {
  assert.equal(W.SHELLS.length, 20);
  for (const s of W.SHELLS) {
    const g = W.groundAt(s.x, s.z); assert.equal(W.surfaceAt(s.x, s.z, g.h, g.kind), 'grass', `мушля [${s.x.toFixed(1)}, ${s.z.toFixed(1)}] на траві`);
    assert.ok(Number.isFinite(W.terrain(s.x, s.z)), 'не за краєм світу');
    assert.ok(!(Math.abs(s.x) < W.BRIDGE.w + 1.5 && s.z < W.BRIDGE.z0 + 1 && s.z > W.BRIDGE.z1 - 1), 'не на смузі моста');
  }
  W.SHELLS.forEach((s, i) => { for (const q of W.SHELLS.slice(i + 1)) assert.ok(far(s, q) >= 3, `мушлі ${i} не злипаються одна з одною`); });
});
test('мушлі: справді досяжна пішки, а не лише позначена травою', () => {
  const G = createLake(), b = bot(G); assert.ok(b.walk(W.SHELLS[0], 1.2, 60), 'дійшли до першої мушлі пішки'); b.wait(0.1);
  assert.equal(shellsFound(G), 1, 'крок поруч зарахував мушлю');
});
test('мушлі: підбір рахується рівно раз, повторний дотик нічого не додає', () => {
  const G = createLake(), s = W.SHELLS[3], p = { x: s.x, z: s.z, y: s.y + 0.3, vx: 0, vz: 0, grounded: true };
  const first = G.step(p, dt); assert.equal(first.filter((e) => e.kind === 'shell').length, 1);
  for (let i = 0; i < 180; i++) assert.equal(G.step(p, dt).filter((e) => e.kind === 'shell').length, 0, 'стоячи на місці, другий раз не зараховує');
  assert.equal(shellsFound(G), 1);
});
test('мушлі: зберігаються й читаються через lakeState/state; старий профіль без мушель сумісний', () => {
  const A = createLake(); for (const s of W.SHELLS.slice(0, 5)) A.step({ x: s.x, z: s.z, y: s.y + 0.3, vx: 0, vz: 0, grounded: true }, dt);
  assert.equal(shellsFound(A), 5); const raw = A.state({ x: 1, z: 1 }); assert.equal(raw.shells.filter(Boolean).length, 5);
  const B = createLake(raw); assert.equal(shellsFound(B), 5); assert.deepEqual(B.state({ x: 1, z: 1 }), raw);
  const old = lakeState({ v: 1, got: [1, 0, 0], done: false, visits: 2 }); // старий запис до цієї задачі, без поля shells
  assert.deepEqual(old.shells, W.SHELLS.map(() => 0)); assert.equal(shellsFound(old), 0); assert.deepEqual(old.got, [1, 0, 0]);
});
test('мушлі: «Почати знову» (нове createLake(null)) скидає прогрес мушель мапи, як і решту', () => {
  const A = createLake(); for (const s of W.SHELLS.slice(0, 2)) A.step({ x: s.x, z: s.z, y: s.y + 0.3, vx: 0, vz: 0, grounded: true }, dt);
  assert.equal(shellsFound(A), 2); const B = createLake(null); assert.equal(shellsFound(B), 0, 'новий прогін мапи — мушлі знову не зібрані');
});

test('мушлі: пошкоджений запис не додає знахідок', () => {
  for (const shells of [{ 0: 1 }, '111', null, [2, -1, '1', true, 1.5]]) assert.equal(shellsFound(lakeState({ v: 1, shells })), 0);
  assert.equal(shellsFound(lakeState({ v: 1, shells: [1, null, 1, ...Array(18).fill(0), 1] })), 2);
});

test('озеро: усі 20 мушель за одну прогулянку, без повторів і без відзнаки без усіх спогадів', () => {
  const G = createLake({ v: 1, got: [1, 1, 1], done: true }), b = bot(G);
  assert.equal(allFound(G, LAKE), false);
  for (const [i, s] of W.SHELLS.entries()) {
    assert.ok(b.walk(s, 0.8, 60), 'мушля ' + i);
    b.wait(0.3);
    assert.equal(G.shells[i], 1);
    assert.equal(shellsFound(createLake(G.state(b.p))), shellsFound(G));
  }
  assert.equal(shellsFound(G), 20);
  assert.equal(allFound(G, LAKE), false);
  assert.ok(b.walk(W.SHELLS[0], 0.8, 60));
  assert.deepEqual(b.log.filter((e) => e.kind === 'shell').map((e) => e.i).sort((a, b) => a - b), W.SHELLS.map((_, i) => i));
});

test('спогади «Усе знайдено»: усі три точки справді на березі — не у воді, не на камені, не за краєм, не на містку, осторонь усього іншого', () => {
  assert.equal(W.MEMORIES.length, 3);
  for (const m of W.MEMORIES) {
    const g = W.groundAt(m.x, m.z); assert.equal(W.surfaceAt(m.x, m.z, g.h, g.kind), 'grass', `спогад "${m.title}" на траві`);
    assert.ok(Number.isFinite(W.terrain(m.x, m.z)), 'не за краєм світу');
    assert.ok(!(Math.abs(m.x) < W.BRIDGE.w + 1.5 && m.z < W.BRIDGE.z0 + 1 && m.z > W.BRIDGE.z1 - 1), 'не на смузі моста');
    assert.ok(W.STONES.every((s) => far(m, s) > 3), `"${m.title}" осторонь каменів`);
    assert.ok(W.MARKS.every((s) => far(m, s) > 3), `"${m.title}" осторонь міток`);
    assert.ok(W.SHELLS.every((s) => far(m, s) > 3), `"${m.title}" осторонь мушель`);
    assert.ok(W.LOST.every((l) => far(m, l.eye) > 4), `"${m.title}" осторонь оглядових точок загублених речей`);
  }
  W.MEMORIES.forEach((m, i) => { for (const q of W.MEMORIES.slice(i + 1)) assert.ok(far(m, q) >= 10, `спогади ${i} не зліплені один з одним`); });
});
test('спогади: справді досяжні пішки, кожен — у будь-якому порядку', () => {
  for (const order of [[0, 1, 2], [2, 1, 0], [1, 0, 2]]) {
    const G = createLake(), b = bot(G);
    for (const i of order) { assert.ok(b.walk(W.MEMORIES[i], 1.2, 90), `дійшли пішки до спогаду "${W.MEMORIES[i].title}"`); b.wait(0.1); }
    assert.equal(memoriesFound(G), 3);
  }
});
test('спогади: підбір рахується рівно раз, повторний дотик нічого не додає', () => {
  const G = createLake(), m = W.MEMORIES[1], p = { x: m.x, z: m.z, y: m.y + 0.3, vx: 0, vz: 0, grounded: true };
  const first = G.step(p, dt); assert.equal(first.filter((e) => e.kind === 'memory').length, 1);
  for (let i = 0; i < 180; i++) assert.equal(G.step(p, dt).filter((e) => e.kind === 'memory').length, 0, 'стоячи на місці, другий раз не зараховує');
  assert.equal(memoriesFound(G), 1);
});
test('спогади: зберігаються й читаються через lakeState/state; старий профіль без спогадів сумісний', () => {
  const A = createLake(); for (const m of W.MEMORIES) A.step({ x: m.x, z: m.z, y: m.y + 0.3, vx: 0, vz: 0, grounded: true }, dt);
  assert.equal(memoriesFound(A), 3); const raw = A.state({ x: 1, z: 1 }); assert.equal(raw.memories.filter(Boolean).length, 3);
  const B = createLake(raw); assert.equal(memoriesFound(B), 3); assert.deepEqual(B.state({ x: 1, z: 1 }), raw);
  const old = lakeState({ v: 1, got: [1, 0, 0], done: false, visits: 2 }); // старий запис до цієї задачі, без поля memories
  assert.deepEqual(old.memories, W.MEMORIES.map(() => 0)); assert.equal(memoriesFound(old), 0); assert.deepEqual(old.got, [1, 0, 0]);
});
test('спогади: «Почати знову» (нове createLake(null)) скидає прогрес спогадів мапи, як і решту', () => {
  const A = createLake(); A.step({ x: W.MEMORIES[0].x, z: W.MEMORIES[0].z, y: W.MEMORIES[0].y + 0.3, vx: 0, vz: 0, grounded: true }, dt);
  assert.equal(memoriesFound(A), 1); const B = createLake(null); assert.equal(memoriesFound(B), 0, 'новий прогін мапи — спогади знову не зібрані');
});
test('«Усе знайдено»: і двадцять мушель, і три спогади разом — 19+3, 20+2 ще ні, лише 20+3 рахується', () => {
  const shells19 = [...Array(19).fill(1), 0], shells20 = Array(20).fill(1), base = { v: 1, got: [1, 1, 1], done: true };
  assert.equal(allFound(lakeState({ ...base, shells: shells19, memories: [1, 1, 1] }), LAKE), false, '19 мушель і 3 спогади — ще не все');
  assert.equal(allFound(lakeState({ ...base, shells: shells20, memories: [1, 1, 0] }), LAKE), false, '20 мушель і 2 спогади — ще не все');
  assert.ok(allFound(lakeState({ ...base, shells: shells20, memories: [1, 1, 1] }), LAKE), '20 мушель і 3 спогади — усе знайдено');
});
test('«Усе знайдено»: прапорець full читається лише тоді, коли умова справді виконана — передчасний чи зіпсований запис не прикидається успіхом', () => {
  const base = { v: 1, got: [1, 1, 1], done: true, shells: Array(20).fill(1), full: true };
  assert.equal(lakeState({ ...base, memories: [1, 0, 0] }).full, false, 'full=true без усіх трьох спогадів відкидається');
  assert.equal(lakeState({ ...base, shells: Array(19).fill(1).concat(0), memories: [1, 1, 1] }).full, false, 'full=true без усіх двадцяти мушель відкидається');
  const real = lakeState({ ...base, memories: [1, 1, 1] }); assert.equal(real.full, true);
  const G = createLake(real); assert.equal(G.full, true); assert.equal(G.state({ x: 0, z: 0 }).full, true);
  const fresh = createLake(null); assert.equal(fresh.full, false, '«Почати знову» скидає й позначку full');
});
test('«Усе знайдено» не відкриває нічого в road.js: storyDone не залежить від мушель і спогадів', () => {
  const withoutExtras = lakeState({ v: 1, got: [1, 1, 1], done: true });
  assert.ok(storyDone(withoutExtras, LAKE), 'історію пройдено й без жодної мушлі чи спогаду');
  assert.ok(!allFound(withoutExtras, LAKE), 'але «Усе знайдено» — ще ні');
});

test('пошкоджені масиви не дають ані проходження, ані відзнаки', () => {
  const complete = { v: 1, got: [1, 1, 1], done: true, shells: Array(20).fill(1), memories: [1, 1, 1], full: true };
  for (const key of ['got', 'memories']) {
    for (const bad of ['111', { 0: 1, 1: 1, 2: 1 }, [2, 1, 1], [1, true, 1], [1, 1, 1.5], [1, '1', 1], null]) {
      const s = lakeState({ ...complete, [key]: bad });
      assert.equal(s.full, false);
      assert.equal(allFound(s, LAKE), false);
    }
  }
  assert.equal(allFound(complete, { ...LAKE, extra: [] }), false);
});

test('відзнака рівно раз за останню мушлю, спогад або арку, навіть після перезавантаження', () => {
  for (const last of ['shell', 'memory', 'done']) {
    const G = createLake({ v: 1, got: [1, 1, 1], done: last !== 'done', shells: Array(last === 'shell' ? 19 : 20).fill(1), memories: [1, 1, Number(last !== 'memory')] });
    assert.equal(allFound(G, LAKE), false);
    const target = last === 'shell' ? W.SHELLS[19] : last === 'memory' ? W.MEMORIES[2] : { x: 0, z: 0, y: W.DAIS.h };
    const p = { ...target, grounded: true, vx: 0, vz: 0 };
    const events = G.step(p, dt);
    assert.deepEqual(events.slice(-2).map(e => e.kind), [last, 'full']);
    assert.equal(G.full, true);
    const restored = createLake(JSON.parse(JSON.stringify(G.state(p))));
    assert.equal(restored.full, true);
    assert.deepEqual(restored.step(p, dt), []);
  }
});

test('кожне прохання виконане самим покликом, без окремої розмови чи повторної здачі', () => {
  assert.deepEqual(W.FRIENDS.map(f => f.name), ['Видра', 'Черепаха', 'Мотиль']);
  for (const [i, friend] of W.FRIENDS.entries()) {
    const G = createLake();
    assert.ok(G.step({ ...friend, vx: 0, vz: 0, grounded: true, y: 0 }, dt).some(e => e.kind === 'zone' && e.g === i));
    assert.equal(G.found, 0);
    const s = W.stonesOf(i)[i === 2 ? 0 : W.LOST[i].right];
    G.step({ ...s, y: s.top, grounded: true, vx: 0, vz: 0 }, dt);
    assert.equal(G.call().how, 'got');
    assert.equal(G.call(), null);
    const saved = createLake(G.state(s));
    assert.equal(saved.found, 1);
    assert.equal(saved.got[i], 1);
    assert.ok(saved.report()[i][0].includes(friend.name));
    assert.equal(saved.step({ ...friend, vx: 0, vz: 0, grounded: true, y: 0 }, dt).some(e => e.kind === 'zone' && e.g === i), false);
  }
});

test('профіль PR 38: кожна з 26 знахідок і арка потрібні для відзнаки, лише прохання та арка для дороги', async () => {
  const { road, after } = await import('../web/js/road.js');
  const old = { v: 1, got: [1,1,1], done: true, full: true, shells: Array(20).fill(1), memories: [1,1,1],
    visits: 5, pos: [0,36], misses: [1,2,3,0], hints: [0,0,1,0], spent: [10,20,30,40] };
  assert.deepEqual(createLake(old).state(W.SPAWN), old);
  const onward = raw => after(road((id, read) => read(id === 'lake' ? raw : null)), 'lake')?.id;
  assert.equal(onward(old), 'village');
  for (const field of ['got','shells','memories','done']) {
    for (let i = 0; i < (old[field].length ?? 1); i++) {
      const raw = structuredClone(old);
      if (field === 'done') raw.done = false;
      else raw[field][i] = 0;
      const G = createLake(raw);
      assert.equal(G.full, false);
      assert.equal(allFound(G, LAKE), false);
      assert.equal(onward(raw), ['done','got'].includes(field) ? undefined : 'village');
      assert.ok(!G.step(createPlayer(W), dt).some(e => e.kind === 'full'));
    }
  }
});
