// Інтерфейс поверх світу. Тексти, перо-індикатори, коло дуету. Керування — в input.js.
import { DUET } from './config.js';
import { drawIcons } from './icons.js';
const $ = (id) => document.getElementById(id);
export const touch = matchMedia('(pointer: coarse)').matches;
export const NOTE = ['#6fd3ff', '#ffd45e', '#ff8fc0'];
let sayT = 0, shown = false, queue = [], lastGoal = '', lastWings = '', lastAct = '', lastHint = '', lastWay = '-', voice = { read() {}, stop() {}, busy: false };
/** Голос читає кожен напис, що з'являється, і тримає його на екрані, доки не договорить. */
export const useVoice = (v) => { voice = v; };
export function goal(t) { if (t !== lastGoal) { lastGoal = t; const e = $('goal'); e.classList.remove('in'); void e.offsetWidth; e.textContent = t; e.classList.add('in'); } }
/** who — мешканець, якому належать слова; без нього читає оповідач. */
export function say(title, text, sec = 6, now = false, who = '') { if (now) { queue = []; sayT = 0; voice.stop(); } queue.push({ title, text, sec, who }); }
export function tick(dt) {
  sayT -= dt; if (sayT > 0 || (shown && voice.busy)) return; const q = queue.shift(); if (!q) { if (shown) { shown = false; $('say').className = ''; } return; }
  $('sayT').textContent = q.title || ''; $('sayB').textContent = q.text || ''; shown = !!(q.title || q.text); $('say').className = shown ? 'on' : ''; sayT = q.sec; voice.read(q.title, q.text, q.who);
}
export function wings(n, max) { const k = n + '/' + max; if (k === lastWings) return; lastWings = k; $('wings').innerHTML = Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join(''); $('jump').textContent = max ? 'Крила' : 'Стрибок'; $('wings').setAttribute('aria-label', `Помахи: ${n} з ${max}`); }
export function counts(orbs, orbMax, mem) { $('orbs').textContent = `${orbs} / ${orbMax}`; $('mems').textContent = `${mem} / 3`; }
export function action(label) { if (label === lastAct) return; lastAct = label; $('act').hidden = !label; $('actL').textContent = label || ''; }
/** Дороговказ біля мети: стрілка за кутом, а поруч із ціллю — сяйво з позначкою «вище» чи «нижче». null — вести нікуди. */
export function way(a, near = false, lift = 0) {
  const k = a === null ? '' : near ? 'near' + (lift > 0 ? ' up' : lift < 0 ? ' down' : '') : 'far', e = $('way'); if (k !== lastWay) { lastWay = k; e.hidden = !k; e.setAttribute('class', k); }
  if (k === 'far') $('wayA').style.transform = `rotate(${a.toFixed(3)}rad)`;
}
/** Скільки з трьох речей уже знайдено — картинками під метою. */
export function hint(kind, got = []) {
  const k = kind ? kind + got.join('') : ''; if (k === lastHint) return; lastHint = k; const c = $('hint'); c.hidden = !kind; if (!kind) return;
  c.width = 228; c.height = 76; const g = c.getContext('2d'); g.clearRect(0, 0, 228, 76); drawIcons(g, 228, 76, kind, got, '#d9d0f5'); c.setAttribute('aria-label', `Знайдено ${got.length} з 3`);
}
/** Що вже зроблено: [{ name, rows: [[заголовок, [{ label, have, need, done }]]] }]. */
export function progress(maps) {
  const row = ([t, l]) => `<dt>${t}</dt><dd>${l.map((r) => `<span class="${r.done ? 'ok' : ''}">${r.label} ${r.need > 1 ? `${r.have}/${r.need}` : r.done ? '✓' : '…'}</span>`).join('')}</dd>`;
  $('prog').innerHTML = maps.map((m) => `<h3>${m.name}${m.go ? ` <button type="button" class="go" data-go="${m.go}" aria-label="${m.name}: піти">Піти</button>` : ''}</h3><dl>${m.rows.filter(([, l]) => l.length).map(row).join('')}</dl>`).join('');
}
export function finale(on, title, text) { if (on && title) voice.read(title, text); if (title) { $('finale').children[0].textContent = title; $('finale').children[1].textContent = text; } $('finale').className = on ? 'on' : ''; }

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
