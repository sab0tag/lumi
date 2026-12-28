import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';

const chrome = process.env.CHROME || (process.platform === 'darwin'
  ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  : '/usr/bin/google-chrome');

test('Гуляти безкоштовно: один дотик з порожнім слотом, жодного кадру титулу', {
  skip: !process.env.CI && !existsSync(chrome) && !process.env.CHROME && 'Потрібен Chrome або CHROME',
  timeout: 120000,
}, async (t) => {
  process.env.CHROME = chrome;
  const { launch, serve } = await import('../tools/chrome.js');
  const server = await serve();
  t.after(() => server.close());
  const browser = await launch();
  t.after(() => browser.close());
  const page = await browser.page(server.url + 'site.html', {
    w: 390, h: 844, touch: true,
    init: `
      if (location.pathname === '/index.html') {
        window.framesSeen = 0;
        window.titleSeen = false;
        requestAnimationFrame(function observe() {
          ++window.framesSeen;
          const title = document.getElementById('title');
          if (title?.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
            window.titleSeen = true;
          }
          requestAnimationFrame(observe);
        });
      }
    `,
  });
  await page.until('document.readyState === "complete" && document.getElementById("guest")?.onclick');
  assert.equal(await page.eval('return localStorage.getItem("lumi.walk.v1")'), null);
  const point = await page.eval(`
    await document.fonts.ready;
    const r = document.getElementById('guest').getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  `);
  await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
  await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.until('window.framesSeen > 1 && (window.titleSeen || document.body?.classList.contains("playing"))', 90000);
  assert.equal(await page.eval('return window.titleSeen'), false);
  await page.until('!document.documentElement.classList.contains("walkentry") && document.body.classList.contains("walk")');
  assert.equal(await page.eval(`
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return window.titleSeen;
  `), false);
  await page.until('localStorage.getItem("lumi.walk.v2") !== null');
  assert.ok(await page.eval('return (await import("./js/save.js")).load("walk").visits > 0'));
  assert.equal(await page.eval('return localStorage.getItem("lumi.v2")'), null);
  assert.equal(await page.eval('return localStorage.getItem("lumi.v1")'), null);
});
