import { VILLAGE, allFound, storyDone } from '../web/js/mission.js';
import { after, road } from '../web/js/road.js';

import test from 'node:test';
import assert from 'node:assert/strict';
import * as W from '../web/js/village-world.js';
import { FIX, FLAME, FLOWERS, createVillage, villageState, homesLit, lanternLit } from '../web/js/village.js';
import { createPlayer, stepPlayer } from '../web/js/player.js';
const dt = 1 / 60, D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), json = (v) => JSON.parse(JSON.stringify(v));
const put = (p, x, z) => { const h = W.groundAt(x, z).h; return Object.assign(p, { x, z, y: h, vx: 0, vz: 0, vy: 0, grounded: true, safe: { x, y: h, z } }); };
/** Простий бот: іде до цілі, а коли впирається, трохи обходить — як дитина. */
const bot = (p, G = null) => (x, z, r, max = 30, fly = false) => { let stuck = 0, side = 1, away = 0, last = { x: p.x, z: p.z }; for (let i = 0; i < max * 60; i++) { if (Math.hypot(p.x - x, p.z - z) < r) return true; if (i % 30 === 29) { if (D(p, last) < 0.8) { away = 50; if (++stuck % 2 === 0) side = -side; } last = { x: p.x, z: p.z }; } const a = Math.atan2(x - p.x, z - p.z) + (away-- > 0 ? side * 1.4 : 0); stepPlayer(p, { x: Math.sin(a), z: Math.cos(a), jump: fly && i % 40 === 0, hold: fly, sprint: false }, dt, 0, W); G?.step(p, dt); } return false; };
/** Нести річ i на місце slot; via — проміжні точки. */
const done = (G, order = [0, 1, 2]) => { for (const i of order) { const p = put(createPlayer(W), W.PARTS[i].x, W.PARTS[i].z); G.busy = 0; G.act(p); if (i === FLOWERS) { put(p, W.WELL.x, W.WELL.z + 2.4); G.act(p); G.busy = 0; } put(p, W.SLOTS[i].x, W.SLOTS[i].z); assert.equal(G.act(p).kind, 'lit'); } return G; };

test('селище: усе стоїть на землі, проходи широкі, старт і брама вільні', () => {
  for (const o of [...W.TREES, ...W.LAMPS, ...W.PARTS, ...W.SLOTS, ...W.HOUSES, W.WELL, W.MILL, W.SPAWN, W.GATE, W.GATE.front]) assert.ok(Number.isFinite(W.terrain(o.x, o.z))); assert.ok(W.TREES.length > 45 && W.LAMPS.length > 12);
  for (const p of W.PARTS) assert.ok(W.lies(p.x, p.z), p.name); for (const s of W.SLOTS.slice(0, 3)) for (const o of W.SOLIDS) assert.ok(D(s, o) > o.r + 0.42 + 0.5, 'перед обрисом можна стати');
  for (const p of [W.SPAWN, W.GATE.front]) { assert.ok(!W.inGate(W.GATE, { ...p, y: W.GATE.y })); for (const s of W.SOLIDS) assert.ok(D(p, s) > s.r + 1.2); }
  // між будь-якими двома перешкодами зайчик (0,84 м) проходить із запасом
  const S = W.SOLIDS; S.forEach((a, i) => { for (const b of S.slice(i + 1)) { const gap = D(a, b) - a.r - b.r; assert.ok(gap > 1.3, `вузько: ${gap.toFixed(2)} біля ${a.x.toFixed(1)}, ${a.z.toFixed(1)}`); } });
  for (const p of W.PARTS) for (const s of W.SLOTS) assert.ok(D(p, s) > s.reach + FIX.take || p.i === FLAME, 'річ лежить не під самим обрисом'); assert.ok(D(W.PARTS[0], W.SLOTS[0]) < D(W.PARTS[1], W.SLOTS[1]), 'перша річ найближче');
});
test('уся історія проходиться пішки від старту до брами, у будь-якому порядку', () => {
  for (const order of [[0, 1, 2], [2, 1, 0], [1, 2, 0]]) {
    const p = createPlayer(W), G = createVillage(), go = bot(p, G), act = (kind) => { assert.equal(G.can(p)?.kind, kind, `${kind} біля ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`); const e = G.act(p); for (let i = 0; i < 100; i++) { stepPlayer(p, { x: 0, z: 0 }, dt, 0, W); G.step(p, dt); } return e; };
    for (const i of order) { assert.ok(go(W.PARTS[i].x, W.PARTS[i].z, 1.5), W.PARTS[i].name); act('take'); if (i === FLOWERS) { assert.ok(go(W.WELL.x, W.WELL.z, 2.9), 'криниця'); act('fill'); } assert.ok(go(W.SLOTS[i].x, W.SLOTS[i].z, 1), W.HOUSES[i].name); assert.equal(act('put').kind, 'lit'); }
    assert.equal(G.next, FLAME); assert.ok(go(W.PARTS[FLAME].x, W.PARTS[FLAME].z, 1.5), 'вогник'); act('take'); assert.ok(go(0, 0, 2.6), 'ліхтар'); assert.equal(act('put').kind, 'lit'); assert.ok(G.done); assert.equal(G.next, -1); assert.equal(G.goal, null); assert.equal(G.can(p), null); assert.deepEqual(G.report().slice(0, 4).map((r) => r[2]), [0, 0, 0, 0]);
    assert.ok(go(W.MILL.x, W.MILL.z, 3.4), 'на пагорб до млина'); assert.ok(go(0, 12, 2), 'назад'); assert.ok(go(W.GATE.front.x, W.GATE.front.z, 1)); let home = false; for (let i = 0; i < 900 && !home; i++) { const d = D(p, W.GATE) || 1; stepPlayer(p, { x: (W.GATE.x - p.x) / d, z: (W.GATE.z - p.z) / d }, dt, 0, W); home = W.inGate(W.GATE, p); } assert.ok(home, 'брама');
  }
});
test('не туди — жарт, а не втрата; сухі квіти просять води', () => {
  const G = createVillage(), p = createPlayer(W); put(p, W.PARTS[1].x, W.PARTS[1].z); G.act(p); put(p, W.SLOTS[0].x, W.SLOTS[0].z); let e = G.act(p); assert.deepEqual([e.kind, e.slot, G.carry, G.lit[0], G.wrong[1]], ['wrong', 0, 1, false, 1]); assert.equal(G.can(p), null, 'поки хатинка сміється, кнопки немає'); for (let i = 0; i < 100; i++) G.step(p, dt); assert.equal(G.can(p).kind, 'put');
  put(p, W.PARTS[FLOWERS].x, W.PARTS[FLOWERS].z); assert.equal(G.can(p).kind, 'swap'); G.act(p); assert.equal(G.carry, FLOWERS); assert.ok(D(G.parts[1], W.PARTS[FLOWERS]) < 0.01, 'зірка лежить там, де були квіти');
  put(p, W.SLOTS[2].x, W.SLOTS[2].z); e = G.act(p); assert.equal(e.kind, 'dry'); assert.equal(G.wrong[FLOWERS], 0, 'сухі квіти — не помилка'); assert.equal(G.goal.kind, 'well'); G.busy = 0; put(p, W.WELL.x, W.WELL.z + 2.4); assert.equal(G.act(p).kind, 'fill'); assert.equal(G.goal.kind, 'slot'); G.busy = 0; put(p, W.SLOTS[2].x, W.SLOTS[2].z); assert.equal(G.act(p).kind, 'lit');
  put(p, W.PARTS[FLAME].x, W.PARTS[FLAME].z); G.busy = 0; assert.equal(G.can(p), null, 'вогник спить, доки не світяться всі три хатинки');
});
test('покласти можна будь-де, і річ завжди лишається досяжною', () => {
  const r = W.rng(5), go = (n) => (r() - 0.5) * n; let n = 0; for (let k = 0; k < 4000; k++) { const x = go(104), z = go(104); if (!Number.isFinite(W.terrain(x, z)) || W.SOLIDS.some((s) => D(s, { x, z }) < s.r + 0.42)) continue; const G = createVillage(), p = createPlayer(W); put(p, W.PARTS[0].x, W.PARTS[0].z); G.act(p); put(p, x, z); p.yaw = r() * 6.28; const a = G.can(p); if (a?.kind !== 'drop') continue; G.act(p); n++; const q = G.parts[0]; assert.ok(W.lies(q.x, q.z), `${x}, ${z}`); assert.ok(D(q, p) < 5.3); assert.equal(G.carry, -1); }
  assert.ok(n > 2000); const G = createVillage(), p = createPlayer(W); put(p, W.PARTS[0].x, W.PARTS[0].z); G.act(p); Object.assign(p, { grounded: false, y: 9 }); assert.equal(G.can(p), null, 'у польоті не кидаємо');
  // з даху річ з'їжджає на землю
  const h = W.HOUSES[1]; Object.assign(p, { x: h.x, z: h.z, y: W.roofAt(h, 0), grounded: true }); assert.equal(G.act(p).kind, 'drop'); assert.ok(W.lies(G.parts[0].x, G.parts[0].z));
});
test('зайчик не застрягає: довкола кожної споруди, за нею й на дахах', () => {
  for (const o of [...W.HOUSES, W.LANTERN, W.WELL, W.MILL]) for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283, R = 6.2, p = createPlayer(W); put(p, o.x + Math.sin(a) * R, o.z + Math.cos(a) * R); assert.ok(bot(p)(o.x - Math.sin(a) * R, o.z - Math.cos(a) * R, 1.2, 14), `повз ${o.x}, ${o.z}, напрям ${k}`); assert.ok(bot(p)(0, 12, 1.5, 25), 'назад на вулицю'); }
  for (const h of W.HOUSES) for (const top of [0, 1.5, 3.2]) { const p = createPlayer(W); Object.assign(p, { x: h.x + top, z: h.z, y: h.y + 9, grounded: false }); for (let i = 0; i < 180; i++) stepPlayer(p, { x: 0, z: 0 }, dt, 0, W); assert.ok(p.grounded && p.y > h.y + 3, 'на даху можна стояти'); assert.ok(bot(p)(h.door.x, h.door.z, 1, 12), 'і зійти до дверей'); for (let i = 0; i < 90; i++) stepPlayer(p, { x: Math.sin(h.yaw), z: Math.cos(h.yaw) }, dt, 0, W); assert.ok(p.grounded && p.y < h.y + 1.5); }
  // безладна біганина зі стрибками: гравець завжди має куди йти
  const r = W.rng(99), p = createPlayer(W); for (let leg = 0; leg < 90; leg++) { const a = r() * 6.283, d = r() * 40, x = Math.sin(a) * d, z = Math.cos(a) * d, from = { x: p.x, z: p.z }; if (W.SOLIDS.some((s) => D(s, { x, z }) < s.r + 1.6)) continue; assert.ok(bot(p)(x, z, 1.4, 30, leg % 3 === 0), `від ${from.x.toFixed(1)}, ${from.z.toFixed(1)} до ${x.toFixed(1)}, ${z.toFixed(1)}`); }
});
test('перезавантаження з річчю в лапках: вона чекає поруч, стан цілий', () => {
  const G = createVillage(), p = createPlayer(W); put(p, W.PARTS[1].x, W.PARTS[1].z); G.act(p); put(p, -12, 5); const raw = json(G.state(p.safe)), B = createVillage(raw); assert.equal(B.carry, -1); assert.ok(D(B.parts[1], p) < 5.3 && W.lies(B.parts[1].x, B.parts[1].z)); assert.equal(B.takes[1], 1); assert.ok(B.begun); assert.deepEqual(json(B.state(p.safe)), raw);
  put(p, W.GATE.front.x, W.GATE.front.z); const C = createVillage(json(G.state(p.safe))); assert.ok(W.lies(C.parts[1].x, C.parts[1].z)); assert.ok(D(C.parts[1], W.GATE) > 3, 'не в брамі'); assert.deepEqual([createVillage(json(G.state())).parts[1].x], [W.PARTS[1].x]);
  const F = done(createVillage()); put(p, W.PARTS[FLAME].x, W.PARTS[FLAME].z); F.busy = 0; assert.equal(F.act(p).kind, 'take'); put(p, 4, 4); const H = createVillage(json(F.state(p.safe))); assert.equal(H.next, FLAME); assert.ok(D(H.parts[FLAME], p) < 5.3);
});
test('пошкоджене збереження безпечне', () => {
  for (const bad of [null, 5, 'x', [], { v: 2 }, { v: 1 }, { v: 1, lit: 'так', at: 7, wrong: null, pos: [1] }, { v: 1, lit: [1, 'true', {}, true], at: [[NaN, 1], [900, 0], [0, 0], [0, 48]], takes: [-5, 1e99, 'a', NaN], pos: ['a', 1], wet: 'ні' }]) { const S = villageState(bad); assert.equal(homesLit(S), 0); assert.ok(!lanternLit(S), 'ліхтар чекає на хатинки'); assert.deepEqual(S.at, [null, null, null, null]); assert.equal(S.pos, null); assert.ok(S.takes.every((v) => Number.isInteger(v) && v >= 0)); assert.equal(S.wet, false); const G = createVillage(bad); assert.equal(G.next, 0); G.step(createPlayer(W), dt); }
  const S = villageState({ v: 1, lit: [true, true, true, true], at: [[3, 20], null, null, null] }); assert.ok(lanternLit(S) && S.wet); assert.equal(S.at[0], null); assert.ok(createVillage(S).done);
});
test('хто заблукав, бачить промінь; поруч із метою він не потрібен', () => {
  const G = createVillage(), p = createPlayer(W); put(p, -30, -20); for (let i = 0; i < 31 * 60; i++) G.step(p, dt); assert.ok(G.lost > FIX.hint); put(p, W.PARTS[0].x + 2, W.PARTS[0].z); G.step(p, dt); assert.equal(G.lost, 0);
});

test('селище: старе збереження відкриває острови без жодної знахідки', () => {
  const old = { v: 1, lit: Array(4).fill(true), visits: 2, wrong: [1], pos: [3, 5] };
  const s = villageState(old);
  assert.equal(s.wrong[0], 1);
  assert.deepEqual(s.pos, old.pos);
  assert.equal(after(road((id, read) => read(id === 'village' ? old : null)), 'village').id, 'isles');
  assert.equal(s.full, false);
  assert.deepEqual(createVillage(s).report().slice(4).map(r => r[0]), ['Вогники 0 / 20', 'Спогади 0 / 3']);
  for (const bad of ['111', { 0: 1 }, true, null, [true, '1', -1, 2, {}, []]]) {
    const broken = villageState({ ...old, full: true, lights: bad, memories: bad });
    assert.ok(!broken.full && !broken.lights.some(Boolean) && !broken.memories.some(Boolean));
  }
});

test('селище: вогник, спогад чи великий ліхтар завершують пошук рівно раз', () => {
  for (const last of ['lights', 'memories', 'lantern']) {
    const raw = { v: 1, lit: [true, true, true, last !== 'lantern'], lights: Array(21).fill(1), memories: Array(4).fill(1), full: true };
    if (last !== 'lantern') raw[last][0] = 0;
    const g = createVillage(raw);
    assert.equal(g.full, false);
    assert.equal(storyDone(g, VILLAGE), last !== 'lantern');
    assert.equal(allFound(g, VILLAGE), false);
    let event;
    if (last === 'lantern') {
      g.act(W.PARTS[3]);
      event = g.act({ x: 0, z: 3, grounded: true });
    } else {
      const q = (last === 'lights' ? W.LIGHTS : W.MEMORIES)[0];
      assert.deepEqual(g.step({ ...q, y: q.y + 6 }, dt), []);
      [event] = g.step(q, dt);
      assert.deepEqual(g.step(q, dt), []);
    }
    assert.equal(event.complete, true);
    assert.ok(g.full && allFound(g, VILLAGE));
    const restored = createVillage(json(g.state()));
    assert.ok(restored.full);
    assert.deepEqual(restored.report().slice(4).map(r => r[0]), ['Вогники 20 / 20', 'Спогади 3 / 3', 'Усе знайдено']);
    for (const q of [...W.LIGHTS, ...W.MEMORIES]) assert.deepEqual(restored.step(q, dt), []);
  }
});

test('селище: усі знахідки на землі, не заважають нести річ і не запалюють ліхтар', () => {
  const g = createVillage();
  g.act(W.PARTS[0]);
  for (const q of [...W.LIGHTS, ...W.MEMORIES]) {
    assert.ok(W.lies(q.x, q.z));
    assert.equal(g.step(q, dt).length, 1);
    assert.equal(g.carry, 0);
  }
  assert.ok(!g.done && !g.full && g.begun);
  assert.equal(createVillage(g.state()).lights.filter(Boolean).length, 20);
});
