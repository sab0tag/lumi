// Хатинки, вітряки, звірята й край річки: моделі на місці, а логіка мап і вигляд не розходяться.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as V from '../web/js/world.js';
import { BEASTS, wingAt } from '../web/js/beast-shapes.js';
const rim = (x, z) => V.edge(Math.atan2(z, x)) - Math.hypot(x, z);
const names = (f) => { const b = fs.readFileSync(new URL(`../web/assets/${f}.glb`, import.meta.url)); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))).nodes.map((n) => n.name).filter(Boolean); };
test('Річка долини закінчується рівно на краю й не висить над берегом', () => {
  const O = V.OUTFLOW, end = O.at(-1); assert.ok(O.length > 5);
  for (const [x, z, y] of O) { assert.ok(rim(x, z) >= 0, `за краєм: ${x}, ${z}`); const deep = y - V.terrainRaw(x, z); assert.ok(deep > 0.1 && deep < 0.8, `глибина ${deep.toFixed(2)} біля ${x.toFixed(1)}, ${z.toFixed(1)}`); }
  assert.ok(rim(end[0], end[1]) < 0.1, 'вода не доходить до краю');
});
test('У наборах моделей є все, що беруть мапи, і легкі копії для телефона', () => {
  for (const s of ['', '-lo']) { const h = names('homes' + s), b = names('beasts' + s); for (const n of ['cottage', 'tower', 'porthole', 'door']) assert.ok(h.includes(n), n + s); for (const n of Object.keys(BEASTS)) assert.ok(b.includes(n), n + s); }
});
test('Опис звірят: частини тіла в межах 0…1, голова рухається разом з очима', () => {
  for (const [n, B] of Object.entries(BEASTS)) {
    assert.ok(B.eye[1] < B.top && B.neck[1] < B.eye[1], n); assert.ok(B.isHead(...B.eye.slice(0, 3)) > 0.75, n + ': очі відстають від голови'); for (const k of [0, 0.05]) assert.equal(B.isEar(B.eye[0] + k, B.eye[1], B.eye[2], 0), 0, n + ': вухо тягне щоку');
    for (let x = -0.8; x <= 0.8; x += 0.2) for (let y = 0; y <= 3; y += 0.2) for (let z = -1; z <= 1; z += 0.2) for (const v of [B.isHead(x, y, z), B.isTail(x, y, z), B.isEar(x, y, z, wingAt(x, y, z))]) assert.ok(v >= 0 && v <= 1, `${n}: ${v}`);
  }
});
