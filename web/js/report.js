// Звіт заміру: дані пристрою, таблиця, збереження у JSON. Спільний для гри (?bench) і контрольної ділянки (lab.html?bench).
// Звіт лишається на пристрої, доки людина сама його не збереже чи не надішле.
export const LEVEL = { low: 'Низька', medium: 'Середня', high: 'Висока', mobile: 'Телефон', auto: 'Авто' };
export function gpuName(gl) { const e = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); }
/** Статистика кадрів: медіана, P95, P99, частка довгих. */
export function stats(ms) { const s = [...ms].sort((x, y) => x - y), n = s.length, at = (k) => +(s[Math.min(n - 1, Math.floor(n * k))] ?? 0).toFixed(1), pc = (v) => +(100 * s.filter((x) => x > v).length / Math.max(1, n)).toFixed(1); return { n, p50: at(0.5), p95: at(0.95), p99: at(0.99), avg: +(s.reduce((x, y) => x + y, 0) / Math.max(1, n)).toFixed(1), max: at(1), over17: pc(18.5), over33: pc(35) }; }
export function device(gl) { const c = gl.canvas; return { ua: navigator.userAgent, gpu: gpuName(gl), screen: [innerWidth, innerHeight, devicePixelRatio], canvas: [c.width, c.height], cores: navigator.hardwareConcurrency ?? null, memory: navigator.deviceMemory ?? null, touch: matchMedia('(pointer: coarse)').matches, host: location.host, page: location.pathname + location.search, date: new Date().toISOString() }; }
/** Частота екрана: найшвидші кадри порожньої сторінки. Без неї 60 к/с на екрані 120 Гц легко прочитати хибно. */
export async function refresh() { const a = []; await new Promise((ok) => { let l = 0; const f = (n) => { if (l) a.push(n - l); l = n; a.length < 60 ? requestAnimationFrame(f) : ok(); }; requestAnimationFrame(f); }); return Math.round(1000 / a.sort((x, y) => x - y)[12]); }
const css = 'font:700 15px system-ui,sans-serif;min-height:44px;padding:8px 16px;margin:0 8px 8px 0;border:0;border-radius:22px;background:#e9dcff;color:#2b1d4d;cursor:pointer';
/** Кнопки збереження. Назву пристрою вписує людина: браузер на iPhone її приховує. */
export function exporter(R, box) {
  const f = document.createElement('div'), name = () => `lumi-${(R.device || 'device').toLowerCase().replace(/[^\p{L}\d]+/gu, '-')}-${R.date.slice(0, 16).replace(/\D/g, '')}.json`, text = () => JSON.stringify(R, null, 1); f.style.margin = '10px 0';
  f.innerHTML = `<label style="display:block;margin-bottom:10px">Назва пристрою (наприклад, iPhone 13 Pro)<br><input style="font:16px system-ui,sans-serif;min-height:44px;width:min(320px,100%);box-sizing:border-box;padding:6px 12px;margin-top:4px;border-radius:10px;border:1px solid #cbb9f0"></label>${navigator.canShare ? `<button data-k="share" style="${css}">Надіслати звіт</button>` : ''}<button data-k="save" style="${css}">Завантажити JSON</button><button data-k="copy" style="${css}">Скопіювати</button><span role="status"></span>`;
  const say = (s) => { f.querySelector('span').textContent = s; }; f.querySelector('input').oninput = (e) => { R.device = e.target.value.trim(); };
  f.onclick = async (e) => { const k = e.target.dataset.k; if (!k) return; const file = new File([text()], name(), { type: 'application/json' }); try {
    if (k === 'copy') { await navigator.clipboard.writeText(text()); say('Скопійовано'); }
    if (k === 'share') { const d = { files: [file] }; await navigator.share(navigator.canShare(d) ? d : { title: file.name, text: text() }); say('Надіслано'); }
    if (k === 'save') { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); say('Збережено'); }
  } catch (x) { if (x.name !== 'AbortError') say('Не вдалося. Спробуй іншу кнопку.'); } }; box.append(f);
}
export const table = (rows) => { const cell = (v, bad) => `<td style="padding:3px 12px 3px 0;color:${bad ? '#ffb27a' : 'inherit'}">${v}</td>`; return `<div style="overflow-x:auto"><table style="margin:8px 0;white-space:nowrap;font-variant-numeric:tabular-nums"><tr style="text-align:left"><th>Якість<th>Сцена<th>Медіана<th>P95<th>P99<th>Кадрів понад 35 мс</tr>${rows.map((r) => `<tr>${cell(LEVEL[r.q])}${cell(r.scene)}${cell(r.p50, r.p50 > 18.5)}${cell(r.p95, r.p95 > 18.5)}${cell(r.p99, r.p99 > 35)}${cell(r.over33 + ' %', r.over33 > 1)}</tr>`).join('')}</table></div>`; };
/** Локальний сервер заміру (tools/device-check.py) забирає звіт сам; на інших сайтах запит не надсилається. */
export async function toLocal(R) { if (!/^(127\.|localhost|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname)) return false; return fetch('/report', { method: 'POST', body: JSON.stringify(R) }).then((r) => r.ok, () => false); }
