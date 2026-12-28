import test from 'node:test';
import assert from 'node:assert/strict';
import * as W from '../web/js/forest-world.js';
import { Echo, ECHO, createForest, forestState, voicesHome, hear } from '../web/js/forest.js';
import { createPlayer, stepPlayer } from '../web/js/player.js';
const dt = 1 / 60, go = (p, x, z) => { const d = Math.hypot(x - p.x, z - p.z) || 1; return { x: (x - p.x) / d, z: (z - p.z) / d, jump: false, hold: false, sprint: false }; };
test('ліс: усе стоїть на землі, пеньки вільні й не зливаються', () => {
  assert.ok(W.TREES.length > 90); for (const o of [...W.STUMPS, ...W.SINGERS, ...W.TREES, W.SPAWN]) assert.ok(Number.isFinite(W.terrain(o.x, o.z)));
  W.STUMPS.forEach((s, i) => { for (const q of W.STUMPS.slice(i + 1)) assert.ok(Math.hypot(s.x - q.x, s.z - q.z) > 2 * W.STUMP.r + 0.4, `пеньки ${i}`); for (const o of W.SOLIDS) assert.ok(Math.hypot(s.x - o.x, s.z - o.z) > o.r + W.STUMP.r + 0.3, `перешкода біля пенька ${i}`); });
  for (const g of W.GLADES) { assert.ok(g.song.every((n) => n < g.notes.length)); assert.ok(g.song.every((n, i) => n !== g.song[i - 1]), 'двічі поспіль на той самий пеньок не стати'); assert.deepEqual([...new Set(g.song)].length, g.notes.length); }
});
test('пісня: слухати, помилятися без втрат, отримати допомогу', () => {
  const e = new Echo({ song: [3, 1, 2], blind: true }), run = (s) => { const o = []; for (let i = 0; i < s * 60; i++) { const q = e.step(dt, true); if (q) o.push(q); } return o; };
  assert.equal(e.press(0), 'free'); assert.deepEqual(run(4).map((q) => q.note), [3, 1, 2]); assert.ok(!e.lit); assert.equal(e.state, 'wait'); assert.equal(e.press(0), 'miss'); assert.equal(e.press(0), 'free', 'під час співу помилок немає'); assert.equal(run(5).length, 3);
  assert.equal(e.press(3), 'ok'); assert.equal(e.press(3), 'free'); assert.equal(e.press(0), 'miss'); assert.equal(e.k, 1, 'знайдене не губиться'); assert.ok(e.lit); assert.ok(run(5).every((q) => q.lit)); assert.equal(run(ECHO.again + 4).length, 3, 'нагадує сама');
  e.step(dt, false); assert.equal(e.state, 'idle'); assert.equal(e.press(1), 'ok'); assert.equal(e.press(2), 'done'); assert.equal(e.step(dt, true), null); assert.equal(e.press(0), 'free');
});
test('увесь ліс проходиться пішки, Орган чекає на три голоси', () => {
  for (const order of [[0, 1, 2], [2, 0, 1]]) {
    const p = createPlayer(W), F = createForest(); let done = 0, calls = 0; const walk = (x, z, r, max) => { for (let i = 0; i < max * 60; i++) { if (Math.hypot(p.x - x, p.z - z) < r) return true; stepPlayer(p, go(p, x, z), dt, 0, W); for (const e of F.step(p, dt, W.STUMPS)) { if (e.how === 'done') done++; if (e.kind === 'call') calls++; } } return false; };
    const O = W.STUMPS.filter((s) => s.g === 3)[2]; assert.ok(walk(O.x, O.z, 0.4, 20)); assert.equal(F.E[3].k, 0); const hub = () => walk(0, 10.5, 1.5, 30) || walk(-8, 6, 2, 20);
    for (const g of [...order, 3]) { hub(); const G = W.GLADES[g], cx = G.x, cz = G.organ ? G.z + 10 : G.z; if (g === 2) assert.ok(walk(-9, 5, 1.5, 20) && walk(-10, -14, 2, 20)); assert.ok(walk(cx, cz, 1.2, 40), `галявина ${G.name}`);
      for (const n of G.song) { const s = W.STUMPS.find((q) => q.g === g && q.k === n); assert.ok(walk(s.x, s.z, 0.35, 12), `${G.name}: пеньок ${n}`); assert.ok(walk(cx, cz, 0.8, 12)); } assert.equal(F.E[g].state, 'done', G.name); if (g === 2) assert.ok(walk(-10, -14, 2, 20) && walk(-9, 5, 1.5, 20)); }
    assert.equal(done, 4); assert.equal(F.next, -1); assert.ok(calls > 2); assert.deepEqual(F.report().map((r) => r[2]), [0, 0, 0, 0]);
  }
});
test('пробіг по чужому пеньку — гра, зупинка — відповідь', () => {
  const F = createForest(), G = W.GLADES[0], at = (s, sec) => { const o = []; for (let i = 0; i < sec * 60; i++) o.push(...F.step({ x: s.x, z: s.z, grounded: true }, dt, W.STUMPS)); return o; }, S = W.STUMPS.filter((s) => s.g === 0); at(G, 5);
  assert.deepEqual(at(S[2], 0.2).map((e) => e.how), ['free']); at(G, 0.2); assert.equal(F.E[0].misses, 0); assert.ok(at(S[2], 0.6).some((e) => e.kind === 'miss')); assert.equal(F.E[0].misses, 1); at(G, 5); at(S[0], 0.1); assert.equal(F.E[0].k, 1);
  const right = (s) => Math.cos(Math.atan2(G.x, G.z)) * -(s.x - G.x) + Math.sin(Math.atan2(G.x, G.z)) * (s.z - G.z); assert.ok(right(S[0]) < right(S[2]), 'низька нота ліворуч');
});
test('голос чути гучніше зблизька й з правильного боку', () => {
  const p = { x: 0, z: 0 }; assert.ok(hear(p, Math.PI, { x: 5, z: 0 }).gain > hear(p, Math.PI, { x: 40, z: 0 }).gain * 3);
  // камера дивиться на −z (yaw = π), +x — праворуч
  assert.ok(hear(p, Math.PI, { x: 9, z: 0 }).pan > 0.6); assert.ok(hear(p, Math.PI, { x: -9, z: 0 }).pan < -0.6); assert.ok(Math.abs(hear(p, Math.PI, { x: 0, z: -9 }).pan) < 0.01);
});

import * as V from '../web/js/world.js';
import { PLAZA } from '../web/js/chapter.js';
import * as Mission from '../web/js/mission.js';
import { sanitize } from '../web/js/save.js';
test('ліс пам\'ятає пісні, а пошкоджене збереження безпечне', () => {
  const F = createForest(), G = W.GLADES; G[0].song.forEach((n) => F.E[0].press(n)); F.E[1].press(0); F.E[2].misses = 2; const raw = JSON.parse(JSON.stringify(F.state({ x: 1.234, z: 5 }))), B = createForest(raw);
  assert.equal(B.E[0].state, 'done'); assert.equal(B.E[1].k, 1); assert.ok(B.E[2].lit); assert.equal(B.next, 1); assert.deepEqual(raw.pos, [1.23, 5]); assert.deepEqual(B.state({ x: 1.234, z: 5 }), raw);
  for (const bad of [null, 5, 'x', [], { v: 2 }, { v: 1 }, { v: 1, k: 'ab', misses: null, pos: [1] }, { v: 1, k: [NaN, -4, 1e9, 6], pos: ['a', 1] }]) { const S = forestState(bad); assert.ok(S.k.every((k, i) => Number.isInteger(k) && k >= 0 && k <= G[i].song.length)); assert.equal(S.pos, null); assert.equal(S.k[3], 0, 'Орган чекає на голоси'); createForest(bad); }
  const all = forestState({ v: 1, k: G.map((g) => g.song.length) }); assert.equal(voicesHome(all), 3); assert.ok(Mission.storyDone(all, Mission.FOREST)); assert.equal(createForest(all).next, -1); assert.ok(!Mission.storyDone(forestState(null), Mission.FOREST));
});
test('брами: до них можна дійти, крізь них пройти, а після повернення не затягує назад', () => {
  for (const [M, from] of [[V, PLAZA], [W, W.SPAWN]]) {
    const g = M.GATE, f = g.front, p = createPlayer(M); Object.assign(p, { x: from.x, z: from.z, y: M.groundAt(from.x, from.z).h }); assert.ok(!V.inGate(g, { ...f, y: g.y }) && !V.inGate(g, p));
    for (const s of M.SOLIDS) assert.ok(Math.hypot(s.x - f.x, s.z - f.z) > s.r + 0.6 || s.y0 > g.y + 3, 'місце повернення вільне'); let ok = false; const to = [f, g]; let i = 0;
    for (let k = 0; k < 40 * 60 && !ok; k++) { if (i < 1 && Math.hypot(p.x - f.x, p.z - f.z) < 1) i = 1; stepPlayer(p, go(p, to[i].x, to[i].z), dt, 3, M); ok = V.inGate(g, p); } assert.ok(ok, 'дійшли до брами');
  }
});
test('брама відчиняється лише після історії долини', () => {
  const S = { v: 1, stones: [0, 1, 2], finale: true, forest: true, chapter: { q: [2, 2, 2], got: [[], [], []] } }; assert.equal(sanitize(S).forest, true); assert.equal(sanitize({ ...S, chapter: { q: [2, 2, 1], got: [[], [], []] } }).forest, false); assert.equal(sanitize({ v: 1 }).forest, false);
});

test('знахідки лісу: окремі сухі місця за межами пісень, кожне можна взяти лише раз', () => {
  const F = createForest(), spots = [...W.BELLS, ...W.MEMORIES];
  assert.deepEqual([W.BELLS.length, W.MEMORIES.length], [24, 3]);
  for (const q of spots) {
    assert.equal(W.groundAt(q.x, q.z).h, q.y);
    assert.ok(W.flow(q.x, q.z).d > W.BROOK.w);
    const d = (s) => Math.hypot(q.x - s.x, q.z - s.z);
    assert.ok(W.SOLIDS.every((s) => d(s) > s.r + 1.5));
    assert.ok(W.GLADES.every((g) => d(g) > ECHO.near + (g.organ ? 3 : 0) + 1.5));
    assert.ok(spots.every((s) => s === q || d(s) > 3));
    const take = () => F.step({ ...q, grounded: true }, dt, W.STUMPS).filter((e) => ['bell', 'memory'].includes(e.kind));
    assert.equal(take()[0].kind, q.title ? 'memory' : 'bell');
    assert.deepEqual(take(), []);
  }
  assert.equal(F.next, 0);
  assert.equal(F.full, false);
  const state = F.state();
  assert.equal(Mission.allFound(state, Mission.FOREST), false);
  state.k = W.GLADES.map((g) => g.song.length);
  assert.equal(Mission.allFound(state, Mission.FOREST), true);
  assert.equal(createForest(state).full, true);
});

test('ліс: межа дотику, висота, політ, повернення й незалежна копія стану', () => {
  const q = W.BELLS[0], F = createForest();
  const touch = (p) => F.step({ ...q, grounded: true, ...p }, dt, W.STUMPS).some((e) => e.kind === 'bell');
  assert.ok(!touch({ grounded: false }));
  assert.ok(!touch({ y: q.y + 1.41 }));
  assert.ok(!touch({ x: q.x + 1.501 }));
  assert.ok(touch({ x: q.x + 1.5 }));
  const s = F.state(q), back = createForest(s);
  s.bells[0] = 0;
  assert.equal(F.bells[0], 1);
  assert.equal(back.bells[0], 1);
  assert.equal(back.begun, true);
  assert.ok(!back.step({ ...q, grounded: true }, dt, W.STUMPS).some((e) => e.kind === 'bell'));
});

test('ліс: стара завершена історія, пошкоджені прапорці та повтор', () => {
  const old = { v: 1, k: W.GLADES.map((g) => g.song.length), visits: 7, pos: [4, 7] };
  const F = createForest(old);
  assert.equal(F.done, true);
  assert.equal(F.full, false);
  assert.equal(F.state().visits, 7);
  assert.deepEqual(forestState(old).pos, old.pos);
  const bad = forestState({ ...old, bells: [1, true, '1', 2, -1, null, ...Array(30).fill(1)], memories: { 0: 1 }, full: true });
  assert.equal(bad.bells.length, 24);
  assert.deepEqual(bad.bells.slice(0, 6), [1, 0, 0, 0, 0, 0]);
  assert.deepEqual(bad.memories, [0, 0, 0]);
  assert.equal(createForest(bad).full, false);
  assert.deepEqual(forestState({ ...bad, v: 2 }), forestState(null));
  assert.equal(createForest().begun, false);
});

import { loadForest, storeMap } from '../web/js/save.js';
test('ліс: відмова запису не нищить попередній стан, повтор зберігає знахідку окремо від гнізда', (t) => {
  const slots = new Map([['lumi.lake.nest.v1', 'окремий слід'], ['lumi.forest.v1', '{"v":1,"visits":2}']]);
  let fail = true;
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => { if (original) Object.defineProperty(globalThis, 'localStorage', original); else delete globalThis.localStorage; });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key) => slots.get(key) ?? null,
    setItem(key, value) { if (fail) throw Error('quota'); slots.set(key, value); },
  } });
  const saved = loadForest(), F = createForest(saved);
  F.step({ ...W.MEMORIES[0], grounded: true }, dt, W.STUMPS);
  assert.equal(storeMap('forest', F.state(), saved), false);
  assert.equal(loadForest().memories[0], 0);
  assert.equal(loadForest().visits, 2);
  fail = false;
  assert.equal(storeMap('forest', F.state(), saved), true);
  assert.equal(loadForest().memories[0], 1);
  assert.ok(storeMap('forest', forestState(null), saved));
  assert.equal(loadForest().memories[0], 0);
  assert.equal(slots.get('lumi.lake.nest.v1'), 'окремий слід');
  slots.delete('lumi.forest.v2');
  slots.set('lumi.forest.v1', '{');
  assert.deepEqual(loadForest(), forestState(null));
});

import { road, canEnter } from '../web/js/road.js';

test('прохання належить поточній галявині, вихід і повернення зберігають відповідь', () => {
  let F = createForest();
  for (const i of [2, 0, 1]) {
    const g = W.GLADES[i];
    const step = p => F.step({ ...p, grounded: true }, dt, W.STUMPS);
    const previous = F.spent[i];
    step(g);
    assert.equal(F.active, i);
    assert.equal(F.spent[i], previous + dt);
    for (const [j, k] of g.song.entries()) {
      const s = W.STUMPS.find(s => s.g === i && s.k === k);
      const event = step(s).find(e => e.kind === 'press');
      assert.equal(event.how, j + 1 === g.song.length ? 'done' : 'ok');
      step(W.SPAWN);
      assert.equal(F.active, -1);
      F = createForest(F.state());
      step(g);
      assert.equal(F.E[i].k, j + 1);
    }
    assert.equal(F.active, -1);
    assert.ok(F.report()[i][0].includes('✓'));
    assert.equal(step(W.STUMPS.find(s => s.g === i)).find(e => e.kind === 'press').how, 'free');
  }
  assert.equal(F.next, 3);
  assert.equal(F.voices, 3);
});

test('відмітка після останньої пісні, дзвіночка або спогаду, озеро лише за історією', () => {
  for (const order of ['songs bells memories', 'memories songs bells', 'bells memories songs']) {
    const F = createForest();
    const step = p => F.step({ ...p, grounded: true }, dt, W.STUMPS);
    const songs = W.GLADES.flatMap((g, i) => g.song.map(k => W.STUMPS.find(s => s.g === i && s.k === k)));
    const route = order.split(' ').flatMap(key => ({ songs, bells: W.BELLS, memories: W.MEMORIES })[key]);
    for (const [j, q] of route.entries()) {
      step(q);
      const state = F.state();
      const stops = road((id, read) => read(id === 'forest' ? state : null));
      assert.equal(canEnter('lake', { stops }).allowed, F.done);
      assert.equal(F.full, j === route.length - 1);
      assert.equal(createForest(state).full, F.full);
      assert.equal(Mission.allFound(state, Mission.FOREST), F.full);
    }
  }
});

test('секунди на галявині належать лише її другові за всіх шести порядків', () => {
  for (const order of [[0,1,2], [0,2,1], [1,0,2], [1,2,0], [2,0,1], [2,1,0]]) {
    const F = createForest();
    const step = p => F.step({ ...p, grounded: true }, dt, W.STUMPS);
    for (const i of [...order, 3]) {
      const before = [...F.spent], g = W.GLADES[i];
      for (let t = 0; t < 120; t++) step(g);
      assert.equal(F.active, i);
      F.spent.forEach((seconds, j) => assert.ok(Math.abs(seconds - before[j] - (i === j ? 2 : 0)) < 1e-8));
      for (const k of g.song) step(W.STUMPS.find(s => s.g === i && s.k === k));
    }
    assert.ok(F.done);
    const end = [...F.spent];
    step(W.SPAWN);
    assert.deepEqual(F.spent, end);
    assert.deepEqual(createForest(F.state()).spent, end.map(Math.round));
  }
});
