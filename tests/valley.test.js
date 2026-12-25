// Географія живої долини: вода тече вниз, нові місця досяжні пішки, нагорода за крила лишається нагородою.
import test from 'node:test'; import assert from 'node:assert/strict';
import * as W from '../web/js/world.js'; import { createPlayer, stepPlayer } from '../web/js/player.js'; import { stepPlaces, REST } from '../web/js/places.js';
const dt = 1 / 60, D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** Іде за точками без польоту; якщо вперся — підстрибує й трохи обходить. */
function walk(points, { max = 60, r = 1.6 } = {}) {
  const p = createPlayer(), [s, ...to] = points; Object.assign(p, { x: s[0], z: s[1], y: W.groundAt(s[0], s[1]).h, vx: 0, vy: 0, vz: 0, grounded: true, maxBeats: 0 }); let falls = 0;
  for (const [x, z] of to) { let ok = false, still = 0, side = 0, ox = p.x, oz = p.z; for (let i = 0; i < max * 60 && !ok; i++) { ok = Math.hypot(x - p.x, z - p.z) < r; if (i % 30 === 29) { still = Math.hypot(p.x - ox, p.z - oz) < 0.6 ? still + 1 : 0; side = still ? (still % 2 ? 1 : -1) * 0.9 : side * 0.4; ox = p.x; oz = p.z; } const a = Math.atan2(x - p.x, z - p.z) + side; if (stepPlayer(p, { x: Math.sin(a), z: Math.cos(a), jump: still > 0 && i % 25 === 0, hold: false, sprint: false }, dt, 0).includes('caught')) falls++; } if (!ok) return { stuck: [x, z], at: [+p.x.toFixed(1), +p.y.toFixed(1), +p.z.toFixed(1)], falls }; }
  return { p, falls };
}
const line = (i) => W.PATHS[i].filter((_, k, l) => k % 4 === 0 || k === l.length - 1);
test('стежками можна пройти пішки до обох мисів, містка й джерела', () => {
  for (let i = 0; i < W.PATHS.length; i++) { const l = line(i), r = walk(l); assert.ok(!r.stuck, `стежка ${i}: ${JSON.stringify(r)}`); assert.equal(r.falls, 0, `стежка ${i}: падіння`); }
});
test('до забутого саду веде прохід крізь арку, без польоту', () => {
  const r = walk([[-30, 5], [-31.6, -1], [-32.6, -8], [-37, -13.5], [-42, -18.5]]); assert.ok(!r.stuck, JSON.stringify(r)); assert.ok(D(r.p, W.GARDEN) < W.GARDEN.r + 1);
  const back = walk([[-42, -18.5], [-37, -13.5], [-32.6, -8], [-31.6, -1], [-30, 5]]); assert.ok(!back.stuck, `назад: ${JSON.stringify(back)}`);
});
test('на плато пішки не вилізти з жодного боку', () => {
  for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283, x = W.PLATEAU.x + Math.cos(a) * 24, z = W.PLATEAU.z + Math.sin(a) * 24; if (!Number.isFinite(W.terrain(x, z))) continue; const r = walk([[x, z], [W.PLATEAU.x, W.PLATEAU.z]], { max: 14, r: 5 }); assert.ok(r.stuck && r.at[1] < 10, `з боку ${k}: ${JSON.stringify(r.stuck ? r : [r.p.x, r.p.y, r.p.z])}`); }
});
test('вода тече лише вниз і має русло', () => {
  for (const L of [W.BROOK, W.OUTLET]) for (let i = 1; i < L.length; i++) assert.ok(L[i][2] <= L[i - 1][2] + 0.02, `рівень зростає в точці ${i}`);
  for (const L of [W.BROOK, W.OUTLET]) for (const [x, z, y] of L.slice(1, -1)) if (Number.isFinite(W.terrain(x, z))) assert.ok(W.terrainRaw(x, z) < y, `вода над дном (${x.toFixed(1)}, ${z.toFixed(1)})`);
  assert.ok(W.BROOK.at(-1)[2] > W.POND.level + 5, 'струмок падає в озеро водоспадом');
});
test('берег не коло: відстань до краю помітно змінюється', () => { const e = Array.from({ length: 72 }, (_, i) => W.edge(i / 72 * 6.283)); assert.ok(Math.max(...e) - Math.min(...e) > 20); assert.ok(Math.abs(W.edge(0) - W.edge(6.283185307)) < 0.01, 'берег замкнений'); });
test('мис: сонце сідає, лише коли постояти, і повертається, щойно рушив', () => {
  const S = { still: 0, gold: 0, quiet: false }, P = { x: W.LOOKOUT.x, z: W.LOOKOUT.z, y: W.terrainRaw(W.LOOKOUT.x, W.LOOKOUT.z), vx: 0, vz: 0, grounded: true };
  for (let t = 0; t < REST.after - 0.5; t += dt) stepPlaces(S, P, dt, true); assert.equal(S.gold, 0); for (let t = 0; t < 20; t += dt) stepPlaces(S, P, dt, true); assert.ok(S.gold > 0.9 && S.quiet);
  P.vx = 3; for (let t = 0; t < 12; t += dt) stepPlaces(S, P, dt, true); assert.ok(S.gold < 0.02 && !S.quiet); P.vx = 0; for (let t = 0; t < 10; t += dt) stepPlaces(S, P, dt, false); assert.equal(S.quiet, false, 'уночі заходу немає');
});
test('співочі плити озиваються раз на дотик', () => { const S = { still: 0, gold: 0 }, c = W.CHIMES[2], P = { x: c.x, z: c.z, y: c.y, vx: 0, vz: 0, grounded: true }; assert.deepEqual(stepPlaces(S, P, dt, true), [c]); assert.equal(stepPlaces(S, P, dt, true).length, 0); P.x += 5; stepPlaces(S, P, dt, true); P.x -= 5; assert.equal(stepPlaces(S, P, dt, true).length, 1); });
test('дерева островів на обрії стоять на землі, а стовбур не пропускає', () => {
  assert.ok(W.FAR_TREES.length > 45); for (const t of W.FAR_TREES) {
    assert.ok(Math.abs(W.groundAt(t.x, t.z).h - t.y) < 0.06, `дерево висить: ${JSON.stringify(t)}`); assert.ok(W.SOLIDS.some((s) => s.x === t.x && s.z === t.z && s.y0 < t.y && s.top > t.y + 1), 'стовбур без перешкоди');
  }
});
