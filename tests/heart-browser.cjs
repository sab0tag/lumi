const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const out = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'heart-'));
const url = 'https://lumi.test/';
(async () => {
  console.log(out);
  const legacy = process.argv.includes('--legacy');
  const mobile = process.argv.includes('--touch');
  const launch = (offline) =>
    chromium.launchPersistentContext(path.join(out, 'profile'), {
      executablePath: process.env.CHROME,
      args: [process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader'],
      offline,
      viewport: mobile ? { width: 360, height: 640 } : { width: 960, height: 600 },
      isMobile: mobile,
      hasTouch: mobile,
    });
  let c = await launch(false);
  try {
    console.log(c.browser().version());
    await c.route('**/*', (r) => {
      const u = new URL(r.request().url());
      const file = path.join(__dirname, '../web', u.pathname);
      return u.origin + '/' === url && fs.existsSync(file) ? r.fulfill({ path: file }) : r.abort();
    });
    let p = c.pages()[0];
    p.setDefaultTimeout(18000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') console.log(m.text().slice(0, 250));
    });
    const shot = (name) => p.screenshot({ path: path.join(out, name + '.jpg'), quality: 86 });
    const night = url + 'map.html?m=night';
    const heart = url + 'map.html?m=heart';
    const playing = () => p.waitForFunction(() => window.__lumi?.on);
    const press = (k) => p.keyboard.press(k);
    const choose = async (selector) => {
      const el = p.locator(selector);
      await el.waitFor();
      if (mobile) return el.tap();
      for (let i = 0; i < 25; i++) {
        if (await el.evaluate((e) => document.activeElement === e)) return press('Enter');
        await press('Tab');
      }
      throw Error(selector);
    };
    await p.goto(heart + '&from=night');
    await p.waitForURL('**/atlas.html');
    await p.evaluate(async () => {
      await navigator.serviceWorker.register('sw.js');
      await navigator.serviceWorker.ready;
    });
    await p.waitForFunction(() => !!navigator.serviceWorker.controller);
    assert.equal(await p.evaluate(() => localStorage['lumi.heart.v2']), undefined);
    await p.evaluate(
      async ({ legacy, mobile }) => {
        localStorage.setItem(
          'lumi.isles.v1',
          JSON.stringify({ v: 1, arch: true, mills: [true, true, true], visits: 1 }),
        );
        if (legacy || mobile) {
          const S = await import('./js/save.js');
          const { nightState } = await import('./js/night.js');
          await S.storeMap(
            'night',
            { v: 1, stage: 7, visits: 1, ...(mobile ? { stars: Array(24).fill(1), memories: [1, 1, 1] } : {}) },
            S.loadMap('night', nightState),
          );
        }
        sessionStorage.setItem('lumi.guest.v1', '1');
      },
      { legacy, mobile },
    );
    await p.goto(heart + '&from=atlas');
    await p.waitForURL('**/index.html*');
    assert.equal(await p.evaluate(() => localStorage['lumi.heart.v2']), undefined);
    console.log('locked + guest: no heart snapshot');
    await p.evaluate(() => sessionStorage.removeItem('lumi.guest.v1'));
    await p.goto(night + '&from=isles');
    await playing();
    if (legacy || mobile) await choose('#menu');
    else {
      for (let i = 3; i < 7; i++) {
        await p.keyboard.down('w');
        await p.waitForFunction(() => __lumi.G.near(__lumi.P) && __lumi.G.S.stage >= 3);
        await p.keyboard.up('w');
        await press('e');
        await p.waitForFunction((i) => __lumi.G.S.stage === i + 1, i);
      }
      await p.waitForFunction(() => !__lumi.on);
    }
    console.log('night', await p.evaluate(() => __lumi.G.report()));
    await shot('night');
    await choose('#onward');
    await p.waitForURL('**/map.html?m=heart');
    await playing();
    assert.ok(await p.evaluate(() => !!navigator.serviceWorker.controller));
    await shot('start');
    const session = await c.newCDPSession(p);
    const touch = (type, a) =>
      session.send('Input.dispatchTouchEvent', {
        type,
        touchPoints:
          type === 'touchEnd'
            ? []
            : [{ x: 65 - (a == null ? 0 : 55 * Math.sin(a)), y: 460 - (a == null ? 0 : 55 * Math.cos(a)) }],
      });
    for (let i = 0; i < 7; i++) {
      for (let attempt = 0; attempt < 4; attempt++) {
        const held = new Set();
        if (mobile) await touch('touchStart');
        for (let n = 0; n < 220; n++) {
          const a = await p.evaluate(() => {
            const { G, P, rig } = __lumi;
            return Math.hypot(G.goal.x - P.x, G.goal.z - P.z) < 1.9
              ? null
              : Math.atan2(G.goal.x - P.x, G.goal.z - P.z) - rig.yaw;
          });
          if (a === null) break;
          if (mobile) await touch('touchMove', a);
          else {
            const keys =
              (Math.cos(a) > 0.38 ? 'w' : Math.cos(a) < -0.38 ? 's' : '') +
              (Math.sin(a) > 0.38 ? 'a' : Math.sin(a) < -0.38 ? 'd' : '');
            for (const k of held)
              if (!keys.includes(k)) {
                await p.keyboard.up(k);
                held.delete(k);
              }
            for (const k of keys)
              if (!held.has(k)) {
                await p.keyboard.down(k);
                held.add(k);
              }
          }
          await p.waitForTimeout(60);
          assert.ok(n < 219);
        }
        if (mobile) await touch('touchEnd');
        for (const k of held) await p.keyboard.up(k);
        await p.waitForTimeout(350);
        if (await p.evaluate(() => __lumi.G.near(__lumi.P))) break;
      }
      await p.locator('#act').waitFor();
      console.log(i, await p.locator('#goal').textContent());
      if (i === 3 || i === 6) await shot('voice' + i);
      if (i === 6 && legacy)
        await p.evaluate(() => {
          const set = Storage.prototype.setItem;
          window.restore = () => (Storage.prototype.setItem = set);
          Storage.prototype.setItem = function (k, v) {
            if (k === 'lumi.heart.v2') throw Error('quota');
            return set.call(this, k, v);
          };
        });
      if (mobile) await choose('#act');
      else await press('e');
      await p.waitForFunction((i) => __lumi.G.S.stage === i + 1, i);
    }
    await p.waitForTimeout(1200);
    await shot('song');
    if (legacy) {
      console.log('quota', await p.locator('#say').textContent());
      assert.equal(await p.evaluate(() => JSON.parse(JSON.parse(localStorage['lumi.heart.v2']).raw).stage), 6);
      await p.evaluate(() => restore());
    }
    await p.waitForFunction(() => !__lumi.on);
    await p.waitForFunction(() => JSON.parse(JSON.parse(localStorage['lumi.heart.v2']).raw).stage === 7);
    assert.equal(await p.locator('#pT').textContent(), 'Кінець Книги I');
    assert.ok(await p.locator('#onward').isHidden());
    await shot('end');
    await choose('#back');
    await playing();
    if (mobile) await choose('#act');
    else await press('e');
    await p.waitForFunction(() => !__lumi.on);
    assert.equal(await p.locator('#pT').textContent(), 'Кінець Книги I');
    console.log('replayed song');
    const savedNight = await p.evaluate(() => localStorage['lumi.night.v2']);
    await choose('#world');
    await p.waitForSelector('li.done [data-id=heart]');
    await shot('atlas');
    await c.close();
    c = await launch(true);
    p = c.pages()[0];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(url + 'memories.html?place=heart');
    await p.getByText('Фінал Книги I').waitFor();
    assert.ok(await p.evaluate(() => !navigator.onLine && !!navigator.serviceWorker.controller));
    await shot('book');
    await p.goto(url + 'atlas.html');
    await choose('[data-id=heart]');
    await playing();
    assert.ok(await p.evaluate(() => __lumi.G.done));
    await choose('#menu');
    await choose('#home');
    await p.waitForURL('**/index.html*');
    await p.goto(heart);
    await choose('#go:not(:disabled)');
    await playing();
    await p.reload();
    await choose('#go:not(:disabled)');
    await playing();
    assert.ok(await p.evaluate(() => __lumi.G.done));
    await choose('#menu');
    const stale = p;
    if (legacy) {
      await p.waitForFunction(
        () => JSON.parse(JSON.parse(localStorage['lumi.heart.v2']).raw).visits === __lumi.G.S.visits,
      );
      p = await c.newPage();
      p.on('pageerror', (e) => errors.push(e.message));
      await p.goto(heart + '&from=atlas');
      await playing();
      await choose('#menu');
      await stale.locator('#save-conflict').waitFor();
      await shot('second');
    }
    await choose('#again');
    await choose('#again');
    if (legacy) {
      await stale.close();
      console.log('second tab reset, stale page closed');
    }
    await p.waitForFunction(() => __lumi.on && JSON.parse(JSON.parse(localStorage['lumi.heart.v2']).raw).stage === 0);
    assert.equal(await p.evaluate(() => JSON.parse(JSON.parse(localStorage['lumi.night.v2']).raw).stage), 7);
    assert.equal(await p.evaluate(() => localStorage['lumi.night.v2']), savedNight);
    console.log('cold offline SW book / atlas / valley / reload / reset OK', errors);
    assert.deepEqual(errors, []);
  } finally {
    await c.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
