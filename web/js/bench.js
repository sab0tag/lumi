// Замір швидкості на будь-якому пристрої: відкрий гру з ?bench. Прогрес гравця не змінюється.
// Міряємо час між кадрами під час справжньої гри: медіана, P95, P99 і частка довгих кадрів. Середнє приховує ривки, тому воно лише довідкове.
const L = window.__lumi, Q = new URLSearchParams(location.search), wait = (ms) => new Promise((r) => setTimeout(r, ms));
Storage.prototype.setItem = () => {}; Storage.prototype.removeItem = () => {};
const key = (t, c) => dispatchEvent(new KeyboardEvent(t, { code: c, key: c, bubbles: true })), NAME = { low: 'Низька', medium: 'Середня', high: 'Висока' };
const box = document.createElement('div'); box.style.cssText = 'position:fixed;inset:0 0 auto 0;z-index:99;max-height:100%;overflow:auto;padding:14px 16px;background:#14122be6;color:#fff;font:15px/1.45 system-ui,sans-serif'; document.body.append(box);
const say = (h) => { box.innerHTML = h; };
/** Записує кадри sec секунд; tick викликається щокадру. */
async function frames(sec, tick) {
  const a = []; await new Promise((ok) => { let last = 0, end = 0; const f = (n) => { if (!end) end = n + sec * 1000; else a.push(n - last); last = n; tick?.(); n < end ? requestAnimationFrame(f) : ok(); }; requestAnimationFrame(f); });
  const s = [...a].sort((x, y) => x - y), at = (k) => +s[Math.min(s.length - 1, Math.floor(s.length * k))].toFixed(1);
  return { n: a.length, p50: at(0.5), p95: at(0.95), p99: at(0.99), avg: +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(1), max: at(1), over17: +(100 * a.filter((v) => v > 18.5).length / a.length).toFixed(1), over33: +(100 * a.filter((v) => v > 35).length / a.length).toFixed(1), tris: L.info().triangles, calls: L.info().calls };
}
const SCENES = {
  'біг долиною': async (s) => { L.tp(1, 50); L.cam(Math.PI, 0.16, 6.4); await wait(700); key('keydown', 'KeyW'); const r = await frames(s); key('keyup', 'KeyW'); return r; },
  'трава й озеро': async (s) => { L.tp(-20, 24); L.cam(Math.PI + 0.75, 0.2, 7); await wait(700); return frames(s, () => { L.rig.yaw += 0.004; }); },
  'політ': async (s) => { Object.assign(L.s.P, { x: 6, z: 56, y: 24, vx: 0, vy: 0, vz: -8, grounded: false, gliding: true, airT: 1, yaw: Math.PI }); L.cam(Math.PI, 0.25, 6); key('keydown', 'Space'); key('keydown', 'KeyW'); await wait(500); const r = await frames(s); key('keyup', 'KeyW'); key('keyup', 'Space'); return r; },
};
async function main() {
  const sec = +(Q.get('sec') ?? 4), levels = (Q.get('q') ?? 'low,medium,high').split(',').filter((l) => NAME[l]), rows = [];
  L.begin(); L.hold(true); L.run(5); const S = L.s.S; S.stones = [0, 1, 2]; [0, 1, 2].forEach((i) => Object.assign(L.s.rest[i], { r: 39, to: 40 })); L.run(12); L.hold(false); // живий денний світ: найважчий стан
  let hidden = false; addEventListener('visibilitychange', () => { hidden ||= document.hidden; });
  for (const q of levels) { L.setQuality(q); say(`Заміряю: ${NAME[q].toLowerCase()} якість. Не торкайся екрана й не перемикай вкладку…`); await wait(1500); for (const k in SCENES) rows.push({ q, scene: k, ...(await SCENES[k](sec)) }); }
  L.hold(true); const c = document.getElementById('view'), R = { ua: navigator.userAgent, gpu: L.gpu, screen: [innerWidth, innerHeight, devicePixelRatio], canvas: [c.width, c.height], cores: navigator.hardwareConcurrency, hidden, date: new Date().toISOString(), rows };
  const cell = (v, bad) => `<td style="padding:3px 12px 3px 0;color:${bad ? '#ffb27a' : 'inherit'}">${v}</td>`;
  say(`<b>Час кадру, мс</b> (60 к/с — це 16,7; що менше, то краще)${hidden ? '<br><b style="color:#ffb27a">Вкладку ховали: повтори замір.</b>' : ''}<table style="margin:8px 0;font-variant-numeric:tabular-nums"><tr style="text-align:left"><th>Якість<th>Сцена<th>Медіана<th>P95<th>P99<th>Кадрів довших за 35 мс</tr>${rows.map((r) => `<tr>${cell(NAME[r.q])}${cell(r.scene)}${cell(r.p50, r.p50 > 18.5)}${cell(r.p95, r.p95 > 18.5)}${cell(r.p99, r.p99 > 35)}${cell(r.over33 + ' %', r.over33 > 1)}</tr>`).join('')}</table><small></small>`);
  box.querySelector('small').textContent = `${R.gpu || 'відеокарта не названа'} · ${innerWidth}×${innerHeight} · ${R.ua}`;
  const sent = await fetch('/report', { method: 'POST', body: JSON.stringify(R) }).then((r) => r.ok, () => false); if (sent) box.append(' Звіт збережено на комп\'ютері з грою.'); window.__bench = R;
}
main().catch((e) => { say('Замір не вдався: ' + e.message); window.__bench = { error: String(e) }; fetch('/report', { method: 'POST', body: JSON.stringify(window.__bench) }).catch(() => {}); });
