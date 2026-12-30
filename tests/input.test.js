// Клавіатура й дотик ідуть крізь справжні обробники input.js в один контролер руху. Імітація подій не замінює перевірки на телефоні.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Actions, createInput, DIVE } from '../web/js/input.js'; import { createPlayer, stepPlayer } from '../web/js/player.js';
import * as VALLEY from '../web/js/world.js'; import * as SLICE from '../web/js/slice-world.js';
const dt = 1 / 60;
function page(cb = {}) {
  const node = () => Object.assign(new EventTarget(), { style: {}, classList: { set: new Set(), toggle(n, v) { this.set[v ? 'add' : 'delete'](n); } }, firstElementChild: { style: {} }, setPointerCapture() {} });
  const N = { joy: node(), jump: node(), view: node() }, win = Object.assign(new EventTarget(), { innerWidth: 390, document: Object.assign(new EventTarget(), { hidden: false, menu: null, querySelector() { return this.menu; } }) }), st = { playing: true };
  const I = createInput(N.view, { playing: () => st.playing, escape() {}, act() {}, note() {}, mute() {}, ...cb }, win, (id) => N[id]);
  const fire = (t, type, o = {}) => t.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), o));
  return { I, N, win, st, fire, key: (type, code, o) => fire(win, type, { code, ...o }), touch: (t, type, id, x, y) => { fire(t, type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y }); if (/up|cancel/.test(type)) fire(win, type, { pointerId: id }); } };
}
/** Камера дивиться так, що mx — це +x світу, а my — +z. */
const step = (d, p, W, n = 3) => { const i = d.I.read(); return stepPlayer(p, { x: i.mx, z: i.my, jump: i.jump, hold: i.hold, sprint: i.sprint, dive: i.dive }, dt, n, W); };
const DEVICES = {
  клавіатура() { const g = page(), on = new Set(), set = (c, v) => { if (v !== on.has(c)) { on[v ? 'add' : 'delete'](c); g.key(v ? 'keydown' : 'keyup', c); } };
    return { ...g, move: (x, z) => { const m = Math.hypot(x, z) || 1; set('KeyD', x / m > 0.38); set('KeyA', x / m < -0.38); set('KeyS', z / m > 0.38); set('KeyW', z / m < -0.38); }, wing: (v) => set('Space', v), dive: (v) => set('ShiftLeft', v) }; },
  'дотик, джойстик до краю'() { return finger(80); }, 'дотик, джойстик неповний'() { return finger(47); },
};
function finger(R) { const g = page(); let j = false, w = false; return { ...g, move: (x, z) => { const m = Math.hypot(x, z); if (!m) { if (j) g.touch(g.N.view, 'pointerup', 1, 90, 500); j = false; return; } if (!j) { g.touch(g.N.view, 'pointerdown', 1, 90, 500); j = true; } g.touch(g.N.view, 'pointermove', 1, 90 + x / m * R, 500 + z / m * R); }, wing: (v) => { if (v !== w) g.touch(g.N.jump, v ? 'pointerdown' : 'pointerup', 2, 330, 600); w = v; }, dive: (v) => g.touch(g.N.jump, 'pointermove', 2, 330, 600 + (v ? DIVE.on + 5 : 0)) }; }
const start = (W, o, beats) => { const p = createPlayer(W); Object.assign(p, o, { maxBeats: beats, beats }); if (o.y === undefined) p.y = W.groundAt(p.x, p.z).h; return p; };
/** Натискає кнопку раз на gap кроків, останній натиск тримає. */
function hop(d, W, beats, gap = 12, sec = 12) {
  const p = start(W, { x: 0, z: W === VALLEY ? 50 : 7.6 }, beats), y0 = p.y, r = { top: 0, flaps: 0, dive: 0, glide: 0, air: 0 }; d.move(0, -1);
  for (let i = 0; i < sec * 60; i++) { if (i >= 20 && p.beats + (i < 30 ? 1 : 0) > 0 && (i - 20) % gap === 0) { d.wing(false); d.wing(true); } const ev = step(d, p, W); r.flaps += ev.filter((e) => e === 'flap').length; r.top = Math.max(r.top, p.y - y0); if (p.gliding) { r.glide += dt; if (p.diving) r.dive += dt; } if (!p.grounded) r.air += dt; if (i > 60 && p.grounded) break; }
  return r;
}
test('повторні натиски дають однакову висоту на клавіатурі й дотику', () => {
  for (const W of [VALLEY, SLICE]) for (const beats of [0, 2, 3]) { const K = hop(DEVICES['клавіатура'](), W, beats); for (const n of Object.keys(DEVICES).slice(1)) { const T = hop(DEVICES[n](), W, beats); assert.equal(T.flaps, K.flaps, n); assert.ok(Math.abs(T.top - K.top) < 0.6, `${n}, крил ${beats}: ${T.top.toFixed(2)} проти ${K.top.toFixed(2)}`); assert.ok(T.glide > 0.3, 'ширяє'); assert.equal(T.dive, 0, `${n}: піке без наказу`); } assert.equal(K.flaps, beats); }
});
/** Потік угору, далі ширяння до цілі. */
function cross(d, W, u, T, r, n) {
  const p = start(W, { x: u.x + 1, z: u.z, y: u.y0 + 3, grounded: false, airT: 1 }, 2); let up = true, last = 0;
  for (let i = 0; i < 60 * 60; i++) {
    if (up && p.y > u.top - 3) up = false; const G = up ? u : T, dist = Math.hypot(G.x - p.x, G.z - p.z); d.move(dist > 0.7 ? G.x - p.x : 0, dist > 0.7 ? G.z - p.z : 0);
    const over = !up && dist < 2.5 && p.y > (T.y ?? 0); if (over) d.wing(false); else if (!p.grounded && p.vy < -1 && p.beats && !up && p.y < (T.y ?? 0) + 1.5 && i - last > 15) { d.wing(false); d.wing(true); last = i; } else d.wing(true);
    step(d, p, W, n); if (!up && p.grounded && Math.hypot(T.x - p.x, T.z - p.z) < r && Math.abs(p.y - (T.y ?? p.y)) < 3) return true;
  }
  return false;
}
test('ті самі острови досяжні на клавіатурі й дотику', () => {
  const V = VALLEY, L = [['скеля Вітру', V, V.UPDRAFTS[0], V.STONES[1], 5], ['острівець', V, V.UPDRAFTS[1], V.ISLETS[0], 6.5], ['Камінь Зорі', V, V.UPDRAFTS[2], V.ISLETS[1], 9.5], ['таємний острів', V, V.UPDRAFTS[3], V.ISLETS[2], 8], ['острів ділянки', SLICE, SLICE.UPDRAFTS[0], { x: SLICE.HERE.x + 5.5, z: SLICE.HERE.z + 5 }, 6]];
  const got = L.map(([n, W, u, T, r]) => [n, ...Object.values(DEVICES).map((D) => cross(D(), W, u, T, r, 3))]); for (const g of got) assert.ok(g.slice(1).every(Boolean), JSON.stringify(g));
});
test('піке — окрема дія: Shift і протягування кнопки вниз; джойстик до краю лише біжить', () => {
  for (const [n, D] of Object.entries(DEVICES)) { const d = D(), p = start(VALLEY, { x: 0, z: 40, y: 40, grounded: false, airT: 1 }, 2); d.move(0, -1); d.wing(true); for (let i = 0; i < 60; i++) step(d, p, VALLEY); assert.ok(p.gliding && !p.diving, n); d.dive(true); for (let i = 0; i < 40; i++) step(d, p, VALLEY); assert.ok(p.diving && p.vy < -6, n); d.dive(false); for (let i = 0; i < 40; i++) step(d, p, VALLEY); assert.ok(p.gliding && !p.diving, n); }
  const f = finger(80), k = DEVICES['клавіатура'](); f.move(0, -1); k.move(0, -1); assert.deepEqual([f.I.read().sprint, f.I.dive, k.I.read().sprint], [true, false, false]); k.dive(true); assert.deepEqual([k.I.read().sprint, k.I.dive], [true, true]);
});
test('часті натиски: кожен дотик рахується раз, навіть коротший за кадр', () => {
  for (const D of Object.values(DEVICES)) { const d = D(); let n = 0; d.move(1, 0); for (let i = 0; i < 40; i++) { d.wing(true); d.wing(false); for (let k = 0; k < 5; k++) n += d.I.read().jump; } assert.equal(n, 40); assert.equal(d.I.hold, false); assert.equal(d.I.mx > 0.9, true, 'рух не переривається'); }
  const d = page(); d.key('keydown', 'Space'); d.key('keydown', 'Space', { repeat: true }); d.I.read(); d.key('keydown', 'Space', { repeat: true }); assert.equal(d.I.read().jump, false, 'автоповтор клавіші не стрибає');
});
test('безмежно набирати висоту не можна', () => {
  for (const gap of [2, 4, 8, 15]) { const tops = Object.values(DEVICES).map((D) => { const d = D(), p = start(VALLEY, { x: 0, z: 50 }, 3); let air = 0, worst = 0, top = 0, y0 = p.y; for (let i = 0; i < 40 * 60; i++) { d.move(Math.cos(i / 90), Math.sin(i / 90)); if (i % gap === 0) { d.wing(false); d.wing(true); } const ev = step(d, p, VALLEY, 0); if (p.grounded || ev.includes('bounce') || ev.includes('caught')) { air = 0; y0 = p.y; if (ev.includes('caught')) continue; } air += ev.filter((e) => e === 'flap').length; worst = Math.max(worst, air); top = Math.max(top, p.y - y0); } assert.ok(worst <= 3, `помахів за політ ${worst}`); return top; }); assert.ok(Math.max(...tops) < 12, tops.map((t) => t.toFixed(1)).join(' ')); }
});
test('після переривань нічого не лишається затиснутим', () => {
  const cut = { blur: (d) => d.fire(d.win, 'blur'), згортання: (d) => { d.win.document.hidden = true; d.fire(d.win.document, 'visibilitychange'); }, pagehide: (d) => d.fire(d.win, 'pagehide'), меню: (d) => d.I.clear() };
  for (const D of Object.values(DEVICES)) for (const [n, f] of Object.entries(cut)) { const d = D(); d.move(1, 0); d.wing(true); d.I.read(); d.dive(true); f(d); const i = d.I.read(); assert.deepEqual([i.mx, i.my, i.jump, i.hold, i.sprint, i.dive], [0, 0, false, false, false, false], n); }
  for (const how of ['pointercancel', 'touchend', 'touchcancel']) { const d = finger(80); d.move(1, 0); d.wing(true); d.dive(true); d.I.read(); if (how === 'pointercancel') { d.touch(d.N.view, how, 1); d.touch(d.N.jump, how, 2); } else d.fire(d.win, how, { touches: [] }); const i = d.I.read(); assert.deepEqual([i.mx, i.hold, i.sprint, i.dive], [0, false, false, false], how); assert.equal(d.N.jump.classList.set.size, 0); d.touch(d.N.view, 'pointerdown', 9, 60, 400); d.touch(d.N.view, 'pointermove', 9, 60, 340); assert.ok(d.I.read().my < -0.9, 'джойстик працює знову'); }
});
test('кілька пальців: рух, крила й камера разом; відпущений палець не скидає іншого', () => {
  const d = finger(80), { N, touch, I } = d; d.move(0, -1); touch(N.view, 'pointerdown', 5, 300, 200); touch(N.view, 'pointermove', 5, 340, 200); d.wing(true); I.read(); assert.ok(I.my < -0.9 && I.jump && I.hold && I.yaw < 0);
  touch(N.jump, 'pointerdown', 7, 335, 605); assert.equal(I.read().jump, true); touch(N.jump, 'pointerup', 7, 335, 605); assert.equal(I.read().hold, true, 'перший палець ще тримає'); d.fire(d.win, 'touchend', { touches: [1, 2] }); assert.equal(I.read().hold, true); d.move(0, 0); assert.equal(I.read().hold, true); d.wing(false); assert.equal(I.read().hold, false);
  d.win.document.menu = {}; d.wing(true); assert.equal(I.read().jump, false, 'у меню не стрибаємо');
});
test('геймпад зможе подавати ті самі дії', () => { const a = new Actions(); a.axis('pad:0', 0, -1); a.press('jump', 'pad:0'); a.press('jump', 'key:Space'); a.release('jump', 'key:Space'); const i = a.read(); assert.ok(i.jump && i.hold && i.my === -1 && !a.read().jump); });
test('клавіатура: кнопки, посилання й поля не поглинають нативні Space/Enter/стрілки', () => {
  const calls = { act: 0, notes: [], mute: 0, escape: 0 },
    d = page({ act: () => calls.act++, note: (i) => calls.notes.push(i), mute: () => calls.mute++, escape: () => calls.escape++ });
  const fireKey = (code, { target = d.win, ...o } = {}) => {
    const ev = new Event('keydown', { cancelable: true });
    Object.defineProperty(ev, 'target', { value: target });
    Object.assign(ev, { code, ...o });
    d.win.dispatchEvent(ev);
    return ev;
  };
  const ctrl = { closest: (sel) => (sel.includes('button') ? {} : null) },
    edit = { closest: (sel) => (sel.includes('input') ? {} : null) };
  assert.equal(fireKey('Space', { target: ctrl }).defaultPrevented, false);
  assert.equal(d.I.read().jump, false, 'Space на кнопці не стрибає');
  assert.equal(fireKey('Enter', { target: ctrl }).defaultPrevented, false);
  assert.equal(fireKey('ArrowUp', { target: ctrl }).defaultPrevented, false);
  assert.equal(d.I.read().my, 0, 'стрілка на кнопці не рухає героя');
  fireKey('KeyE', { target: ctrl });
  fireKey('Digit2', { target: ctrl });
  assert.equal(calls.act, 1, 'E працює з кнопки');
  assert.deepEqual(calls.notes, [1], 'цифра працює з кнопки');
  const plain = fireKey('Space', { target: d.win });
  assert.equal(plain.defaultPrevented, true);
  assert.equal(d.I.read().jump, true);
  fireKey('Space', { target: d.win, repeat: true });
  assert.equal(d.I.read().jump, false, 'автоповтор не стрибає');
  assert.equal(fireKey('Space', { target: d.win, ctrlKey: true }).defaultPrevented, false);
  assert.equal(d.I.read().jump, false, 'Ctrl+Space лишається браузеру');
  fireKey('Space', { target: edit });
  fireKey('ArrowDown', { target: edit });
  fireKey('KeyE', { target: edit });
  fireKey('Digit1', { target: edit });
  assert.equal(d.I.read().jump, false);
  assert.equal(calls.act, 1, 'E в полі вводу не діє');
  assert.deepEqual(calls.notes, [1], 'цифра в полі вводу не діє');
  fireKey('Escape');
  assert.equal(calls.escape, 1);
});
