// Інтерфейс поверх світу. Тексти, перо-індикатори, коло дуету, сенсорне керування.
import { DUET } from './config.js';
const $ = (id) => document.getElementById(id);
export const touch = matchMedia('(pointer: coarse)').matches;
export const NOTE = ['#6fd3ff', '#ffd45e', '#ff8fc0'];
let sayT = 0, queue = [], lastGoal = '', lastWings = '', lastAct = '';
export function goal(t) { if (t !== lastGoal) { lastGoal = t; const e = $('goal'); e.classList.remove('in'); void e.offsetWidth; e.textContent = t; e.classList.add('in'); } }
export function say(title, text, sec = 6, now = false) { if (now) { queue = []; sayT = 0; } queue.push({ title, text, sec }); }
export function tick(dt) { sayT -= dt; if (sayT <= 0) { const q = queue.shift(); if (q) { $('sayT').textContent = q.title || ''; $('sayB').textContent = q.text || ''; $('say').className = 'on'; sayT = q.sec; } else if (sayT > -9) { $('say').className = ''; sayT = -10; } } }
export function wings(n, max) { const k = n + '/' + max; if (k === lastWings) return; lastWings = k; $('wings').innerHTML = Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join(''); $('jump').textContent = max ? 'Крила' : 'Стрибок'; $('wings').setAttribute('aria-label', `Помахи: ${n} з ${max}`); }
export function counts(orbs, orbMax, mem) { $('orbs').textContent = `${orbs} / ${orbMax}`; $('mems').textContent = `${mem} / 3`; }
export function action(label) { if (label === lastAct) return; lastAct = label; $('act').hidden = !label; $('actL').textContent = label || ''; }
export function finale(on) { $('finale').className = on ? 'on' : ''; }

const cv = $('ring'), g = cv?.getContext('2d');
export function duetOpen(on) { $('duet').className = on ? 'on' : ''; }
export function duetDraw(d, t, flash, status) {
  const dpr = Math.min(devicePixelRatio || 1, 2), s = cv.clientWidth; if (!s) return; if (cv.width !== (s * dpr | 0)) cv.width = cv.height = s * dpr | 0;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, s, s); const c = s / 2, R = s * 0.385, n = DUET.beats, pos = d.pos(t), at = (k) => { const a = k / n * Math.PI * 2 - Math.PI / 2; return [c + Math.cos(a) * R, c + Math.sin(a) * R]; };
  g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(c, c, R, 0, 7); g.stroke();
  d.song.beats.forEach((b, i) => {
    const [x, y] = at(i); if (!b) { g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); return; }
    const mine = b[1] === 'p', r = s * (mine ? 0.075 : 0.045), f = flash[i] || 0, col = NOTE[b[0]];
    if (f > 0) { g.globalAlpha = f * 0.6; g.fillStyle = col; g.beginPath(); g.arc(x, y, r * (1.3 + (1 - f) * 1.5), 0, 7); g.fill(); g.globalAlpha = 1; }
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = d.filled[i] ? col : 'rgba(24,18,52,.75)'; g.fill(); g.lineWidth = 3; g.strokeStyle = col; g.stroke();
    if (mine) { g.fillStyle = d.filled[i] ? '#241a48' : col; g.font = `700 ${s * 0.075}px Nunito, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(b[0] + 1, x, y + 1); }
  });
  if (pos > -1.4) { const a = Math.max(pos, 0) / n * Math.PI * 2 - Math.PI / 2, x = c + Math.cos(a) * R, y = c + Math.sin(a) * R; g.shadowColor = '#fff3c4'; g.shadowBlur = 16; g.strokeStyle = '#fff3c4'; g.lineWidth = 3; for (let k = 0; k < 14; k++) { g.globalAlpha = (1 - k / 14) * 0.6; g.beginPath(); g.arc(c, c, R, a - (k + 1) * 0.03, a - k * 0.03); g.stroke(); } g.globalAlpha = 1; g.fillStyle = '#fffbe6'; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.shadowBlur = 0; }
  if ($('duetS').textContent !== status) $('duetS').textContent = status;
}
export function noteFlash(i, ok) { const b = $('n' + i); b.classList.remove('hit', 'miss'); void b.offsetWidth; b.classList.add(ok ? 'hit' : 'miss'); }

/** Ввід: клавіатура, миша, сенсор. */
export function createInput(el, cb) {
  const k = new Set(), I = { mx: 0, my: 0, hold: false, jump: false, sprint: false, yaw: 0, pitch: 0, zoom: 0, drag: 0 }; let jp = false, th = false, joy = null, cam = null, jx = 0, jy = 0;
  const typing = () => document.querySelector('#menu.on') || !cb.playing();
  addEventListener('keydown', (e) => { if (e.code === 'Escape') { cb.escape(); return; } if (typing()) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (e.repeat) return; k.add(e.code); if (e.code === 'Space') jp = true; if (e.code === 'KeyE' || e.code === 'KeyF') cb.act(); const n = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2, KeyJ: 0, KeyK: 1, KeyL: 2 }[e.code]; if (n !== undefined) cb.note(n); if (e.code === 'KeyM') cb.mute(); });
  addEventListener('keyup', (e) => k.delete(e.code)); addEventListener('blur', () => { k.clear(); th = false; });
  el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.45 && !joy) { joy = { id: e.pointerId, x: e.clientX, y: e.clientY }; $('joy').style.cssText = `left:${e.clientX}px;top:${e.clientY}px;opacity:1`; } else cam = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { el.setPointerCapture(e.pointerId); } catch { /* вказівник уже відпущено */ } });
  el.addEventListener('pointermove', (e) => { if (joy?.id === e.pointerId) { let x = (e.clientX - joy.x) / 52, y = (e.clientY - joy.y) / 52; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } jx = x; jy = y; $('joy').firstElementChild.style.transform = `translate(${x * 30}px,${y * 30}px)`; } else if (cam?.id === e.pointerId) { const q = e.pointerType === 'touch' ? 0.007 : 0.0048; I.yaw -= (e.clientX - cam.x) * q; I.pitch += (e.clientY - cam.y) * q; cam.x = e.clientX; cam.y = e.clientY; I.drag = 2.5; } });
  const up = (e) => { if (joy?.id === e.pointerId) { joy = null; jx = jy = 0; $('joy').style.opacity = 0; $('joy').firstElementChild.style.transform = ''; } if (cam?.id === e.pointerId) cam = null; }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', (e) => { e.preventDefault(); I.zoom += e.deltaY * 0.005; }, { passive: false }); el.addEventListener('contextmenu', (e) => e.preventDefault());
  const jb = $('jump'); jb.addEventListener('pointerdown', (e) => { e.preventDefault(); jp = th = true; }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) jb.addEventListener(n, () => { th = false; });
  $('act')?.addEventListener('click', () => cb.act()); [0, 1, 2].forEach((i) => $('n' + i)?.addEventListener('pointerdown', (e) => { e.preventDefault(); cb.note(i); }));
  I.read = () => { const h = (a, b) => (k.has(a) || k.has(b) ? 1 : 0); I.mx = jx + h('KeyD', 'ArrowRight') - h('KeyA', 'ArrowLeft'); I.my = jy + h('KeyS', 'ArrowDown') - h('KeyW', 'ArrowUp'); I.hold = th || k.has('Space'); I.sprint = k.has('ShiftLeft') || k.has('ShiftRight') || Math.hypot(jx, jy) > 0.97; I.jump = jp; jp = false; return I; };
  I.clear = () => { k.clear(); jp = th = false; }; return I;
}
