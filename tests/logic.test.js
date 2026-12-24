import test from 'node:test'; import assert from 'node:assert/strict';
import * as W from '../web/js/world.js'; import { createPlayer, stepPlayer } from '../web/js/player.js'; import { Duet, SONGS } from '../web/js/resonance.js'; import { sanitize } from '../web/js/save.js'; import { MOVE, LIGHT } from '../web/js/config.js';
const dt = 1 / 60, idle = { x: 0, z: 0, jump: false, hold: false, sprint: false };
const beats = (stones) => (stones ? LIGHT.firstBeats + (stones - 1) * LIGHT.beatsPerStone : 0); // без бонусів за світло: найгірший випадок
function run(p, sec, f, n) { const ev = []; for (let i = 0; i < sec * 60; i++) ev.push(...stepPlayer(p, { ...idle, ...f(p, i) }, dt, n)); return ev; }
/** Бот: іде до точки; якщо застряг — стрибає, у повітрі махає та ширяє. */
function goTo(p, T, n, { r = 2.5, max = 40, air = false } = {}) {
  let stuck = 0, bx = p.x, bz = p.z, side = 0, falls = 0;
  for (let i = 0; i < max * 60; i++) {
    const d = Math.hypot(T.x - p.x, T.z - p.z); if (d < r && (!T.y || Math.abs(p.y - T.y) < 3) && (air || p.grounded)) return { t: i / 60, falls };
    if (i % 30 === 0) { const mv = Math.hypot(p.x - bx, p.z - bz); stuck = mv < 0.8 ? stuck + 1 : 0; if (stuck === 2) side = side > 0 ? -1.1 : 1.1; if (!stuck) side *= 0.5; bx = p.x; bz = p.z; }
    const a = Math.atan2(T.x - p.x, T.z - p.z) + side, need = T.y !== undefined && p.y < T.y + 1.5; const jump = p.grounded ? stuck > 0 && i % 20 === 0 : p.vy < -1 && (need || d > 6) && i % 12 === 0;
    if (stepPlayer(p, { x: Math.sin(a), z: Math.cos(a), jump, hold: !p.grounded, sprint: false }, dt, n).includes('caught')) falls++;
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
  const p = createPlayer(); p.maxBeats = p.beats = 2; Object.assign(p, { y: p.y + 30, grounded: false, airT: 1 }); run(p, 2, () => ({ hold: true, z: -1 }), 0); assert.ok(p.vy >= -MOVE.glideFall - 0.6); const ev = run(p, 1, (_, i) => ({ jump: i % 10 === 0 }), 0); assert.equal(ev.filter((e) => e === 'flap').length, 2); run(p, 6, () => ({}), 0); assert.equal(p.beats, 2);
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

import { missing, nextOrb, direction, orbGoal } from '../web/js/guide.js';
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
test('підказка називає кількість, сторону світу й висоту', () => {
  const p = { x: 0, y: 10, z: 0 }, at = (x, z, y = 10) => ({ x, y, z });
  assert.deepEqual([at(0, -50), at(50, -50), at(50, 0), at(50, 50), at(0, 50), at(-50, 50), at(-50, 0), at(-50, -50)].map((o) => direction(o, p)), ['на півночі', 'на північному сході', 'на сході', 'на південному сході', 'на півдні', 'на південному заході', 'на заході', 'на північному заході']);
  assert.equal(orbGoal(3, at(50, -50, 26), p), 'Залишилося 3 світлячки. Найближчий — на північному сході, вище'); assert.equal(orbGoal(5, at(0, 50, 1), p), 'Залишилося 5 світлячків. Найближчий — на півдні, нижче'); assert.equal(orbGoal(1, at(3, 0), p), 'Залишився 1 світлячок. Він зовсім поруч');
});
test('до світлячків на одиночних острівцях можна долетіти', () => {
  const n = beats(3) + Math.floor(29 / LIGHT.orbsPerBeat);
  for (const i of lone) {
    const o = W.ORBS[i], ok = [...W.ISLETS, W.STONES[1], W.STONES[2]].filter((s) => Math.hypot(s.x - o.x, s.z - o.z) > 12).some((s) => { const p = createPlayer(); p.maxBeats = p.beats = n; Object.assign(p, { x: s.x + 2, z: s.z + 2, y: W.groundAt(s.x + 2, s.z + 2).h, grounded: true }); const r = goTo(p, { x: o.x, z: o.z, y: o.y - 1.2 }, 3, { r: 1.5, max: 60 }); return r && !r.falls; });
    assert.ok(ok, `світлячок ${i} недосяжний`);
  }
});
