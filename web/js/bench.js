// Замір швидкості на будь-якому пристрої: відкрий гру з ?bench. Прогрес гравця не змінюється.
// Міряємо час між кадрами під час справжньої гри: медіана, P95, P99 і частка довгих кадрів. Середнє приховує ривки, тому воно лише довідкове.
import { LEVEL as NAME, device, exporter, refresh, stats, table, toLocal } from './report.js';
const L = window.__lumi, Q = new URLSearchParams(location.search), wait = (ms) => new Promise((r) => setTimeout(r, ms));
Storage.prototype.setItem = () => {}; Storage.prototype.removeItem = () => {};
const key = (t, c) => dispatchEvent(new KeyboardEvent(t, { code: c, key: c, bubbles: true }));
const box = document.createElement('div'); box.style.cssText = 'position:fixed;inset:0 0 auto 0;z-index:99;max-height:100%;overflow:auto;padding:14px 16px;background:#14122be6;color:#fff;font:15px/1.45 system-ui,sans-serif'; document.body.append(box);
const say = (h) => { box.innerHTML = h; };
/** Записує кадри sec секунд; tick викликається щокадру. */
async function frames(sec, tick) {
  const a = []; await new Promise((ok) => { let last = 0, end = 0; const f = (n) => { if (!end) end = n + sec * 1000; else a.push(n - last); last = n; tick?.(); n < end ? requestAnimationFrame(f) : ok(); }; requestAnimationFrame(f); });
  return { ...stats(a), tris: L.info().triangles, calls: L.info().calls };
}
const SCENES = {
  'біг долиною': async (s) => { L.tp(1, 50); L.cam(Math.PI, 0.16, 6.4); await wait(700); key('keydown', 'KeyW'); const r = await frames(s); key('keyup', 'KeyW'); return r; },
  'трава й озеро': async (s) => { L.tp(-20, 24); L.cam(Math.PI + 0.75, 0.2, 7); await wait(700); return frames(s, () => { L.rig.yaw += 0.004; }); },
  'політ': async (s) => { Object.assign(L.s.P, { x: 6, z: 56, y: 24, vx: 0, vy: 0, vz: -8, grounded: false, gliding: true, airT: 1, yaw: Math.PI }); L.cam(Math.PI, 0.25, 6); key('keydown', 'Space'); key('keydown', 'KeyW'); await wait(500); const r = await frames(s); key('keyup', 'KeyW'); key('keyup', 'Space'); return r; },
};
async function main() {
  L.hold(true); await wait(800); const hz = await refresh(), sec = +(Q.get('sec') ?? 4), levels = (Q.get('q') ?? 'low,medium,high').split(',').filter((l) => NAME[l]), rows = [];
  L.begin(); L.hold(true); L.run(5); const S = L.s.S; S.stones = [0, 1, 2]; [0, 1, 2].forEach((i) => Object.assign(L.s.rest[i], { r: 39, to: 40 })); L.run(12); L.hold(false); // живий денний світ: найважчий стан
  let hidden = false; addEventListener('visibilitychange', () => { hidden ||= document.hidden; });
  for (const q of levels) { L.setQuality(q); say(`Заміряю: ${NAME[q].toLowerCase()} якість. Не торкайся екрана й не перемикай вкладку…`); await wait(1500); for (const k in SCENES) rows.push({ q, scene: k, ...(await SCENES[k](sec)) }); }
  L.hold(true); const R = { ...device(document.getElementById('view').getContext('webgl2')), hz, hidden, rows }; window.__bench = R;
  say(`<b>Час кадру, мс</b> (60 к/с — це 16,7; що менше, то краще)${hidden ? '<br><b style="color:#ffb27a">Вкладку ховали: повтори замір.</b>' : ''}${table(rows)}<small></small>`); box.querySelector('small').textContent = `${R.gpu || 'відеокарта не названа'} · екран ${hz} Гц · ${innerWidth}×${innerHeight}`; exporter(R, box); if (await toLocal(R)) box.append('Звіт збережено на комп\'ютері з грою.');
}
main().catch((e) => { say('Замір не вдався: ' + e.message); window.__bench = { error: String(e) }; toLocal(window.__bench); });
