// Шар дій: клавіатура, дотик і (згодом) геймпад лише повідомляють, яку дію почато чи закінчено.
// Що ця дія робить із героєм, вирішує один контролер руху (player.js, flight.js). Без Three.js, перевіряється в Node.

/** Дії: jump (натиск — стрибок або помах, утримання — ширяння), sprint (біг), dive (піке). Джерело — рядок: «key:Space», «touch:5», «pad:0». */
export class Actions {
  constructor() { this.on = { jump: new Set(), sprint: new Set(), dive: new Set() }; this.axes = new Map(); this.edge = false; this.stat = { presses: 0, together: 0, drops: 0 }; }
  press(a, src) { const s = this.on[a]; if (s.has(src)) return; s.add(src); if (a === 'jump') { this.edge = true; this.stat.presses++; if (this.moving()) this.stat.together++; } }
  release(a, src) { this.on[a].delete(src); }
  axis(src, x, y) { if (x || y) this.axes.set(src, [x, y]); else this.axes.delete(src); }
  held(a) { return this.on[a].size > 0; }
  moving() { return [...this.axes.values()].some(([x, y]) => Math.hypot(x, y) > 0.08); }
  /** Відпустити все, що тримає джерело з таким початком назви. Уже зроблений натиск лишається: швидкий дотик не губиться. */
  drop(prefix = '') { let n = 0; for (const s of [...Object.values(this.on), this.axes]) for (const k of [...s.keys()]) if (k.startsWith(prefix)) { s.delete(k); n++; } if (n) this.stat.drops++; }
  /** Переривання: меню, згортання, втрата фокуса. */
  clear() { this.drop(); this.edge = false; }
  /** Стан на один крок симуляції; натиск видається рівно раз. */
  read(I = {}) { let x = 0, y = 0; for (const v of this.axes.values()) { x += v[0]; y += v[1]; } I.mx = x; I.my = y; I.jump = this.edge; I.hold = this.held('jump'); I.sprint = this.held('sprint'); I.dive = this.held('dive'); this.edge = false; return I; }
}

export const STICK = { r: 52, sprint: 0.97, zone: 0.45 }, DIVE = { on: 56, off: 36 }; // пікселі; піке на дотику — потягнути палець із кнопки крил униз
const KEYS = { Space: ['jump'], ShiftLeft: ['sprint', 'dive'], ShiftRight: ['sprint', 'dive'] };
const MOVE = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const NOTES = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2, KeyJ: 0, KeyK: 1, KeyL: 2 };

/** Ввід сторінки. cb: playing, escape, act, note, mute. win і get підмінюються в тестах. */
export function createInput(el, cb, win = window, get = (id) => win.document.getElementById(id)) {
  const acts = new Actions(), I = { mx: 0, my: 0, hold: false, jump: false, sprint: false, dive: false, yaw: 0, pitch: 0, zoom: 0, drag: 0, acts }; let joy = null, cam = null, wing = null;
  const idle = () => win.document.querySelector('#menu.on') || !cb.playing();

  // ---------- клавіатура ----------
  const down = new Set(), steer = () => { const h = (x, y) => (Object.entries(MOVE).some(([c, v]) => v[0] === x && v[1] === y && down.has(c)) ? 1 : 0); acts.axis('key:move', h(1, 0) - h(-1, 0), h(0, 1) - h(0, -1)); };
  // Фокус у полі вводу належить полю, а не грі; нативні кнопки/посилання лишають собі Space, Enter і стрілки.
  const editable = (t) => !!t?.closest?.('input, textarea, select, [contenteditable=""], [contenteditable="true"]'),
    control = (t) => !!t?.closest?.('button, a[href], summary, [role="button"]');
  win.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') { cb.escape(); return; } if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; if (editable(e.target) || idle()) return;
    const native = control(e.target);
    // Нативна активація Space/Enter і стрілки в кнопці, посиланні чи summary не мають бути поглинуті грою.
    if (native && (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.code.startsWith('Arrow'))) return;
    if (!native && (e.code === 'Space' || e.code.startsWith('Arrow'))) e.preventDefault();
    if (MOVE[e.code]) { down.add(e.code); steer(); } for (const a of KEYS[e.code] ?? []) acts.press(a, 'key:' + e.code);
    if (e.code === 'KeyE' || e.code === 'KeyF') cb.act(); if (NOTES[e.code] !== undefined) cb.note(NOTES[e.code]); if (e.code === 'KeyM') cb.mute();
  });
  win.addEventListener('keyup', (e) => { if (MOVE[e.code]) { down.delete(e.code); steer(); } for (const a of KEYS[e.code] ?? []) acts.release(a, 'key:' + e.code); });

  // ---------- дотик і миша: ліва частина — рух, решта — камера ----------
  const stick = stickView(get('joy')), wingB = get('jump');
  const joyOff = () => { if (joy) { acts.release('sprint', 'touch:' + joy.id); acts.axis('touch:' + joy.id, 0, 0); } joy = null; stick.hide(); };
  el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && e.clientX < win.innerWidth * STICK.zone && !joy) { joy = { id: e.pointerId, x: e.clientX, y: e.clientY }; stick.show(e.clientX, e.clientY); } else cam = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { el.setPointerCapture(e.pointerId); } catch { /* вказівник уже відпущено */ } });
  el.addEventListener('pointermove', (e) => {
    if (joy?.id === e.pointerId) {
      let x = (e.clientX - joy.x) / STICK.r, y = (e.clientY - joy.y) / STICK.r; const m = Math.hypot(x, y), src = 'touch:' + joy.id; if (m > 1) { x /= m; y /= m; }
      acts.axis(src, x, y); if (m > STICK.sprint) acts.press('sprint', src); else acts.release('sprint', src); stick.tilt(x, y); // нахил до краю — лише біг, не піке
    } else if (cam?.id === e.pointerId) { const q = e.pointerType === 'touch' ? 0.007 : 0.0048; I.yaw -= (e.clientX - cam.x) * q; I.pitch += (e.clientY - cam.y) * q; cam.x = e.clientX; cam.y = e.clientY; I.drag = 2.5; }
  });
  el.addEventListener('wheel', (e) => { e.preventDefault(); I.zoom += e.deltaY * 0.005; }, { passive: false }); el.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---------- кнопка крил ----------
  const diveSet = (v) => { if (!wing) return; acts[v ? 'press' : 'release']('dive', 'touch:' + wing.id); wingB.classList.toggle('dive', v); };
  const wingOff = () => { diveSet(false); wing = null; };
  wingB.addEventListener('pointerdown', (e) => { e.preventDefault(); if (idle()) return; wingOff(); wing = { id: e.pointerId, y: e.clientY }; acts.press('jump', 'touch:' + e.pointerId); try { wingB.setPointerCapture(e.pointerId); } catch { /* вказівник уже відпущено */ } });
  wingB.addEventListener('pointermove', (e) => { if (wing?.id !== e.pointerId) return; const d = e.clientY - wing.y; if (d > DIVE.on) diveSet(true); else if (d < DIVE.off) diveSet(false); });
  wingB.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---------- кінець дотику ----------
  const end = (e) => { if (joy?.id === e.pointerId) joyOff(); if (cam?.id === e.pointerId) cam = null; if (wing?.id === e.pointerId) wingOff(); acts.release('jump', 'touch:' + e.pointerId); };
  // слухаємо вікно: кнопка може сховатися (дует) раніше, ніж палець відірветься
  for (const n of ['pointerup', 'pointercancel']) win.addEventListener(n, end, true); wingB.addEventListener('lostpointercapture', end); el.addEventListener('lostpointercapture', end);
  const fingersOff = () => { joyOff(); wingOff(); cam = null; acts.drop('touch:'); };
  for (const n of ['touchend', 'touchcancel']) win.addEventListener(n, (e) => { if (!e.touches.length) fingersOff(); }, true); // пальців на екрані немає — нічого не затиснуто

  // ---------- переривання ----------
  I.clear = () => { fingersOff(); down.clear(); acts.clear(); };
  win.addEventListener('blur', I.clear); win.addEventListener('pagehide', I.clear); win.document.addEventListener('visibilitychange', () => { if (win.document.hidden) I.clear(); });

  get('act')?.addEventListener('click', () => cb.act()); [0, 1, 2].forEach((i) => get('n' + i)?.addEventListener('pointerdown', (e) => { e.preventDefault(); cb.note(i); }));
  I.read = () => acts.read(I); return I;
}
/** Вигляд джойстика. */
const stickView = (e) => ({ show: (x, y) => { e.style.cssText = `left:${x}px;top:${y}px;opacity:1`; }, hide: () => { e.style.opacity = 0; e.firstElementChild.style.transform = ''; }, tilt: (x, y) => { e.firstElementChild.style.transform = `translate(${x * 30}px,${y * 30}px)`; } });

/** Підсумок руху для діагностики: чи справді телефон дає ту саму висоту й політ, що й клавіатура. */
export class MoveLog {
  constructor() { Object.assign(this, { jumps: 0, flaps: 0, wings: 0, topGain: 0, glide: 0, longest: 0, dive: 0, y0: null, air: 0 }); }
  step(p, ev, dt) {
    for (const e of ev) if (e === 'jump') this.jumps++; else if (e === 'flap') this.flaps++; this.wings = p.maxBeats; if (p.grounded || this.y0 === null) { this.y0 = p.y; this.air = 0; return; }
    this.topGain = Math.max(this.topGain, p.y - this.y0); this.air += dt; this.longest = Math.max(this.longest, this.air); if (p.gliding) this.glide += dt; if (p.gliding && p.diving) this.dive += dt;
  }
  report(I) { const r = (v) => +v.toFixed(1), s = I.acts.stat; return { 'натисків': s.presses, 'разом із рухом': s.together, 'скинуто перериваннями': s.drops, 'стрибків': this.jumps, 'помахів': this.flaps, 'крил є': this.wings, 'підйом, м': r(this.topGain), 'найдовший політ, с': r(this.longest), 'ширяння, с': r(this.glide), 'піке, с': r(this.dive), 'затиснуто': Object.entries(I.acts.on).filter(([, v]) => v.size).map(([k]) => k).join(' ') || 'нічого' }; }
}
