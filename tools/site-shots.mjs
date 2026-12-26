// Знімки сайту-входу одною командою: десктоп 1920x1080 і телефон 390x844, за потреби інші розміри.
// node tools/site-shots.mjs <тека> [адреса] [сторінки...]
// Сервер не піднімає — чекає, що він уже працює (tools/serve.py <порт>), типово на 8125.
import { launch } from './chrome.js';
const [out, base = 'http://127.0.0.1:8125/', ...only] = process.argv.slice(2);
if (!out) { console.error('node tools/site-shots.mjs <тека> [адреса] [сторінки...]'); process.exit(1); }
const PAGES = only.length ? only : ['site.html', 'atlas.html', 'memories.html', 'index.html'];
const SIZES = { desktop: { w: 1920, h: 1080 }, phone: { w: 390, h: 844, touch: true } };
const browser = await launch();
for (const page of PAGES) for (const [name, dim] of Object.entries(SIZES)) {
  const p = await browser.page(base + page, dim);
  await p.until("document.readyState === 'complete'").catch(() => {});
  await new Promise((r) => setTimeout(r, 700));
  const file = `${out}/${page.replace('.html', '')}-${name}.png`;
  await p.shot(file);
  console.log(file, p.errors.length ? 'помилки: ' + p.errors.join(' | ') : 'ок');
  await p.close();
}
await browser.close();
