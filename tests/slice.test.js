import test from 'node:test'; import assert from 'node:assert/strict';
import * as W from '../web/js/slice-world.js'; import { createPlayer, stepPlayer } from '../web/js/player.js'; import { Adaptive } from '../web/js/adaptive.js';
const idle = { x: 0, z: 0, jump: false, hold: false, sprint: false };
const hero = (x, z, y) => Object.assign(createPlayer(W), { x, z, y: y ?? W.groundAt(x, z).h, maxBeats: 3, beats: 3 });
const go = (p, sec, f, dt = 1 / 60) => { const ev = []; for (let i = 0; i < Math.round(sec / dt); i++) ev.push(...stepPlayer(p, { ...idle, ...f(p, i * dt) }, dt, 3, W)); return ev; };
const to = (x, z) => (p) => { const d = Math.hypot(x - p.x, z - p.z); return d < 0.4 ? {} : { x: (x - p.x) / d, z: (z - p.z) / d }; };
const inside = (p) => W.SOLIDS.find((s) => p.y < s.top - 0.05 && p.y > s.y0 && Math.hypot(p.x - s.x, p.z - s.z) < s.r + 0.3);

test('стежкою можна дійти до хатинки й до потоку, ніде не застрягаючи', () => {
  for (const line of [W.PATH, [...W.PATH.slice(1, 4), ...W.PATH2.slice(1), [W.UPDRAFTS[0].x, W.UPDRAFTS[0].z + 3.2]]]) { const p = hero(...line[0]); for (const [x, z] of line.slice(1)) { go(p, 4, to(x, z)); assert.ok(Math.hypot(p.x - x, p.z - z) < 1.2, `не дійшов до ${x}, ${z}: ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`); assert.ok(p.grounded); } }
});
test('усе стоїть на землі, у воді немає дерев і ліхтарів', () => {
  for (const t of [...W.TREES, ...W.BUSHES]) { assert.ok(Number.isFinite(t.y), JSON.stringify(t)); assert.ok(W.pondD(t.x, t.z) > 0.8 || t.y > 3, `у воді: ${JSON.stringify(t)}`); assert.ok(Math.abs(t.y - W.standY(t.x, t.z)) < 0.2); }
  for (const [x, z] of W.LANTERNS) assert.ok(W.pondD(x, z) > 0.8 && W.pathD(x, z) > 0.75, `ліхтар ${x}, ${z}`);
});
test('з усіх боків герой не заходить усередину твердих тіл', () => { for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283; for (const [cx, cz] of [[W.HOUSE.x, W.HOUSE.z], [-11.4, 5.4], [12.5, -15.6], [4.6, 4.2]]) { const x = cx + Math.cos(a) * 7, z = cz + Math.sin(a) * 7; if (!Number.isFinite(W.terrain(x, z)) || inside({ x, z, y: W.groundAt(x, z, 1).h })) continue; const p = hero(x, z, W.groundAt(x, z, 1).h); go(p, 2.5, to(cx, cz)); assert.ok(!inside(p), `${cx},${cz} кут ${k}`); } } });
test('в озері герой пливе й виходить на берег', () => { const p = hero(1.5, -6.5); go(p, 2.5, to(9.5, -7.5)); assert.ok(p.swimming, 'не пливе'); go(p, 6, to(9.5, 3.5)); assert.ok(!p.swimming && p.grounded && p.y > -0.4); });
test('потік піднімає, з нього можна долетіти до острова й приземлитися на видиму поверхню', () => {
  const u = W.UPDRAFTS[0], p = hero(u.x, u.z), up = (q, t) => ({ ...to(u.x, u.z)(q), hold: true, jump: t === 0 }); go(p, 6, up); /* як гравець: тримає крила й кермує до середини потоку */ assert.ok(p.y > 20, `висота ${p.y}`);
  for (let i = 0; i < 60 * 25 && !(p.grounded && i > 60); i++) { const d = Math.hypot(W.HERE.x - p.x, W.HERE.z - p.z); stepPlayer(p, { ...idle, x: (W.HERE.x - p.x) / d, z: (W.HERE.z - p.z) / d, hold: d > 3.5 }, 1 / 60, 3, W); }
  assert.ok(p.grounded && Math.hypot(W.HERE.x - p.x, W.HERE.z - p.z) < 10, `опинився ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}`); assert.ok(Math.abs(p.y - W.groundAt(p.x, p.z).h) < 0.05);
});
test('хто впав у хмари, повертається на безпечне місце', () => { const p = hero(-20, 20); Object.assign(p, { x: 60, z: 40, y: 3, grounded: false }); const ev = go(p, 6, () => ({})); assert.ok(ev.includes('caught')); assert.ok(p.grounded && Number.isFinite(p.y)); });
test('30 і 60 к/с дають той самий шлях', () => { const e = [1 / 60, 1 / 30].map((dt) => { const p = hero(1.2, 14); go(p, 2, () => ({ z: -1 }), dt); return p; }); assert.ok(Math.hypot(e[0].x - e[1].x, e[0].z - e[1].z) < 0.35, `${e.map((p) => p.z.toFixed(2))}`); });

const feed = (a, ms, sec) => { for (let t = 0; t < sec * 1000; t += ms(a)) a.push(ms(a)); return a.state(); };
test('адаптивна якість: швидкий пристрій лишається на високій', () => assert.deepEqual(feed(new Adaptive({ levels: ['low', 'medium', 'high'], level: 'high' }), () => 16.7, 60), { level: 'high', res: 1, fps: 60 }));
test('адаптивна якість: спершу роздільність, потім профіль, потім 30 к/с', () => { const a = new Adaptive({ levels: ['low', 'medium', 'high'], level: 'high' }); feed(a, () => 60, 90); assert.deepEqual([a.level, a.fps], ['low', 30]); const L = a.log; assert.ok(L[0].level === 'high' && L[0].res < 1); assert.equal(L.findIndex((l) => l.fps === 30) > L.findIndex((l) => l.level === 'low'), true); });
test('адаптивна якість: зупиняється, щойно пристрій встигає, і не гойдається', () => { const a = new Adaptive({ levels: ['mobile'], level: 'mobile' }); feed(a, (q) => Math.max(16.7, 24 * q.res ** 2), 120); assert.equal(a.fps, 60); assert.ok(a.res < 1 && a.res >= 0.65); assert.ok(a.log.length < 9, `${a.log.length} змін`); });
test('адаптивна якість: пауза вкладки нічого не міняє', () => { const a = new Adaptive({ levels: ['mobile'], level: 'mobile' }); for (let i = 0; i < 50; i++) { a.push(16.7); a.push(5000); } assert.equal(a.res, 1); });
