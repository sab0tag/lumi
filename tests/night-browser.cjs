const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const out = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'night-'));
const url = 'https://lumi.test/';
(async () => {
  console.log(out);
  const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-angle=metal'] });
  try {
    console.log(browser.version());
    const mobile = process.argv.includes('--touch');
    const c = await browser.newContext(
      mobile
        ? { viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true }
        : { viewport: { width: 960, height: 600 } },
    );
    await c.route('**/*', (r) => {
      const u = new URL(r.request().url());
      const file = path.join(__dirname, '../web', u.pathname);
      return u.origin + '/' === url && fs.existsSync(file) ? r.fulfill({ path: file }) : r.abort();
    });
    const p = await c.newPage();
    p.setDefaultTimeout(18000);
    p.on('pageerror', (e) => console.error(e));
    p.on('console', (m) => {
      if (m.type() === 'error') console.log(m.text().slice(0, 250));
    });
    const shot = (name) => p.screenshot({ path: path.join(out, name + '.jpg'), quality: 86 });
    const night = url + 'map.html?m=night';
    await p.goto(night + '&from=isles');
    await p.waitForURL('**/atlas.html');
    assert.equal(await p.evaluate(() => localStorage.getItem('lumi.night.v2')), null);
    await p.evaluate(() =>
      localStorage.setItem('lumi.isles.v1', JSON.stringify({ v: 1, arch: true, mills: [true, true, true], visits: 1 })),
    );
    await p.evaluate(() => sessionStorage.setItem('lumi.guest.v1', '1'));
    await p.goto(night + '&from=atlas');
    await p.waitForURL('**/index.html*');
    assert.equal(await p.evaluate(() => localStorage.getItem('lumi.night.v2')), null);
    await p.evaluate(() => sessionStorage.removeItem('lumi.guest.v1'));
    await p.goto(url + 'atlas.html');
    await p.evaluate(async () => {
      await navigator.serviceWorker.register('sw.js');
      await navigator.serviceWorker.ready;
    });
    await p.waitForFunction(() => navigator.serviceWorker.controller !== null);
    if (mobile) {
      await c.unrouteAll();
      await c.setOffline(true);
      await p.locator('[data-id=night]').tap();
      await p.waitForFunction(() => window.__lumi?.on);
      assert.equal(await p.evaluate(() => navigator.onLine), false);
      const session = await c.newCDPSession(p);
      const touch = (type, y) => session.send('Input.dispatchTouchEvent', { type, touchPoints: y ? [{ x: 65, y }] : [] });
      await p.waitForTimeout(800);
      await shot('phone');
      await touch('touchStart', 460);
      await touch('touchMove', 390);
      await p.waitForFunction(() => __lumi.G.S.stage === 3 && __lumi.G.near(__lumi.P));
      await touch('touchEnd');
      await p.waitForTimeout(400);
      await shot('phone-tree');
      await p.locator('#act').tap();
      await p.waitForFunction(() => __lumi.G.S.stage === 4);
      console.log('offline touch', await p.evaluate(() => [__lumi.P.z, __lumi.G.S.stage, navigator.onLine]));
      await p.locator('#menu').tap();
      await p.locator('#again').tap();
      await p.locator('#again').tap();
      await p.waitForFunction(() => __lumi.on && __lumi.G.S.stage === 0);
      await p.locator('#menu').tap();
      await p.locator('#home').tap();
      await p.waitForURL('**/index.html*');
      return;
    }
    await p.goto(url + 'map.html?m=isles&from=atlas');
    await p.waitForFunction(() => window.__lumi?.on);
    await p.keyboard.press('Escape');
    await p.getByText(/Далі: Країна/).click();
    await p.waitForURL('**/map.html?m=night');
    await p.waitForFunction(() => window.__lumi?.on);
    await p.waitForTimeout(800);
    await shot('start');
    for (let i = 3; i < 7; i++) {
      await p.keyboard.down('w');
      await p.waitForFunction(() => __lumi.G.near(__lumi.P) && __lumi.G.S.stage >= 3);
      await p.keyboard.up('w');
      console.log(await p.evaluate(() => [__lumi.G.S.stage, __lumi.P.x, __lumi.P.z, __lumi.ms]));
      await shot('step' + i);
      await p.keyboard.press('e');
      await p.waitForFunction((i) => __lumi.G.S.stage === i + 1, i);
    }
    await p.waitForTimeout(1500);
    await shot('festival');
    await p.waitForFunction(() => !__lumi.on);
    assert.equal(await p.locator('#pT').textContent(), 'Свято тихої ночі');
    await p.locator('#world').click();
    await p.waitForSelector('li.done [data-id=night]');
    await c.unrouteAll();
    await c.setOffline(true);
    await p.locator('[data-id=night]').click();
    await p.waitForFunction(() => window.__lumi?.on && __lumi.G.done);
    console.log('reentry', await p.evaluate(() => __lumi.G.S));
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
