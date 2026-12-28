import test from 'node:test';
import assert from 'node:assert/strict';
import * as W from '../web/js/isles-world.js';
import { createIsles, islesState, hopeful, WIND } from '../web/js/isles.js';
import { createPlayer, stepPlayer } from '../web/js/player.js';
const dt = 1 / 60, D = W.D, WINGS = 3, still = { x: 0, z: 0, jump: false, hold: false, dive: false };
const all = { v: 1, mills: [true, true, true] };
function born(saved, o) { const G = createIsles(saved), p = createPlayer(W); p.maxBeats = p.beats = WINGS; if (o) { const y = W.groundAt(o.x, o.z).h; Object.assign(p, { x: o.x, y, z: o.z, safe: { x: o.x, y, z: o.z } }); } return { G, p }; }
/** Бот іде лише за підказками G.guide. err — на скільки радіан промахується, wob — хитає, late — вагається з помахом, slow — пізно розкриває крила, nodive — не пікірує. */
function play({ G, p }, { err = 0, late = 0, wob = 0, slow = 0, nodive = false, max = 420, seed = 1, to = null, until = () => G.ended } = {}) {
  const r = W.rng(seed), log = []; let air = 0, wait = 0, e = err;
  for (let i = 0; i < max * 60; i++) {
    const t = i / 60, g = to ?? G.guide(p) ?? { ...W.HOME, kind: 'glide' }; if (i % 120 === 0) e = err * (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.5); const d = D(p.x, p.z, g), a = Math.atan2(g.x - p.x, g.z - p.z) + (d > 12 ? e + Math.sin(t * 2) * wob : 0); air = p.grounded ? 0 : air + dt; wait -= dt;
    const m = g.kind === 'draft' && d < 1.2 ? (d < 0.5 ? 0 : 0.4) : 1, brink = !Number.isFinite(W.groundAt(p.x + Math.sin(a) * 2.5, p.z + Math.cos(a) * 2.5, p.y + 1).h); let jump = p.grounded && (brink || (g.kind === 'draft' && d < 3)) && i % 20 === 0;
    if (!p.grounded && p.vy < -1 && !p.inDraft && p.beats && wait <= 0 && g.y > p.y - d / 6 && g.kind !== 'dive') { jump = true; wait = 0.5 + late; }
    const hold = p.grounded ? g.kind === 'draft' && d < 4 : air > slow; stepPlayer(p, { x: Math.sin(a) * m, z: Math.cos(a) * m, jump, hold, dive: !nodive && g.kind === 'dive' && p.y > 16 }, dt, 0, W).forEach((k) => { if (k === 'caught') log.push({ kind: 'void' }); });
    log.push(...G.step(p, dt).map((k) => ({ ...k, t }))); if (until(p)) return { t, log };
  }
  return { t: null, log };
}
test('острови: усе стоїть на землі, острови не накривають один одного, злітні смуги вільні', () => {
  W.ISLES.forEach((o, i) => { for (const q of W.ISLES.slice(i + 1)) assert.ok(D(o.x, o.z, q) > (o.r + q.r) * 1.1 + 5, `${o.id} ${q.id}`); }); createIsles();
  for (const o of [W.SPAWN, W.GATE, ...W.MILLS, ...W.TREES, ...W.UPDRAFTS]) assert.ok(Number.isFinite(W.groundAt(o.x, o.z).h)); assert.ok(W.TREES.length > 12);
  for (const s of W.SOLIDS) if (!s.taper) for (const o of [W.SPAWN, W.GATE.front, ...W.UPDRAFTS]) assert.ok(D(s.x, s.z, o) > s.r + 0.9, 'місце вільне');
  for (const m of W.MILLS) for (const u of W.UPDRAFTS) assert.ok(D(m.x, m.z, u) > u.r + 6.5, 'крила вітряка не зачіпають потік');
  assert.ok(!W.inGate(W.GATE, { ...W.SPAWN, y: W.GATE.y }) && !W.inGate(W.GATE, { ...W.GATE.front, y: W.GATE.y }));
});
test('уся історія за підказками: ідеально, криво, пізно, без піке', () => {
  const kinds = [{}, { err: 0.1 }, { err: 0.2, late: 0.5 }, { slow: 0.6, late: 1 }, { wob: 0.4 }, { nodive: true }]; for (let s = 0; s < 24; s++) kinds.push({ err: 0.06 + (s % 4) * 0.08, slow: (s % 3) * 0.3, late: (s % 5) * 0.35, wob: (s % 2) * 0.2, nodive: s % 6 === 5, seed: s + 2 });
  for (const k of kinds) { const q = born(), r = play(q, k), n = (x) => r.log.filter((e) => e.kind === x), id = JSON.stringify(k); assert.ok(r.t !== null, id + ' не дійшов'); assert.deepEqual(n('wake').map((e) => e.k), [0, 1, 2]); assert.equal(n('arch').filter((e) => e.fresh).length, 1); assert.equal(n('void').length, 0, 'хмарка завжди раніше за прірву'); assert.equal(q.G.next, -1); assert.ok(r.t < (k.nodive ? 200 : 150), `${id} ${r.t}`); }
});
test('після фіналу й до нього можна повернутися крізь браму з кожного острова', () => {
  for (const saved of [{ v: 1, mills: [true, false, false] }, { v: 1, mills: [true, true, false] }, all, { ...all, arch: true }]) for (const o of W.ISLES) {
    if (o === W.HOME || (o === W.TOP && !saved.mills[2])) continue; const u = W.UPDRAFTS.find((q) => q.isle === o), q = born(saved, { x: o.x, z: o.z + (o === W.TOP ? 6 : 0) }); q.G.sync();
    if (o !== W.TOP && u.after === 0) { assert.ok(play(q, { to: { x: u.x, y: u.y0 + 6, z: u.z, kind: 'draft' }, max: 40, until: (p) => p.inDraft && p.y > u.top - 4 }).t !== null, 'потік ' + o.id); } else if (o !== W.TOP) { assert.ok(o === W.I2 || o === W.I3); play(q, { to: { x: W.U3.x, y: 10, z: W.U3.z, kind: 'draft' }, max: 60, until: (p) => p.inDraft && p.y > W.U3.top - 4 }); }
    // з найдальших островів летимо через сусідній
    const via = o === W.I2 || o === W.I3 || o === W.STEP; if (via) { const next = o === W.I2 ? W.U1 : W.U2; if (next.after === 0 && !W.OPEN.all) { assert.ok(play(q, { to: { x: next.x, y: next.y0 + 6, z: next.z, kind: 'draft' }, max: 90, until: (p) => p.inDraft && D(p.x, p.z, next) < next.r && p.y > next.top - 4 }).t !== null, `${o.id} → ${next.id}`); if (next === W.U2) assert.ok(play(q, { to: { x: W.U1.x, y: 10, z: W.U1.z, kind: 'draft' }, max: 90, until: (p) => p.inDraft && D(p.x, p.z, W.U1) < W.U1.r && p.y > W.U1.top - 4 }).t !== null, `${o.id} → m1`); } }
    const f = W.GATE.front; assert.ok(play(q, { to: { x: f.x, y: 7, z: f.z, kind: 'walk' }, max: 90, until: (p) => p.grounded && D(p.x, p.z, f) < 2 }).t !== null, `${o.id} → дім ${JSON.stringify(saved.mills)}`);
    assert.ok(play(q, { to: { ...W.GATE, kind: 'walk' }, max: 10, until: (p) => W.inGate(W.GATE, p) }).t !== null, 'брама');
  }
});
/** Від кроку в порожнечу до безпечної землі; повертає секунди від моменту, коли острів лишився вище. */
function fall(q, f, max = 60) { let low = null; for (let i = 0; i < max * 60; i++) { stepPlayer(q.p, { ...still, ...f(q.p, i) }, dt, 0, W); const e = q.G.step(q.p, dt); if (low === null && q.p.y < q.p.safe.y - 0.5) low = i; if (e.some((k) => k.kind === 'caught')) q.hit = i; if (q.p.grounded && (q.hit || i > 150)) return { sec: low === null ? 0 : (i - low) / 60, at: (i - (q.hit ?? i)) / 60, caught: !!q.hit }; } return null; }
test('падіння з краю без крил: за мить знову на острові', () => {
  let worst = 0, n = 0; for (const o of W.ISLES) for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283, q = born(null, { x: o.x + Math.cos(a) * o.r * 0.8, z: o.z + Math.sin(a) * o.r * 0.8 }), r = fall(q, () => ({ x: Math.cos(a) * (q.hit ? 0 : 1), z: Math.sin(a) * (q.hit ? 0 : 1) }), 20); assert.ok(r, `${o.id} ${k}`); assert.ok(Number.isFinite(W.groundAt(q.p.x, q.p.z).h)); if (r.caught) { n++;  worst = Math.max(worst, r.sec); assert.ok(r.at < 0.7, 'повернення миттєве'); assert.equal(W.isleAt(q.p.x, q.p.z), o); } }
  assert.ok(n > 100, `упіймано ${n}`); assert.ok(worst < 2, `найдовше ${worst.toFixed(2)} с`);
});
test('з будь-якого місця неба, ширяючи чи падаючи, гравець опиняється на острові', () => {
  const r = W.rng(9); for (let k = 0; k < 400; k++) { const o = W.ISLES[k % 6], q = born([null, all, { ...all, arch: true }][k % 3], o), a = r() * 6.283, d = r() * 230, b = r() * 6.283, hold = k % 4 !== 0, dive = k % 8 === 1; Object.assign(q.p, { x: Math.cos(a) * d, z: Math.sin(a) * d, y: -18 + r() * 85, vx: Math.sin(b) * 10, vz: Math.cos(b) * 10, vy: -r() * 20, yaw: b, air: 10, gliding: hold, grounded: false, airT: 1, beats: k % 4 });
    if (W.isleAt(q.p.x, q.p.z) && q.p.y < W.isleAt(q.p.x, q.p.z).y) q.p.y += 70; let ok = null; for (let i = 0; i < 90 * 60 && ok === null; i++) { const inp = q.hit ? still : { x: Math.sin(b), z: Math.cos(b), hold, dive, jump: false }; stepPlayer(q.p, inp, dt, 0, W).forEach((e) => assert.notEqual(e, 'caught')); if (q.G.step(q.p, dt).some((e) => e.kind === 'caught')) q.hit = true; if (q.p.grounded) ok = i / 60; } assert.ok(ok !== null, `${k}: ${q.p.x} ${q.p.y} ${q.p.z}`); assert.ok(W.isleAt(q.p.x, q.p.z)); }
});
test('утримувати «вперед» і крила досить, щоб стрічка донесла до першого острова', () => {
  for (const off of [-0.14, -0.07, 0, 0.07, 0.14]) { const q = born(), { p, G } = q; let cam = Math.atan2(W.I1.x - W.HOME.x, W.I1.z - W.HOME.z) + off, ok = false; p.yaw = cam; for (let i = 0; i < 40 * 60 && !ok; i++) { const far = D(p.x, p.z, W.HOME) > 14; stepPlayer(p, { ...still, x: Math.sin(cam), z: Math.cos(cam), jump: far && p.grounded && i % 20 === 0, hold: far }, dt, 0, W); G.step(p, dt); cam += Math.atan2(Math.sin(p.yaw - cam), Math.cos(p.yaw - cam)) * (1 - Math.exp(-dt * (p.gliding ? 1.6 : 0.85))); ok = G.S.mills[0]; } assert.ok(ok, `камера ${off}: ${p.x.toFixed(0)} ${p.y.toFixed(0)} ${p.z.toFixed(0)}`); assert.deepEqual(G.S.falls, [0, 0, 0, 0]); }
});
test('у потоці досить лише тримати крила: підніме, поверне до цілі й понесе до неї', () => {
  for (const [k, mills] of [[1, [true, false, false]], [2, [true, true, false]], [4, [true, true, true]]]) { const u = W.UPDRAFTS[k]; for (let a = 0; a < 6.2; a += 0.7) { const { p, G } = born({ v: 1, mills }, { x: u.x + Math.cos(a) * u.r * 0.7, z: u.z + Math.sin(a) * u.r * 0.7 }), T = k === 4 ? W.ARCH : W.MILLS[k]; p.yaw = a * 2; let high = null; for (let i = 0; i < 20 * 60 && high === null; i++) { stepPlayer(p, { ...still, hold: true }, dt, 0, W); G.step(p, dt); if (!p.inDraft && p.y > u.top - 5) high = i / 60; } assert.ok(high !== null, `${u.id} ${a}`); const off = Math.atan2(T.x - p.x, T.z - p.z) - p.yaw; assert.ok(Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < 0.25, `${u.id} ${a}: ${off}`); } }
});
test('третій вітряк: розгін будить, повільний проліт рахується як спроба й полегшує наступний', () => {
  const at = (G, y, more) => { const p = { x: W.MILLS[2].x - 8, z: W.MILLS[2].z, y, vx: 0, vz: 0, vy: 0, yaw: 0, air: 12, gliding: true, diving: false, grounded: false, inDraft: false, beats: 1, maxBeats: 1, safe: W.SPAWN, ...more }; return G.step(p, dt).map((e) => e.kind); };
  const F = () => createIsles({ v: 1, mills: [true, true, false] }), G = F(); assert.ok(at(G, 16).includes('slow')); assert.equal(G.S.tries, 1); assert.ok(!at(G, 16).includes('slow'), 'один проліт — одна спроба'); assert.equal(G.need, WIND.rush[1]); assert.ok(at(F(), 16, { diving: true, air: 18 }).includes('wake')); const H = F(); H.S.tries = 3; assert.ok(at(H, 16).includes('wake'));
});
test('збереження: стан повертається, пошкоджене безпечне, арка чекає на три вітряки', () => {
  const { G, p } = born({ v: 1, mills: [true, true, false], rings: [true, false, true], tries: 2, spent: [5, 6, 7, 0], falls: [1, 0, 2, 0], rides: [0, 1, 2, 0], visits: 3 }), raw = JSON.parse(JSON.stringify(G.state({ x: 1.234, z: 80 }))); assert.deepEqual(raw.pos, [1.23, 80]); assert.deepEqual(createIsles(raw).state({ x: 1.234, z: 80 }), raw); assert.equal(G.next, 2); assert.ok(p);
  for (const bad of [null, 5, 'x', [], { v: 2, mills: [true, true, true] }, { v: 1 }, { v: 1, mills: 'abc', rings: 3, spent: null, pos: [1] }, { v: 1, mills: [1, 'a', {}], arch: true, tries: -5, spent: [NaN, -4, 1e12], falls: ['a'], pos: ['a', 1] }]) { const S = islesState(bad), q = createIsles(bad); assert.equal(S.pos, null); assert.equal(S.arch, false); assert.deepEqual(S.mills, [false, false, false]); assert.ok([...S.spent, ...S.falls, S.tries].every((v) => Number.isInteger(v) && v >= 0)); assert.equal(q.next, 0); assert.equal(q.report().length, 6); }
  assert.equal(islesState({ v: 1, mills: [true, true, false], arch: true }).arch, false); assert.equal(createIsles({ ...all, arch: true }).next, -1); assert.ok(hopeful({ x: W.HOME.x, z: W.HOME.z, y: 9, beats: 0, gliding: true, vy: 0 }));
});

test('знахідки на землі, поза перешкодами, потоками та брамою', () => {
  assert.equal(W.FEATHERS.length, 24);
  assert.equal(W.MEMORIES.length, 3);
  const points = [...W.FEATHERS, ...W.MEMORIES];
  for (const q of points) {
    assert.ok(Number.isFinite(q.y));
    assert.equal(q.y, W.groundAt(q.x, q.z).h);
    assert.ok(!W.inGate(W.GATE, q));
    for (const s of [...W.SOLIDS.filter((s) => !s.taper), ...W.UPDRAFTS]) assert.ok(D(q.x, q.z, s) > s.r + 0.9);
    for (const o of points) if (o !== q) assert.ok(D(q.x, q.z, o) > 3.4);
  }
});
const collection = { ...all, arch: true, feathers: Array(24).fill(1), memories: [1, 1, 1] };
test('кожна знахідка може стати останньою, повтор і відновлення не дають другої нагороди', () => {
  for (const [key, list, kind] of [['feathers', W.FEATHERS, 'feather'], ['memories', W.MEMORIES, 'memory']]) {
    list.forEach((q, k) => {
      const raw = structuredClone(collection);
      raw[key][k] = 0;
      const { G, p } = born({ ...raw, full: true }, q);
      assert.ok(G.done && !G.S.full);
      const before = G.state(p);
      const events = G.step(p, dt);
      assert.equal(before[key][k], 0);
      assert.equal(events.filter((e) => e.kind === kind && e.k === k).length, 1);
      assert.equal(events.filter((e) => e.kind === 'full').length, 1);
      for (const g of [G, createIsles(G.state(p))]) {
        assert.ok(g.S.full);
        assert.ok(!g.step(p, dt).some((e) => [kind, 'full'].includes(e.kind)));
      }
    });
  }
});
test('арка остання, а самі знахідки ще не фінал', () => {
  const q = born({ ...collection, arch: false });
  assert.ok(!q.G.done && !q.G.S.full);
  const { log } = play(q);
  assert.ok(q.G.ended && q.G.S.full);
  assert.equal(log.filter((e) => e.kind === 'full').length, 1);
  const plain = born();
  play(plain);
  assert.ok(plain.G.ended && plain.G.done && !plain.G.S.full);
});
test('старі й пошкоджені профілі не отримують зайвих знахідок', () => {
  const S = islesState({ ...all, arch: true, full: true, memories: '111', feathers: [true, 1, '1', -1, null, {}, ...Array(25).fill(2), 1] });
  assert.ok(S.arch && !S.full);
  assert.deepEqual(S.memories, [0, 0, 0]);
  assert.equal(S.feathers.length, 24);
  assert.equal(S.feathers.filter(Boolean).length, 1);
  assert.equal(S.feathers[1], 1);
  assert.deepEqual(islesState(all).feathers, Array(24).fill(0));
});
test('відмова запису не змінює старого слота, повтор зберігає знахідку', async (t) => {
  const Save = await import('../web/js/save.js');
  const data = new Map();
  let deny = false;
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => { if (old) Object.defineProperty(globalThis, 'localStorage', old); else delete globalThis.localStorage; });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (k) => data.get(k) ?? null, removeItem: k => data.delete(k), setItem(k, v) { if (deny) throw new Error('quota'); data.set(k, v); },
  } });
  assert.ok(await Save.storeLakeNest([30, 30]));
  assert.ok(await Save.storeMap('isles', all));
  const saved = Save.loadMap('isles', islesState);
  const { G, p } = born(all, W.FEATHERS[0]);
  G.step(p, dt);
  deny = true;
  assert.equal(await Save.storeMap('isles', G.state(p), saved), false);
  assert.equal(Save.loadMap('isles', islesState).feathers[0], 0);
  deny = false;
  assert.ok(await Save.storeMap('isles', G.state(p), saved));
  assert.equal(Save.loadMap('isles', islesState).feathers[0], 1);
  assert.deepEqual(Save.loadLakeNest(), [30, 30]);
});

test('до кожної знахідки можна дійти звичайним кроком із середини острова', () => {
  for (const q of [...W.FEATHERS, ...W.MEMORIES]) {
    const { G, p } = born(null, W.isleAt(q.x, q.z));
    const { t } = play({ G, p }, { to: { ...q, kind: 'walk' }, max: 8, until: () => D(p.x, p.z, q) < 1.5 });
    assert.notEqual(t, null, JSON.stringify(q));
    assert.ok(p.grounded);
    assert.equal(W.FEATHERS.includes(q) ? G.S.feathers[W.FEATHERS.indexOf(q)] : G.S.memories[W.MEMORIES.indexOf(q)], 1);
  }
});

test('прохання належать конкретним вітрякам за будь-якого порядку, повтор не дає другої відповіді', () => {
  const names = ['Дракончик', 'Зграя', 'Сплюша'];
  for (const order of [[0,1,2], [0,2,1], [1,0,2], [1,2,0], [2,0,1], [2,1,0]]) {
    let G = createIsles({ v: 1, rings: W.RINGS.map(() => true) });
    for (const k of order) {
      const m = W.MILLS[k], { p } = born(null, m);
      const wake = () => G.step(p, dt).filter(e => e.kind === 'wake').map(e => e.friend.name);
      assert.deepEqual(wake(), [names[k]]);
      G = createIsles(G.state());
      assert.deepEqual(wake(), []);
      assert.equal(G.request?.name, names[G.S.mills.indexOf(false)]);
      assert.equal(G.done, false);
    }
    assert.equal(G.next, 3);
    assert.equal(G.request, null);
  }
});
test('межа прольоту й старі профілі не створюють зайвих друзів', () => {
  const m = W.MILLS[0], { G, p } = born(null, m);
  p.y = m.isle.y + W.MILL.tall + 0.01;
  G.step(p, dt);
  assert.equal(G.mills, 0);
  p.y = m.isle.y + W.MILL.tall;
  G.step(p, dt);
  assert.equal(G.mills, 1);
  const old = createIsles({ ...all, arch: true });
  assert.equal(old.request, null);
  assert.equal(old.done, true);
  assert.equal(old.S.full, false);
  const partial = createIsles({ v: 1, mills: [1,true,true,true], friends: [true,true,true], arch: true });
  assert.equal(partial.request.name, 'Дракончик');
  assert.equal(partial.done, false);
});
