// Усе, що росте чи стоїть, має землю під собою: ніщо не висить за краєм острова.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as V from '../web/js/world.js';
const inside = (W, o, pad) => { for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, x = o.x + Math.cos(a) * pad, z = o.z + Math.sin(a) * pad; if (Math.hypot(x, z) > W.edge(Math.atan2(z, x))) return false; } return true; };
test('долина: гриби, хатинки, каміння, кущі й дерева стоять на землі', () => {
  const onIslet = (o) => V.ISLETS.some((s) => Math.hypot(s.x - o.x, s.z - o.z) < s.r - 0.5);
  for (const [name, list, pad] of [['гриб', V.MUSHROOMS, 2.5], ['хатинка', V.HOUSES, 2.6], ['валун', V.ROCKS, 0.6], ['кущ', V.BUSHES, 0.6], ['папороть', V.FERNS, 0.3], ['дерево', V.TREES, 0.8], ['камінь-співун', V.STONES, 1]])
    list.forEach((o, i) => assert.ok(onIslet(o) || inside(V, o, pad), `${name} ${i} висить за краєм: ${o.x.toFixed(1)}, ${o.z.toFixed(1)}`));
  V.gatePosts(V.GATE).forEach((o) => assert.ok(inside(V, o, 0.7), 'стовп брами висить'));
});
for (const id of ['forest', 'lake', 'village', 'isles']) test(`${id}: під кожним предметом є земля`, async () => {
  const W = await import(`../web/js/${id}-world.js`);
  for (const [k, l] of Object.entries(W)) if (Array.isArray(l) && k !== 'RINGS') l.forEach((o, i) => { if (Number.isFinite(o?.x) && Number.isFinite(o?.z)) assert.ok(Number.isFinite(W.groundAt(o.x, o.z, 999).h), `${k} ${i} висить: ${o.x.toFixed(1)}, ${o.z.toFixed(1)}`); });
});
