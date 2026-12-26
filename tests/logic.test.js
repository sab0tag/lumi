import test from 'node:test'; import assert from 'node:assert/strict';
import * as W from '../web/js/world.js'; import { createPlayer, stepPlayer } from '../web/js/player.js'; import { Duet, SONGS } from '../web/js/resonance.js'; import { sanitize } from '../web/js/save.js'; import { MOVE, LIGHT, FLIGHT } from '../web/js/config.js';
const dt = 1 / 60, idle = { x: 0, z: 0, jump: false, hold: false, sprint: false };
const beats = (stones) => (stones ? LIGHT.firstBeats + (stones - 1) * LIGHT.beatsPerStone : 0); // без бонусів за світло: найгірший випадок
function run(p, sec, f, n) { const ev = []; for (let i = 0; i < sec * 60; i++) ev.push(...stepPlayer(p, { ...idle, ...f(p, i) }, dt, n)); return ev; }
/** Бот: іде до точки; якщо застряг — стрибає, у повітрі махає та ширяє. */
function goTo(p, T, n, { r = 2.5, max = 40, air = false } = {}) {
  let stuck = 0, bx = p.x, bz = p.z, side = 0, falls = 0;
  for (let i = 0; i < max * 60; i++) {
    const d = Math.hypot(T.x - p.x, T.z - p.z); if (d < r && (!T.y || Math.abs(p.y - T.y) < 3) && (air || p.grounded)) return { t: i / 60, falls };
    if (i % 30 === 0) { const mv = Math.hypot(p.x - bx, p.z - bz); stuck = mv < 0.8 ? stuck + 1 : 0; if (stuck === 2) side = side > 0 ? -1.1 : 1.1; if (!stuck) side *= 0.5; bx = p.x; bz = p.z; }
    const a = Math.atan2(T.x - p.x, T.z - p.z) + side, need = T.y !== undefined && p.y < T.y + 1.5; const over = air ? false : d < 3 && T.y !== undefined && p.y > T.y; const jump = over ? false : p.grounded ? stuck > 0 && i % 20 === 0 : p.vy < -1 && (need || d > 6) && i % 12 === 0;
    if (stepPlayer(p, { x: Math.sin(a), z: Math.cos(a), jump, hold: !p.grounded && !over, sprint: false }, dt, n).includes('caught')) falls++;
  }
  return null;
}
function ride(p, u, n) { const got = goTo(p, u, n, { r: u.r * 0.5, air: true }); assert.ok(got, `потік (${u.x},${u.z}) досяжний`); for (let i = 0; i < 12 * 60 && p.y < u.top - 2.5; i++) { const d = Math.hypot(u.x - p.x, u.z - p.z), a = Math.atan2(u.x - p.x, u.z - p.z), m = d > 0.6 ? Math.min(1, d) : 0; stepPlayer(p, { x: Math.sin(a) * m, z: Math.cos(a) * m, jump: p.grounded && i % 20 === 0, hold: true, sprint: false }, dt, n); } assert.ok(p.y > u.top - 4, `потік підняв до ${p.y.toFixed(1)} з ${u.top}`); }
const at = (o, d = 2.2) => { const l = Math.hypot(o.x, o.z) || 1; return { x: o.x - o.x / l * d, z: o.z - o.z / l * d, y: o.y }; };

test('історію можна пройти від пробудження до Дерева', () => {
  const p = createPlayer(), log = [];
  const leg = (name, r) => { assert.ok(r, name + ' — не досягнуто'); log.push(`${name} ${r.t.toFixed(0)}с`); };
  leg('спогад 1', goTo(p, { x: -1.5, z: 38 }, 0, { r: 1.5 })); leg('Камінь Води', goTo(p, W.STONES[0], 0, { r: 3 }));
  p.maxBeats = beats(1); ride(p, W.UPDRAFTS[0], 1); leg('Камінь Вітру', goTo(p, W.STONES[1], 1, { r: 3 }));
  p.maxBeats = beats(2); ride(p, W.UPDRAFTS[1], 2); leg('острівець', goTo(p, { ...W.ISLETS[0] }, 2, { r: 4 })); ride(p, W.UPDRAFTS[2], 2); leg('Камінь Зорі', goTo(p, W.STONES[2], 2, { r: 3 }));
  p.maxBeats = beats(3); leg('назад до Дерева', goTo(p, { x: W.TREE.x, z: W.TREE.z }, 3, { r: 8, max: 60 })); console.log('  ', log.join(' → '));
});
test('на скелю й острови не потрапити без польоту', () => { const p = createPlayer(); assert.equal(goTo(p, { ...W.STONES[1] }, 0, { r: 3, max: 30 }), null); assert.ok(p.y < 9); });
test('таємний острів зі спогадом досяжний', () => { const p = createPlayer(); p.maxBeats = beats(1); ride(p, W.UPDRAFTS[3], 1); assert.ok(goTo(p, W.ISLETS[2], 1, { r: 5 })); });
test('падіння за край повертає на острів', () => { const p = createPlayer(); Object.assign(p, { x: 0, z: 90, y: 5, grounded: false }); const ev = run(p, 6, () => ({}), 0); assert.ok(ev.includes('caught')); assert.ok(p.grounded && Math.hypot(p.x, p.z) < 72); });
test('біжить рівно туди, куди вказано', () => { const p = createPlayer(); run(p, 3, () => ({ z: -1 }), 0); assert.ok(Math.abs(p.x) < 0.5, `x=${p.x}`); assert.ok(p.z < 36); });
test('ширяння сповільнює падіння, помахи скінченні й відновлюються на землі', () => {
  const p = createPlayer(); p.maxBeats = p.beats = 2; Object.assign(p, { y: p.y + 30, grounded: false, airT: 1 }); run(p, 2, () => ({ hold: true, z: -1 }), 0); assert.ok(p.vy >= -FLIGHT.sink - 0.6); const ev = run(p, 1, (_, i) => ({ jump: i % 10 === 0 }), 0); assert.equal(ev.filter((e) => e === 'flap').length, 2); run(p, 6, () => ({}), 0); assert.equal(p.beats, 2);
});
test('світ послідовний: каміння, орби й спогади на суші, дерева не на стежках', () => {
  for (const o of [...W.STONES, ...W.CREATURES, ...W.MEMORIES]) assert.ok(Number.isFinite(W.groundAt(o.x, o.z).h), JSON.stringify(o)); for (const o of W.ORBS) assert.ok(Number.isFinite(o.y), JSON.stringify(o)); assert.ok(W.TREES.length > 40, `дерев ${W.TREES.length}`); for (const t of W.TREES) assert.ok(Number.isFinite(t.y));
  for (const o of W.MEMORIES) assert.ok(!W.SOLIDS.some((s) => Math.hypot(s.x - o.x, s.z - o.z) < s.r + 0.5 && o.y > s.y0 && o.y < s.top), o.title);
});
const play = (id, err) => { const d = new Duet(id, 0); for (let t = 0; t < 60 && !d.done; t += dt) { d.update(t); const p = d.pos(t), k = Math.round(p); const b = d.song.beats[((k % 8) + 8) % 8]; if (k >= 8 && b?.[1] === 'p' && !d.filled[k % 8] && Math.abs((p - k) * d.spb - err) < dt / 2 + 1e-9) d.hit(b[0], t); } return d; };
test('кожен дует проходиться, навіть із похибкою 0,2 с', () => { for (const id in SONGS) for (const e of [0, 0.2, -0.2]) assert.ok(play(id, e).done, `${id} ${e}`); });
test('дует: не та нота, не той час, слухання та допомога', () => {
  const d = new Duet('water', 0), at = (k) => d.t0 + k * d.spb; assert.equal(d.hit(0, at(2)).why, 'listen'); assert.equal(d.hit(2, at(10)).why, 'note'); assert.equal(d.hit(0, at(10) + 0.32).why, 'time'); assert.ok(d.hit(0, at(10)).ok); assert.equal(d.left, 1); assert.ok(d.hit(2, at(8 * 6 + 6) + 0.3).done, 'допомога після кількох кіл');
});
test('дует: наступна нота духа звучить один раз на долю', () => { const d = new Duet('wind', 0); let n = 0; for (let t = 0; t < d.t0 + 8 * d.spb - 0.01; t += dt) n += d.update(t).length; assert.equal(n, 7); });
test('пошкоджене збереження не ламає гру', () => { for (const bad of [null, 5, 'x', {}, { v: 2 }, { v: 1, stones: 'a', blossoms: [[1, 2], null, [1, 2, NaN]], pos: [1], bonds: 3 }]) { const s = sanitize(bad); assert.deepEqual(s.stones, []); assert.deepEqual(s.blossoms, []); assert.equal(s.pos, null); } assert.equal(sanitize({ v: 1, stones: [0], finale: true }).finale, false); assert.deepEqual(sanitize({ v: 1, stones: [0, 0, 7, 2] }).stones, [0, 2]); });

import { MEMORY } from '../web/js/config.js';
const dirtySave = () => ({
  v: 1, stones: [2, 0, 0, 1, 7, '1', -1], finale: true, memories: [1, 1, 5, 0], orbs: [3, 3, 98, 99, -1, 1.5],
  blossoms: [[1, 2, 3], null, [1, 2], [4, 5, NaN], [4, 5, 6]], bonds: { fox: 2, owl: 'x', moth: NaN }, visits: 4, pos: [1, 2.5, -3], mute: true, extra: 'зайве',
});
test('завершене збереження переживає JSON без втрат', () => {
  const save = {
    v: 1, stones: [0, 1, 2], finale: true, memories: [0, 1, 2], orbs: [0, 5, 98],
    blossoms: [[1, 2, 3], [-4.5, 0.25, 6]], bonds: { fox: 3, owl: 0.5 }, visits: 12, pos: [1.5, 8, -20.25], mute: true,
  };
  const restored = sanitize(JSON.parse(JSON.stringify(save)));
  assert.deepEqual(restored, save);
  assert.deepEqual(sanitize(JSON.parse(JSON.stringify(restored))), save);
});
test('повторені й хибні камені не відкривають фінал', () => {
  for (const stones of [[0, 0, 0], [0, 1, 1], [0, 1, 3], [0, 1, -1], [0, 1, '2'], [0, 1, 1.5], [0, 1, null], [0, 1, NaN]]) {
    const s = sanitize({ v: 1, stones, finale: true });
    assert.equal(s.finale, false, `фінал відкрито з ${String(stones)}`);
    assert.ok(s.stones.length < 3, `зайві камені з ${String(stones)}`);
  }
  const full = sanitize({ v: 1, stones: [2, 0, 0, 1, 9], finale: true });
  assert.deepEqual(full.stones, [2, 0, 1]);
  assert.equal(full.finale, true, 'три різні справжні камені зберігають фінал');
});
test('пошкоджені квіти відсіюються до обмеження найновішими', () => {
  const valid = Array.from({ length: MEMORY.maxBlossoms + 3 }, (_, i) => [i, 1, -i - 1]);
  const bad = [null, 'квітка', [1, 2], [1, 2, 3, 4], [1, 2, NaN], [1, Infinity, 3], ['1', 2, 3]];
  const mixed = [...bad, ...valid.flatMap((f, i) => [f, bad[i % bad.length]]), ...bad];
  const { blossoms } = sanitize({ v: 1, blossoms: mixed });
  assert.equal(blossoms.length, MEMORY.maxBlossoms);
  assert.deepEqual(blossoms, valid.slice(-MEMORY.maxBlossoms));
});
test('повторне очищення збереження нічого не змінює', () => {
  const once = sanitize(dirtySave());
  assert.deepEqual(once, {
    v: 1, stones: [2, 0, 1], finale: true, memories: [1, 0], orbs: [3, 98],
    blossoms: [[1, 2, 3], [4, 5, 6]], bonds: { fox: 2 }, visits: 4, pos: [1, 2.5, -3], mute: true,
  });
  assert.deepEqual(sanitize(once), once);
});
test('очищення не змінює вхідні дані', () => {
  const raw = dirtySave();
  raw.blossoms.push(...Array.from({ length: MEMORY.maxBlossoms + 1 }, (_, i) => [i, 0, i]));
  const before = structuredClone(raw);
  sanitize(raw);
  assert.deepEqual(raw, before);
});

// ---------- фізика 1.1 ----------
const flat = () => { const p = createPlayer(); Object.assign(p, { x: 0, z: 54 }); return p; }, speed = (p) => Math.hypot(p.vx, p.vz);
test('розгін і гальмування поступові, а не миттєві', () => {
  const p = flat(), v = []; for (let i = 0; i < 60; i++) { stepPlayer(p, { ...idle, z: -1 }, dt, 0); v.push(speed(p)); } assert.ok(v[0] < 0.6, `перший крок ${v[0]}`); assert.ok(v[9] > 2.5 && v[9] < 6, `0,17 с: ${v[9]}`); assert.ok(v[59] > 6.2, `1 с: ${v[59]}`); for (let i = 1; i < 25; i++) assert.ok(v[i] - v[i - 1] < MOVE.accel * 1.3 * dt);
  const z = p.z; run(p, 1, () => ({}), 0); assert.ok(speed(p) < 0.1); assert.ok(z - p.z > 0.5 && z - p.z < 2.2, `гальмівний шлях ${z - p.z}`);
});
test('стрибок: спершу присід, тоді поштовх; лапи приземляються з паузою після падіння', () => {
  const p = flat(); let ev = stepPlayer(p, { ...idle, jump: true }, dt, 0); assert.deepEqual(ev, ['crouch']); assert.ok(p.grounded); ev = run(p, 0.1, () => ({}), 0); assert.ok(ev.includes('jump')); run(p, 2, () => ({}), 0); assert.ok(p.grounded);
  Object.assign(p, { y: p.y + 14, grounded: false, airT: 1 }); while (!p.grounded) stepPlayer(p, { ...idle, z: -1 }, dt, 0); assert.ok(p.recover > 0.1, `пауза ${p.recover}`); run(p, 0.1, () => ({ z: -1 }), 0); assert.ok(speed(p) < 5, `${speed(p)}`);
});
test('поверхня й схил змінюють швидкість', () => {
  assert.equal(W.surfaceAt(0, 46, W.terrain(0, 46), 'water'), 'water'); const on = (x, z) => W.surfaceAt(x, z, W.terrain(x, z), 'grass'); assert.equal(on(2, 46), 'path'); assert.equal(on(W.POND.x + W.POND.r + 1, W.POND.z), 'sand');
  const top = (s) => { const p = flat(); for (let i = 0; i < 40; i++) { p.surf = s; stepPlayer(p, { ...idle, z: -1 }, dt, 0); p.surf = s; } return speed(p); }; assert.ok(top('sand') < top('grass') && top('grass') < top('path'));
});
const fly = (o) => { const p = createPlayer(); Object.assign(p, { x: -110, z: -140, y: 60, grounded: false, airT: 1, yaw: 0 }, o); return p; };
test('політ: піке розганяє, вирівнювання повертає частину висоти, але не більше, ніж було', () => {
  const p = fly({}); run(p, 1, () => ({ z: 1, hold: true }), 0); const y0 = p.y, v0 = speed(p); run(p, 1.2, () => ({ z: 1, hold: true, sprint: true }), 0); assert.ok(speed(p) > v0 + 3, `${v0} → ${speed(p)}`); const low = p.y; let hi = low; for (let i = 0; i < 90; i++) { stepPlayer(p, { ...idle, z: 1, hold: true }, dt, 0); hi = Math.max(hi, p.y); } assert.ok(hi > low + 1, `підйом ${hi - low}`); assert.ok(hi < y0, 'енергія не з\'являється з нічого');
});
test('політ: поворот через крен, біля землі зниження м\'якше', () => {
  const p = fly({}); run(p, 0.4, () => ({ x: 1, hold: true }), 0); assert.ok(p.bank < -0.2 && p.yaw > 0.1 && p.yaw < 1.3, `${p.bank} ${p.yaw}`); assert.ok(FLIGHT.low < FLIGHT.high);
});
test('на великий валун можна застрибнути, крізь нього не пройти', () => {
  const r = W.ROCKS.filter((o) => o.s > 0.6 && o.s < 1.2)[0], h = W.groundAt(r.x, r.z); assert.equal(h.kind, 'rock'); const p = createPlayer(); Object.assign(p, { x: r.x + 3, z: r.z, y: W.terrain(r.x + 3, r.z) }); run(p, 1.5, () => ({ x: -1 }), 0); assert.ok(Math.hypot(p.x - r.x, p.z - r.z) > 0.72 * r.s, 'не всередині'); Object.assign(p, { x: r.x, z: r.z, y: h.h + 2, vx: 0, vz: 0, grounded: false }); run(p, 1, () => ({}), 0); assert.equal(p.surf, 'rock');
});
