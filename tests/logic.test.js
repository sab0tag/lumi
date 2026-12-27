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
  const expected = { ...save, full: false, forest: false, chapter: { q: [0, 0, 0], got: [[], [], []] } };
  assert.deepEqual(restored, expected);
  assert.deepEqual(sanitize(JSON.parse(JSON.stringify(restored))), expected);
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
    full: false, forest: false, chapter: { q: [0, 0, 0], got: [[], [], []] },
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
  const p = fly({}); run(p, 1, () => ({ z: 1, hold: true }), 0); const y0 = p.y, v0 = speed(p); run(p, 1.2, () => ({ z: 1, hold: true, dive: true }), 0); assert.ok(speed(p) > v0 + 3, `${v0} → ${speed(p)}`); const low = p.y; let hi = low; for (let i = 0; i < 90; i++) { stepPlayer(p, { ...idle, z: 1, hold: true }, dt, 0); hi = Math.max(hi, p.y); } assert.ok(hi > low + 1, `підйом ${hi - low}`); assert.ok(hi < y0, 'енергія не з\'являється з нічого');
});
test('політ: поворот через крен, біля землі зниження м\'якше', () => {
  const p = fly({}); run(p, 0.4, () => ({ x: 1, hold: true }), 0); assert.ok(p.bank < -0.2 && p.yaw > 0.1 && p.yaw < 1.3, `${p.bank} ${p.yaw}`); assert.ok(FLIGHT.low < FLIGHT.high);
});
test('на великий валун можна застрибнути, крізь нього не пройти', () => {
  const r = W.ROCKS.filter((o) => o.s > 0.6 && o.s < 1.2)[0], h = W.groundAt(r.x, r.z); assert.equal(h.kind, 'rock'); const p = createPlayer(); Object.assign(p, { x: r.x + 3, z: r.z, y: W.terrain(r.x + 3, r.z) }); run(p, 1.5, () => ({ x: -1 }), 0); assert.ok(Math.hypot(p.x - r.x, p.z - r.z) > 0.72 * r.s, 'не всередині'); Object.assign(p, { x: r.x, z: r.z, y: h.h + 2, vx: 0, vz: 0, grounded: false }); run(p, 1, () => ({}), 0); assert.equal(p.surf, 'rock');
});
// ---------- острови: на кожен, який видно, можна сісти ----------
const ALL = [...W.ISLETS.map((o) => o), ...W.FAR.map((o) => ({ ...o, r: o.s }))];
const drop = (o, k, a) => { const p = createPlayer(), x = o.x + Math.cos(a) * o.r * k, z = o.z + Math.sin(a) * o.r * k; Object.assign(p, { x, z, y: W.groundAt(x, z).h + 5, grounded: false, airT: 1 }); return p; }; // деякі острови на обрії перетинаються, тож рахуємо від найвищої поверхні
test('герой сідає на кожен острів, зокрема на ті, що на обрії', () => {
  for (const o of ALL) for (const k of [0, 0.4, 0.75]) for (const a of [0.3, 2.4, 4.5]) { const p = drop(o, k, a), ev = run(p, 3, () => ({}), 3); assert.ok(p.grounded && !ev.includes('caught') && Math.hypot(p.x - o.x, p.z - o.z) < o.r, `острів ${o.x.toFixed(0)},${o.z.toFixed(0)} k=${k}: y=${p.y.toFixed(1)}`); }
});
test('з острова на обрії можна злетіти знову, а після падіння герой удома', () => {
  for (const o of W.FAR) { const p = createPlayer(), home = { ...p.safe }; p.maxBeats = 7; Object.assign(p, { x: o.x, z: o.z, y: o.y + 9, grounded: false, airT: 1 }); run(p, 3, () => ({}), 3); assert.equal(p.beats, 7); assert.deepEqual(p.safe, home);
    const up = p.y; run(p, 0.5, (q, i) => ({ jump: i === 0 || i === 20 }), 3); assert.ok(p.y > up + 1); Object.assign(p, { x: o.x + o.s * 3, y: -29, vy: -5, grounded: false }); const ev = run(p, 5, () => ({}), 3); assert.ok(ev.includes('caught') && Math.hypot(p.x, p.z) < 70); }
});
test('крізь скелясту частину острова не пролетіти', () => {
  for (const o of ALL) for (const a of [0, 1.6, 3.9]) { const p = createPlayer(), c = Math.cos(a), s = Math.sin(a); Object.assign(p, { x: o.x + c * (o.r + 5), z: o.z + s * (o.r + 5), y: o.y - 0.5, yaw: Math.atan2(-c, -s), vx: -c * 10, vz: -s * 10, air: 10, grounded: false, gliding: true, airT: 1 });
    for (let i = 0; i < 180; i++) { stepPlayer(p, { ...idle, x: -c, z: -s, hold: true }, dt, 0); for (const b of ALL) { const q = W.SOLIDS.find((v) => v.taper && v.x === b.x && v.z === b.z), d = Math.hypot(p.x - b.x, p.z - b.z); assert.ok(!(p.y > q.y0 && p.y < q.top) || d > W.girth(q, p.y) - 0.3, `усередині острова ${b.x.toFixed(0)},${b.z.toFixed(0)}`); } } }
});

import { missing, nextOrb, pointer, beamWidth, orbGoal, route, VIA } from '../web/js/guide.js';
import { GUIDE } from '../web/js/config.js';
const lone = [27, 28, 29]; // одиночні острівці, куди сюжет не веде
test('Іскра мовчить, доки світлячків багато, і веде до найближчого з останніх', () => {
  const all = W.ORBS.map((_, i) => i), p = { x: 60, y: 8, z: 60 };
  assert.equal(nextOrb(W.ORBS, all, p), -1); assert.equal(nextOrb(W.ORBS, all.slice(0, GUIDE.orbsLeft + 1), p), -1); assert.equal(nextOrb(W.ORBS, [], p), -1);
  assert.notEqual(nextOrb(W.ORBS, all.slice(0, GUIDE.orbsLeft), p), -1);
  const left = missing(W.ORBS, all.filter((i) => !lone.includes(i))); assert.deepEqual(left, lone); assert.equal(nextOrb(W.ORBS, left, p), 29);
});
test('ціль Іскри не стрибає між майже рівними світлячками', () => {
  const o = [{ x: -50, y: 0, z: 0 }, { x: 50, y: 0, z: 0 }], at = (x) => ({ x, y: 0, z: 0 });
  assert.equal(nextOrb(o, [0, 1], at(5), 0), 0, 'тримає поточну'); assert.equal(nextOrb(o, [0, 1], at(20), 0), 1, 'міняє, коли інша значно ближча'); assert.equal(nextOrb(o, [1], at(-50), 0), 1, 'зібрану відпускає');
});
test('стрілка: вперед, праворуч, назад, ліворуч — відносно погляду камери', () => {
  const p = { x: 0, y: 10, z: 0 }, at = (x, z, y = 10) => ({ x, y, z }), deg = (o, yaw) => Math.round(pointer(o, p, yaw).a * 180 / Math.PI) + 0;
  assert.deepEqual([at(0, 50), at(-50, 0), at(50, 0)].map((o) => deg(o, 0)), [0, 90, -90]); assert.equal(Math.abs(deg(at(0, -50), 0)), 180);
  for (const yaw of [-3, -1, 0.5, 2, 9]) { // «праворуч» стрілки збігається з рухом праворуч у main.js
    const o = at(-Math.cos(yaw) * 40, Math.sin(yaw) * 40); assert.equal(deg(o, yaw), 90); assert.equal(deg(at(Math.sin(yaw) * 40, Math.cos(yaw) * 40), yaw), 0);
  }
});
test('стрілка поруч: сяйво, вище чи нижче, без блимання на межі', () => {
  const p = { x: 0, y: 10, z: 0 }, o = (x, y = 10) => ({ x, y, z: 0 });
  assert.equal(pointer(o(GUIDE.close + 1), p, 0).near, false); assert.equal(pointer(o(GUIDE.close + 1), p, 0, true).near, true); assert.equal(pointer(o(GUIDE.close + 3), p, 0, true).near, false);
  assert.deepEqual([26, 10, 1].map((y) => pointer(o(3, y), p, 0).lift), [1, 0, -1]); assert.ok(beamWidth(5) === 1 && beamWidth(90) > 3 && beamWidth(999) === 6);
});
test('підказки не називають сторін світу: дитина їх іще не знає', () => {
  const p = { x: 0, y: 10, z: 0 }, at = (x, z, y = 10) => ({ x, y, z });
  assert.equal(orbGoal(3, at(50, -50, 26), p), 'Залишилося 3 світлячки. Стрілка веде до найближчого'); assert.equal(orbGoal(5, at(0, 50), p), 'Залишилося 5 світлячків. Стрілка веде до найближчого'); assert.equal(orbGoal(1, at(0, 50), p), 'Залишився 1 світлячок. Стрілка веде до нього');
  assert.deepEqual([26, 10, 1].map((y) => orbGoal(2, at(3, 0, y), p)), ['Світлячок зовсім поруч, угорі', 'Світлячок зовсім поруч', 'Світлячок зовсім поруч, унизу']);
  for (const l of voiceLines()) assert.doesNotMatch(l.text, /північ|півноч|півден|півдн|на сход|на заход/i, l.text);
});
/** Гравець, що знає лише підказку: біжить за стрілкою, у потоці тримає крила, у падінні неквапно махає. */
function obey(i, from) {
  const p = createPlayer(), o = W.ORBS[i], seen = []; Object.assign(p, { x: from.x, z: from.z, y: W.groundAt(from.x, from.z).h }); p.maxBeats = p.beats = beats(3) + Math.floor(25 / LIGHT.orbsPerBeat); let how = 'go', falls = 0, last = 0, stuck = 0, side = 0, bx = p.x, bz = p.z;
  for (let k = 0; k < 150 * 60; k++) {
    const r = route(i, W.ORBS, W.UPDRAFTS, p, how); if (r.how !== how) seen.push(how = r.how); if (Math.hypot(p.x - o.x, p.y + 0.7 - o.y, p.z - o.z) < 1.55) return { seen, falls, t: k / 60 };
    if (k % 30 === 0) { const mv = Math.hypot(p.x - bx, p.z - bz); stuck = mv < 0.8 ? stuck + 1 : 0; if (stuck === 2) side = side > 0 ? -1.1 : 1.1; if (!stuck) side *= 0.7; bx = p.x; bz = p.z; }
    const a = Math.atan2(r.at.x - p.x, r.at.z - p.z) + (how === 'rise' ? 0 : side), d = Math.hypot(r.at.x - p.x, r.at.z - p.z), m = how === 'rise' ? Math.min(1, d) : 1, edge = !Number.isFinite(W.groundAt(p.x + Math.sin(a) * 2.5, p.z + Math.cos(a) * 2.5, p.y + 1).h);
    const flap = !p.grounded && p.vy < -1 && k - last > 50 && (how === 'go' || how === 'draft' || p.y < o.y + 1), jump = flap || (p.grounded && k - last > 20 && (how === 'rise' || (how === 'draft' && d < 3) || stuck > 0 || (edge && how !== 'draft'))); if (jump) last = k;
    if (stepPlayer(p, { x: Math.sin(a) * m, z: Math.cos(a) * m, jump, hold: !p.grounded && !flap && !(how !== 'draft' && how !== 'rise' && d < 3 && p.y > o.y), sprint: false }, dt, 3).includes('caught')) falls++;
  }
  return null;
}
test('за підказкою можна дістатися кожного світлячка за краєм долини', () => {
  const off = W.ORBS.map((_, i) => i).filter((i) => Math.hypot(W.ORBS[i].x, W.ORBS[i].z) > W.edge(Math.atan2(W.ORBS[i].z, W.ORBS[i].x))); assert.deepEqual(Object.keys(VIA).map(Number), off, 'шлях записано для кожного');
  for (const i of off) for (const from of [W.SPAWN, { x: 56, z: -44 }, { x: 34, z: 42 }, { x: -40, z: 30 }, ...[0, 1, 2, 3, 4, 5, 6].map((k) => W.ISLETS[k]).filter((s) => Math.hypot(s.x - W.ORBS[i].x, s.z - W.ORBS[i].z) > 20)]) { const r = obey(i, from); assert.ok(r, `світлячок ${i} із (${from.x}, ${from.z})`); assert.ok(r.falls <= 1, `світлячок ${i}: падінь ${r.falls}`); }
});
test('до високого острівця стрілка веде через потік, а не з краю в порожнечу', () => {
  const at = (x, z, y, q = {}) => ({ x, z, y, beats: 7, grounded: true, inDraft: false, ...q }), go = (i, p, was) => route(i, W.ORBS, W.UPDRAFTS, p, was), u = W.UPDRAFTS[1];
  const e = go(27, at(58, -47, 1.8)); assert.equal(e.how, 'draft'); assert.deepEqual([e.at.x, e.at.z], [u.x, u.z]);
  assert.equal(go(27, at(u.x, u.z, 5, { inDraft: true, grounded: false }), 'draft').how, 'rise'); assert.equal(go(27, at(u.x, u.z, u.top - 2, { inDraft: true, grounded: false }), 'rise').how, 'fly');
  assert.equal(go(27, at(40, -65, 20, { grounded: false, beats: 0 }), 'fly').how, 'fly', 'у польоті не повертає назад'); assert.equal(go(27, at(71, -70, 25)).how, 'go'); assert.match(orbGoal(2, W.ORBS[27], at(70, -70, 30), 'fly'), /Відпусти пробіл/); assert.equal(go(27, at(u.x + u.r + 1, u.z, 9, { grounded: false }), 'rise').how, 'rise', 'знесло з потоку — порада та сама'); assert.equal(go(29, at(36, 46, 1.2)).how, 'leap'); assert.equal(go(0, at(0, 0, 1)).how, 'go');
  for (const how of ['draft', 'rise', 'leap', 'fly']) for (const touch of [false, true]) { const t = orbGoal(2, W.ORBS[27], at(0, 0, 0), how, touch); assert.ok(t.length < 90); if (touch) assert.doesNotMatch(t, /пробіл/); }
});
test('до світлячків на одиночних острівцях можна долетіти', () => {
  const n = beats(3) + Math.floor(29 / LIGHT.orbsPerBeat);
  for (const i of lone) {
    const o = W.ORBS[i], ok = [...W.ISLETS, W.STONES[1], W.STONES[2]].filter((s) => Math.hypot(s.x - o.x, s.z - o.z) > 12).some((s) => { const p = createPlayer(); p.maxBeats = p.beats = n; Object.assign(p, { x: s.x + 2, z: s.z + 2, y: W.groundAt(s.x + 2, s.z + 2).h, grounded: true }); const r = goTo(p, { x: o.x, z: o.z, y: o.y - 1.2 }, 3, { r: 1.5, max: 60 }); return r && !r.falls; });
    assert.ok(ok, `світлячок ${i} недосяжний`);
  }
});

import { walkState } from '../web/js/save.js';
test('прогулянка: світ завжди прокинувся, а пам\'ятає вона лише квіти й друзів', () => {
  for (const raw of [null, 'x', { v: 1, stones: [], orbs: [1, 2], memories: [], pos: [1, 2, 3], blossoms: [[1, 2, 3]], bonds: { Мох: 2 }, mute: true, visits: 4 }]) { const s = walkState(raw); assert.deepEqual([s.stones, s.finale, s.memories, s.orbs, s.pos], [[0, 1, 2], true, [0, 1, 2], [], null]); }
  const s = walkState({ v: 1, blossoms: [[1, 2, 3]], bonds: { Мох: 2 }, mute: true }); assert.deepEqual([s.blossoms, s.bonds, s.mute], [[[1, 2, 3]], { Мох: 2 }, true]);
});

import { placeFoot, createFoot, cadence, touches, GAIT } from '../web/js/gait.js';
test('лапа на опорі не ковзає: крок, біг, спринт і поворот', () => {
  for (const [sp, turn] of [[1.5, 0], [4, 0], [7.2, 0], [10.5, 0], [7.2, 1.2]]) for (const fps of [30, 60]) {
    const p = { x: 0, z: 0, yaw: 0.4, vx: 0, vz: 0 }, feet = [createFoot(-1), createFoot(1)], last = [null, null]; let ph = 0, slip = 0, held = 0, steps = 0;
    for (let i = 0; i < fps * 4; i++) {
      p.yaw += turn / fps; p.vx = Math.sin(p.yaw) * sp; p.vz = Math.cos(p.yaw) * sp; p.x += p.vx / fps; p.z += p.vz / fps; const was = ph; ph += (Math.PI * 2 * cadence(sp).f) / fps; steps += touches(was, ph);
      feet.forEach((F, k) => { const g = placeFoot(F, p, sp, ph), w = [g.hx + g.rx, g.hz + g.rz]; assert.ok(Math.hypot(g.rx, g.rz) <= GAIT.slack + 1e-9 && g.lift >= 0); if (!g.lift && last[k]) { slip = Math.max(slip, Math.hypot(w[0] - last[k][0], w[1] - last[k][1])); held++; } last[k] = g.lift ? null : w; });
    }
    assert.ok(slip < 1e-6, `${sp} м/с, ${fps} к/с: ${slip}`); assert.ok(held > 0); assert.ok(Math.abs(steps - cadence(sp).f * 8) <= 1, `кроків ${steps}`);
  }
});

import { BELLS, PUDDLES, DANDELIONS, LOTUSES, OWLS, stepToys, resetToys } from '../web/js/toys.js'; import { TOYS } from '../web/js/config.js';
test('іграшки прогулянки стоять там, де до них можна дійти', () => {
  assert.equal(BELLS.length, TOYS.rows.length * TOYS.scale.length); assert.equal(PUDDLES.length, TOYS.puddles); assert.equal(DANDELIONS.length, TOYS.patches * TOYS.perPatch);
  for (const o of [...BELLS, ...PUDDLES, ...DANDELIONS, ...LOTUSES]) {
    const n = JSON.stringify([o.x, o.z].map((v) => +v.toFixed(1))); assert.ok(Math.abs(o.y - W.terrain(o.x, o.z)) < 0.01, `не на землі ${n}`); assert.ok(Math.hypot(o.x - W.POND.x, o.z - W.POND.z) > W.POND.r + 1, `у воді ${n}`);
    assert.ok(!W.SOLIDS.some((s) => o.y < s.top && o.y > s.y0 && Math.hypot(s.x - o.x, s.z - o.z) < W.girth(s, o.y) + 0.2), `у перешкоді ${n}`);
  }
});
test('іграшки відгукуються раз на дотик і відновлюються', () => {
  resetToys(); const at = (o, m = {}) => ({ x: o.x, y: o.y, z: o.z, vx: 0, vz: 0, yaw: 0, grounded: true, gliding: false, landT: 9, landV: 0, ...m }), away = at({ x: 0, y: 90, z: 0 }), sec = (P, s) => { const ev = []; for (let i = 0; i < s * 60; i++) ev.push(...stepToys(P, dt)); return ev; };
  const row = BELLS.filter((b) => b.row === 0), notes = []; for (let i = 0; i < row.length - 1; i++) for (let k = 0; k < 10; k++) { const a = row[i], b = row[i + 1], q = k / 10; notes.push(...stepToys(at({ x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q, z: a.z + (b.z - a.z) * q }, { vx: 1 }), dt).filter((e) => e.kind === 'bell').map((e) => e.o.note)); }
  assert.deepEqual(notes, TOYS.scale); // пробіг уздовж ряду — кожна нота раз і по черзі
  const b = BELLS[0]; sec(away, 1); assert.equal(sec(at(b), 2).filter((e) => e.o === b).length, 1); sec(away, 0.1); assert.equal(sec(at(b), 1).filter((e) => e.o === b).length, 1);
  const f = DANDELIONS[0]; assert.equal(sec(at(f), 1).filter((e) => e.o === f).length, 1); assert.equal(f.full, 0); sec(away, TOYS.regrow + TOYS.grow + 0.2); assert.equal(f.full, 1);
  const q = PUDDLES[0]; assert.equal(sec(at(q), 1).filter((e) => e.kind === 'splash').length, 1); sec(away, 0.1); const jump = stepToys(at(q, { landT: 0, landV: 9 }), dt).find((e) => e.kind === 'splash'); assert.ok(jump.k > 1); resetToys();
});
test('лотос розкривається поруч і стуляється, совеня радіє з паузою', () => {
  resetToys(); assert.equal(LOTUSES.length, TOYS.lotuses); assert.equal(OWLS.length, TOYS.owls); const near = (o, d) => ({ x: o.x + d, y: o.y, z: o.z, vx: 0, vz: 0, yaw: 0, grounded: true, gliding: false, landT: 9, landV: 0 }), sec = (P, s) => { const ev = []; for (let i = 0; i < s * 60; i++) ev.push(...stepToys(P, dt)); return ev; };
  const f = LOTUSES[0]; assert.equal(sec(near(f, 1.5), 3).filter((e) => e.o === f).length, 1); assert.equal(f.open, 1); sec(near(f, 3.5), 1); assert.equal(f.open, 1); sec(near(f, 30), 1.2); assert.equal(f.open, 0);
  const b = OWLS[0]; assert.equal(sec(near(b, 2), TOYS.owlRest - 1).filter((e) => e.o === b).length, 1); assert.equal(sec(near(b, 2), 1.5).filter((e) => e.o === b).length, 1); assert.ok(b.y > W.terrain(b.x, b.z) + 0.4); resetToys();
});

import * as Ch from '../web/js/chapter.js';
const fresh = (o = {}) => ({ ...sanitize(null), ...o });
test('перший розділ: мешканці прокидаються по черзі, Дерево не чекає на прохання', () => {
  const S = fresh(); assert.equal(Ch.active(S), -1); assert.equal(Ch.talk(S, 0), null);
  S.stones = [0]; assert.equal(Ch.active(S), 0); assert.equal(Ch.talk(S, 0).what, 'ask'); assert.equal(Ch.talk(S, 0).what, 'remind'); assert.equal(Ch.take(S, 0, 1), 1); assert.equal(Ch.take(S, 0, 1), 1);
  S.stones = [0, 1, 2]; assert.equal(Ch.active(S), -1); S.finale = true; assert.equal(Ch.active(S), 0); assert.ok(!Ch.awake(S, 2));
  for (const i of [0, 1, 2]) { if (i) Ch.talk(S, i); [0, 1, 2].forEach((k) => Ch.take(S, i, k)); assert.match(Ch.goal(S, i), /Росі|Сплюші|Кленові/); const r = Ch.talk(S, i); assert.equal(r.what, 'thanks'); assert.equal(r.end, i === 2); }
  assert.ok(Ch.done(S)); assert.equal(Ch.active(S), -1); assert.equal(Ch.talk(S, 2), null);
});
test('розділ переживає збереження: старе, повне й пошкоджене', () => {
  const S = fresh({ stones: [0] }); Ch.talk(S, 0); Ch.take(S, 0, 2); assert.deepEqual(sanitize(JSON.parse(JSON.stringify(S))).chapter, S.chapter);
  for (const c of [undefined, null, 5, {}, { q: 'x', got: 1 }, { q: [7, -1, null], got: [[9], 3, null] }]) assert.deepEqual(sanitize({ v: 1, chapter: c }).chapter, Ch.blankChapter());
  assert.deepEqual(sanitize({ v: 1, chapter: { q: [2, 1, 0], got: [[], [1, 1, 8], [0]] } }).chapter, { q: [2, 1, 0], got: [[0, 1, 2], [1], []] });
});
test('до мешканців і їхніх речей можна дістатися з тими крилами, що вже є', () => {
  const at = (x, z, b) => { const p = createPlayer(); return Object.assign(p, { x, z, y: W.groundAt(x, z).h, grounded: true, maxBeats: b, beats: b }); }, [ro, sp, kl] = Ch.FRIENDS;
  for (const o of [...ro.items, ...kl.items, sp.at, Ch.PLAZA]) assert.ok(Number.isFinite(W.terrain(o.x, o.z)) && !W.SOLIDS.some((s) => o.y < s.top && o.y > s.y0 && Math.hypot(s.x - o.x, s.z - o.z) < W.girth(s, o.y) + 0.3), JSON.stringify(o));
  for (const o of ro.items) assert.ok(goTo(at(-22, 24, beats(1)), { x: o.x, z: o.z }, 1, { r: 1.6, max: 30, air: true }), 'крапля');
  const U = W.UPDRAFTS[0], T = sp.items[0], p = at(U.x, U.z, beats(2)); let ok = false; for (let i = 0; i < 1200 && !ok; i++) { { const x = U.x - p.x, z = U.z - p.z, l = Math.hypot(x, z) || 1; stepPlayer(p, { ...idle, x: x / l, z: z / l, jump: i === 5, hold: i > 5 }, dt, 2); }; ok = Math.hypot(p.x - T.x, p.z - T.z) < sp.reach && Math.abs(p.y + 0.7 - T.y) < 2.2; } assert.ok(ok, 'пір\'їна в потоці');
  for (const o of sp.items.slice(1)) { const r = goTo(at(sp.at.x, sp.at.z, beats(2)), { x: o.x, z: o.z, y: o.y - 1.2 }, 2, { r: 1.7, max: 60, air: true }); assert.ok(r && !r.falls, `пір'їна на грибі ${o.x}`); }
});

import { createMood, stepMood, say as speak, TEMPER } from '../web/js/friends.js';
test('міміка мешканців: сон, пробудження, сміх, моргання, махання й розмова', () => {
  for (const c of W.CREATURES) assert.ok(TEMPER[c.name], c.name);
  for (const [k, name] of Object.keys(TEMPER).entries()) for (const fps of [20, 60]) {
    const m = createMood(name, k + 1), seen = {}, go = (c, sec) => { let words = 0; for (let i = 0; i < sec * fps; i++) { words += stepMood(m, { awake: 1, joy: 0, dist: 99, yaw: 0, up: 0, vy: 0, air: 0, go: false, calls: false, ...c }, 1 / fps); seen[m.act] = 1; for (const [n, v] of Object.entries(m.pose)) assert.ok(Number.isFinite(v) && Math.abs(v) < 4, `${name} ${n} ${v}`); } return words; };
    go({ awake: 0 }, 2); assert.ok(m.pose.open < 0.05 && !m.pose.happy && m.pose.earLP > 0.9, 'спить'); go({}, 1); assert.ok(m.pose.mouth > 0.5, 'позіхає, прокинувшись');
    let blinks = 0, was = 1; go({}, 2); for (let i = 0; i < 30 * fps; i++) { go({}, 1 / fps); if (m.pose.open < 0.3 && was >= 0.3) blinks++; was = m.pose.open; } assert.ok(blinks >= 4 && blinks < 40, `моргань ${blinks}`); assert.ok(TEMPER[name].likes.some((a) => seen[a]), 'має витівки');
    go({ joy: 1 }, 1); assert.ok(m.pose.happy && m.pose.open < 0.1 && m.pose.pawL > 1.5, 'сміється'); go({}, 1); seen.wave = 0; let raised = 0; for (let i = 0; i < 12 * fps; i++) { go({ dist: 8, calls: true }, 1 / fps); raised = Math.max(raised, m.pose.pawR); } assert.ok(seen.wave && raised > 1.8, 'махає');
    speak(m, 'Озеро повернулося! А мої краплі розкотилися.'); assert.ok(go({ dist: 2 }, 3) >= 5, 'говорить складами'); assert.equal(go({ dist: 2 }, 3), 0);
    go({ dist: 4, yaw: 0.8 }, 2); assert.ok(m.pose.lookX > 0.4, 'дивиться на Лумі');
  }
});

import { createVoice, pick, spoken, lineId, CAST } from '../web/js/voice.js';
import { voiceLines } from '../tools/voice-script.js';
test('голос: лише український, перевага — голосам пристрою', () => {
  const v = (name, lang, localService = true) => ({ name, lang, localService, voiceURI: name }); assert.equal(pick([]), null); assert.equal(pick(null), null); assert.equal(pick([v('Milena', 'ru-RU'), v('Samantha', 'en-US')]), null);
  assert.equal(pick([v('Milena', 'ru-RU'), v('Net', 'uk-UA', false), v('Lesya', 'uk_UA')]).name, 'Lesya'); assert.equal(pick([v('Lesya', 'uk-UA'), v('Lesya (Enhanced)', 'uk-UA')]).name, 'Lesya (Enhanced)'); assert.equal(pick([v('Net', 'uk', false)]).name, 'Net');
});
test('текст для вуха: без клавіш, з числами словами', () => {
  assert.equal(spoken('', 'WASD — рух, пробіл — стрибок.'), ''); assert.equal(spoken('Рося', 'обнюхує твою лапку.'), 'Рося обнюхує твою лапку.'); assert.equal(spoken('Крила', 'Тримай пробіл.'), 'Крила. Тримай пробіл.'); assert.equal(spoken('', ''), '');
  for (const F of Ch.FRIENDS) { assert.ok(CAST[F.name], F.name); for (const n of [0, 1, 2]) assert.match(spoken('', F.find(n)), /(нуль|один|два) з трьох/); for (const x of [F.ask, F.remind, F.thanks, F.meet, F.back]) assert.ok(spoken('', x) && !/[\u00a0—]/.test(spoken('', x))); }
});
test('голос: починає, замовкає, не зависає й не заважає там, де його немає', () => {
  let T = 0, cancels = 0; const said = [], changes = []; class Say { constructor(t) { this.text = t; } } const synth = { getVoices: () => [{ name: 'Lesya', lang: 'uk-UA', localService: true, voiceURI: '' }], speak: (u) => said.push(u), cancel: () => { cancels++; } };
  const V = createVoice({ synth, Say, now: () => T, on: true, change: (v) => changes.push(v.busy) }); assert.ok(V.ready && !V.busy);
  assert.ok(V.read('Рося', 'Привіт', 'Рося')); assert.equal(said[0].text, 'Привіт'); assert.equal(said[0].pitch, CAST['Рося'][0]); assert.ok(V.busy && V.who === 'Рося'); said[0].onstart(); said[0].onend(); assert.ok(!V.busy && V.who === '');
  V.read('', 'Перша'); V.read('', 'Друга'); assert.equal(cancels, 1); said[1].onend(); assert.ok(V.busy, 'стара репліка не обриває нову'); said[2].onstart(); T += 60000; assert.ok(!V.busy, 'кінець без повідомлення');
  V.read('', 'Слово'); V.mute(true); assert.ok(!V.busy && !V.read('', 'Тиша')); V.mute(false); V.toggle(); assert.ok(!V.read('', 'Ні')); V.toggle(); assert.ok(!V.read('', 'WASD'));
  for (let i = 0; i < 2; i++) { assert.ok(V.read('', 'Мовчить')); T += 5000; assert.ok(!V.busy); } assert.ok(!V.can, 'голос, що двічі не почався, вимикаємо'); assert.equal(changes.at(-1), false);
  for (const o of [{ synth: null, Say: null }, { synth: { getVoices: () => { throw Error('ні'); } }, Say }, { synth: { getVoices: () => [] }, Say }]) { const N = createVoice({ ...o, on: true }); N.prime(); assert.ok(!N.can && !N.read('', 'Привіт') && !N.busy); N.stop(); }
});
import * as Mission from '../web/js/mission.js';
test('записані репліки: свій код у кожної, запис важливіший за голос пристрою', () => {
  const rows = voiceLines(), ids = rows.map((r) => r.id); assert.equal(new Set(ids).size, ids.length); assert.ok(rows.length >= 30); for (const r of rows) assert.equal(r.id, lineId(r.who, r.text)); assert.notEqual(lineId('Рося', 'Так'), lineId('Клен', 'Так'));
  const L = [], stops = []; const V = createVoice({ synth: null, Say: null, now: () => 0, play: (url, began, ended) => { L.push({ url, began, ended }); return () => stops.push(url); } }), F = Ch.FRIENDS[0]; V.use({ [lineId('Рося', spoken('', F.ask))]: 'a.mp3', [lineId('', spoken('', F.find(1)))]: 'g.mp3' });
  assert.ok(V.has('Рося', F.ask, 'Рося') && V.has('', F.find(1)) && !V.has('', F.find(2))); assert.ok(V.read('Рося', F.ask, 'Рося')); assert.ok(V.busy && V.who === 'Рося'); L[0].began(); L[0].ended(); assert.ok(!V.busy);
  V.read('', F.find(1)); V.stop(); assert.deepEqual(stops, ['g.mp3']); assert.ok(!V.read('', F.find(2))); V.mute(true); assert.ok(!V.read('', F.find(1))); V.use(null); V.mute(false); assert.ok(!V.read('', F.find(1)));
});
test('мапу пройдено: історія окремо, знахідки окремо, свято лише раз', () => {
  const S = sanitize(null), all = W.ORBS.map((_, i) => i); assert.ok(!Mission.storyDone(S) && !Mission.allFound(S)); S.stones = [0, 1, 2]; S.finale = true; assert.ok(!Mission.storyDone(S)); S.chapter.q = [2, 2, 2]; assert.ok(Mission.storyDone(S) && !Mission.allFound(S));
  S.memories = [0, 1, 2]; S.orbs = all.slice(1); assert.ok(!Mission.allFound(S)); S.orbs = [...all.slice(1), 77]; assert.ok(!Mission.allFound(S), 'невідомий світлячок не рахується'); S.orbs = all; assert.ok(Mission.allFound(S)); assert.deepEqual(Mission.rows(S, Mission.VALLEY.extra).at(-1), { label: 'Світлячки', need: 32, have: 32, done: true });
  S.full = true; assert.equal(sanitize(JSON.parse(JSON.stringify(S))).full, true); assert.equal(sanitize({ ...S, orbs: [] }).full, false); assert.equal(sanitize({ ...S, full: 'так' }).full, false);
  const M = Object.fromEntries(['stones', 'finale', 'memories', 'orbs'].map((k) => [k, S[k]])); assert.ok(!Mission.allFound({ ...sanitize(null), ...M }), 'без друзів історію не завершено');
});

import { plan, request, parseKey, cleanKey, gain } from '../tools/voice-make.js';
test('запис реплік: по одній на роль, без повторів, ключа в запиті немає', () => {
  const R = voiceLines(); assert.deepEqual(plan(R, { sample: true }).map((r) => r.who), ['Рося', 'Сплюша', 'Клен', '']); assert.equal(plan(R, { have: () => true }).length, 0); assert.deepEqual(plan(R, { have: () => true, only: [R[3].id] }), [R[3]]); assert.equal(plan(R).length, R.length);
  for (const r of R) { const q = request(r, 'a/b'); assert.ok(q.url.includes('a%2Fb') && q.body.text.endsWith(r.say ?? r.text) && (!r.say || spoken('', r.say) === r.text) && /^\[[a-z, ]+\] /.test(q.body.text) && q.body.language_code === 'uk'); assert.ok(q.body.seed >= 0 && q.body.seed < 4294967296 && !JSON.stringify(q).includes('key')); }
});
test('ключ читається з файлу в будь-якому звичному записі', () => { for (const t of ['ELEVENLABS_API_KEY=sk_1', 'A=2\nexport ELEVENLABS_API_KEY="sk_1"\n', "ELEVENLABS_API_KEY = 'sk_1'"]) assert.equal(parseKey(t), 'sk_1'); for (const t of ['', null, 'OTHER=1', '#ELEVENLABS_API_KEY=x']) assert.equal(parseKey(t), ''); });
test('вставлений ключ очищається від зайвого', () => { for (const t of ['sk_1', ' sk_1\n', '"sk_1"', '\x1b[200~sk_1\x1b[201~', 'export ELEVENLABS_API_KEY=sk_1']) assert.equal(cleanKey(t), 'sk_1'); assert.equal(cleanKey('  '), ''); });
import fsv from 'node:fs';
test('кожна репліка має запис, зайвих немає', () => {
  const D = new URL('../web/assets/voice/', import.meta.url), map = JSON.parse(fsv.readFileSync(new URL('lines.json', D))), ids = voiceLines().map((r) => r.id).sort(); assert.deepEqual(Object.keys(map).sort(), ids);
  assert.deepEqual(fsv.readdirSync(D).filter((f) => f.endsWith('.mp3')).sort(), ids.map((i) => i + '.mp3')); for (const i of ids) assert.ok(fsv.statSync(new URL(i + '.mp3', D)).size > 8000, i);
  assert.equal(gain('  Integrated loudness:\n    I:         -23.3 LUFS\n'), 5.3); assert.equal(gain('    I:         -70.0 LUFS'), null); assert.equal(gain(''), null);
});
import * as Txt from '../web/js/texts.js';
test('камені й брама озвучені для кожного порядку пробудження', () => {
  const ids = new Set(voiceLines().map((r) => r.id)), said = (t, x) => assert.ok(ids.has(lineId('', spoken(t, x))), t + ' ' + x);
  for (const i of [0, 1, 2]) for (const last of [false, true]) for (const touch of [false, true]) said(...Txt.stoneWoke(i, last, touch)); for (const g of [...Txt.STONE_GOAL, Txt.GATE_GOAL]) said('', g); said(...Txt.GATE_OPEN);
});
