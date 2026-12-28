// Кнопка «Увімкнути звук» і діагностика звуку (?debug). Спільні для гри й контрольної ділянки.
import * as A from './audio.js';
import { toLocal } from './report.js';
const css = 'font:700 16px system-ui,sans-serif;min-height:44px;padding:8px 18px;border:0;border-radius:22px;cursor:pointer;';
/** moves — функція з підсумком руху для панелі. */
export function soundUi(moves = () => ({})) {
  const b = document.createElement('button'); b.id = 'sound'; b.type = 'button'; b.textContent = 'Увімкнути звук'; b.hidden = true; b.style.cssText = css + 'position:fixed;left:max(20px,env(safe-area-inset-left));top:calc(env(safe-area-inset-top) + 72px);max-width:calc(100vw - 40px);z-index:20;background:#fff8ff;color:#2b1d4d;box-shadow:0 2px 14px #0005'; document.body.append(b);
  // Under every visible HUD block at the top edge (quest hint, menu, voice button), inside the safe area.
  const base = 72, place = () => { let y = 0; for (const id of ['top', 'goal', 'menuB', 'menu', 'hear']) { const e = document.getElementById(id); if (e && !e.hidden && e.getClientRects().length) y = Math.max(y, e.getBoundingClientRect().bottom); } b.style.top = `max(calc(env(safe-area-inset-top) + ${base}px), ${Math.ceil(y) + 8}px)`; };
  b.place = place; // для перевірки розкладки в тесті
  let since = 0; b.onclick = () => A.unlock(); const see = () => { const w = A.status() === 'wait' && !A.isMuted(); since = w ? since || Date.now() : 0; b.hidden = !w || Date.now() - since < 900; if (!b.hidden) place(); }; // коротке очікування старту не показуємо
  setInterval(see, 300); A.onChange(see); if (new URLSearchParams(location.search).has('debug')) panel(moves);
}
function panel(moves) {
  const d = document.createElement('details'); d.open = !matchMedia('(pointer: coarse)').matches; d.style.cssText = 'position:fixed;left:8px;top:calc(env(safe-area-inset-top) + 124px);z-index:61;max-width:min(360px,calc(100% - 16px));max-height:55%;overflow:auto;background:#14122bee;color:#fff;border-radius:12px;padding:10px 12px;font:13px/1.4 ui-monospace,monospace';
  d.innerHTML = `<summary style="min-height:32px;font-weight:700">Діагностика</summary>${[['tone', 'Гучний тон'], ['re', 'Перезапустити'], ['send', 'Надіслати звіт']].map(([k, t]) => `<button data-k="${k}" style="${css}font-size:14px;margin:0 6px 6px 0;background:#e9dcff;color:#2b1d4d">${t}</button>`).join('')}<p style="margin:4px 0">Тон не чути, а «пік» більший за 0? Тоді гра звучить, але пристрій її глушить: перевір гучність, Bluetooth і беззвучний режим.</p><pre style="margin:0;white-space:pre-wrap"></pre><span role="status"></span>`;
  let top = 0; const pre = d.querySelector('pre'), say = (t) => { d.querySelector('span').textContent = t; };
  d.onclick = async (e) => { const k = e.target.dataset.k; if (k === 'tone') { A.unlock(); setTimeout(() => { for (let i = 0; i < 4; i++) A.bell(76 + (i % 2) * 5, 0.5, i * 0.25, 0.6); }, 250); } if (k === 're') A.rebuild(); if (k === 'send') say(await toLocal({ kind: 'audio', ua: navigator.userAgent, page: location.pathname + location.search, date: new Date().toISOString(), peakMax: top, move: moves(), ...A.diagnostics() }) ? 'Збережено на комп\'ютері з грою' : 'Сервера заміру немає: зроби знімок екрана'); };
  setInterval(() => { const q = A.diagnostics(); top = Math.max(top, q.peak); const { log, ...r } = q; pre.textContent = Object.entries(moves()).map(([k, v]) => `${k}: ${v}`).join('\n') + `\n— звук\nпік найбільший: ${top}\n` + Object.entries(r).map(([k, v]) => `${k}: ${v}`).join('\n') + '\n— журнал\n' + log.slice(-12).join('\n'); }, 400); document.body.append(d);
}
