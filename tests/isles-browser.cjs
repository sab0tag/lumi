// NODE_PATH pointing to Playwright, node tests/isles-browser.cjs
const { chromium } = require('playwright'),
  fs = require('node:fs'),
  assert = require('node:assert/strict');
(async () => {
  const dir = fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'isles-')) + '/';
  console.log(dir);
  const server = await (await import('../tools/chrome.js')).serve();
  const url = server.url,
    map = url + 'map.html?m=isles',
    book = url + 'memories.html?place=isles';
  let c;
  const launch = (mode, offline = false) =>
    chromium.launchPersistentContext(dir + mode + '-profile', {
      offline,
      viewport: { width: 960, height: 600 },
      args: [process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader'],
    });
  try {
    for (const mode of ['full', 'story', 'legacy']) {
      c = await launch(mode);
      const p = c.pages()[0];
      const log = (...a) => {
        console.log(...a);
        fs.appendFileSync(dir + mode + '.txt', a.join(' ') + '\n');
      };
      fs.writeFileSync(dir + mode + '.txt', '');
      p.on('console', (m) => {
        if (m.type() === 'error') console.log(m.text().slice(0, 400));
      });
      p.on('pageerror', (e) => console.log('ERROR', e.message));
      const shot = async (name) => {
        await p.screenshot({ path: dir + name + '.jpg', quality: 84 });
      };
      await p.goto(book);
      await p.evaluate((legacy) => {
        localStorage['lumi.quality'] = 'low';
        const set = (k, v) => localStorage.setItem('lumi.' + k + '.v1', JSON.stringify(v));
        set('lake.nest', [30, 30]);
        set('lake', { v: 1, got: [1, 1, 1], done: true });
        set('village', { v: 1, lit: [true, true, true, true] });
        set('forest', { v: 1, k: [3, 4, 5, 6] });
        if (legacy)
          set('isles', { v: 1, arch: true, mills: [true, true, true], visits: 2, rings: [true, false, true] });
      }, mode === 'legacy');
      const open = async () => {
        await p.goto(map);
        console.log(p.url());
        await p.waitForFunction(() => window.__lumi, null, { timeout: 120000 });
        await p.evaluate(() => {
          __lumi.hold(true);
          document.querySelector('#go').click();
          __lumi.run(0.1);
          __lumi.draw(2);
        });
      };
      await open();
      await p.evaluate(async () => {
        if (!(await (await import('./js/offline.js')).ready)) throw Error('offline');
        await __lumi.X.persist();
      });
      const pause = () => p.evaluate(() => document.querySelector('#menu').click());
      const onward = async (page) => {
        const next = page.locator('#onward');
        assert.match(await next.innerText(), /Далі: Країна/);
        await next.click();
        await page.waitForURL('**/map.html?m=night');
        await page.waitForFunction(() => window.__lumi?.on);
        log('night', mode, await page.evaluate(() => (navigator.onLine ? 'online' : 'offline')));
        await page.screenshot({ path: dir + mode + '-night.jpg', quality: 84 });
      };
      const state = () => p.evaluate(() => JSON.parse(JSON.parse(localStorage['lumi.isles.v2']).raw));
      if (mode === 'full') await shot('start');
      if (mode === 'legacy') {
        await pause();
        await onward(p);
        await open();
        await pause();
        const prior = await state();
        assert.deepEqual(prior.rings, [true, false, true]);
        assert(prior.arch && prior.mills.every(Boolean) && !prior.full && !prior.feathers.some(Boolean));
        log('legacy', JSON.stringify(prior));
        await shot('legacy');
        await p.evaluate(() => {
          window.orig = Storage.prototype.setItem;
          Storage.prototype.setItem = () => {
            throw new DOMException('quota', 'QuotaExceededError');
          };
          document.querySelector('#back').click();
        });
      }
      await p.exposeFunction('capture', () => shot('memory'));
      const result = await p.evaluate(async (mode) => {
        const L = __lumi,
          { P, G, W, rig } = L,
          keys = new Set(),
          log = [];
        const key = (code, on) => {
          if (keys.has(code) === on) return;
          on ? keys.add(code) : keys.delete(code);
          window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code }));
        };
        const clear = () => {
          for (const k of keys) key(k, false);
        };
        let captured = false,
          wait = 0,
          last = '',
          n = 0;
        const status = () =>
          [G.mills, +G.done, G.S.feathers.filter(Boolean).length, G.S.memories.filter(Boolean).length, +G.S.full].join(
            ' ',
          );
        const record = () => {
          last = status();
          log.push([n, ...[P.x, P.y, P.z].map((x) => x.toFixed(1)), last].join(' '));
        };
        record();
        function move(q, walk = false) {
          const a = Math.atan2(q.x - P.x, q.z - P.z),
            d = W.D(P.x, P.z, q),
            r = (Math.round(((a - rig.yaw) * 4) / Math.PI) * Math.PI) / 4;
          const stop = q.kind === 'draft' && d < 0.6;
          for (const [k, v] of Object.entries({
            KeyW: Math.cos(r),
            KeyS: -Math.cos(r),
            KeyA: Math.sin(r),
            KeyD: -Math.sin(r),
          }))
            key(k, !stop && v > 0.4);
          const brink = !Number.isFinite(W.groundAt(P.x + Math.sin(a) * 2.5, P.z + Math.cos(a) * 2.5, P.y + 1).h);
          let jump = P.grounded && !walk && (brink || (q.kind === 'draft' && d < 3)) && n % 20 === 0;
          if (!P.grounded && P.vy < -1 && !P.inDraft && P.beats && n > wait && q.y > P.y - d / 6 && q.kind !== 'dive') {
            jump = true;
            wait = n + 30;
          }
          if (jump) key('Space', false);
          key('Space', jump || (!walk && (!P.grounded || (q.kind === 'draft' && d < 4))));
          key('ShiftLeft', q.kind === 'dive' && P.y > 16);
          L.run(1 / 60);
          n++;
          if (status() !== last) record();
        }
        const targets = [...W.FEATHERS, ...W.MEMORIES];
        for (; n < 18000 && L.on && !G.ended;) {
          const island = W.isleAt(P.x, P.z);
          const missing = targets.filter(
            (q, i) => !(i < 24 ? G.S.feathers[i] : G.S.memories[i - 24]) && island === W.isleAt(q.x, q.z),
          );
          const walk =
            mode !== 'story' &&
            missing.length &&
            (P.grounded || (island !== W.STEP && G.mills >= W.ISLES.indexOf(island) && P.y < island.y + 15));
          const q = walk ? missing.sort((a, b) => W.D(P.x, P.z, a) - W.D(P.x, P.z, b))[0] : (G.guide(P) ?? W.HOME);
          move(q, walk);
          if (mode === 'full' && !captured && G.S.memories[0]) {
            captured = true;
            L.draw(5);
            await window.capture();
          }
          if (mode === 'legacy' && G.S.feathers.some(Boolean)) break;
          if (n % 1200 === 0) record();
        }
        clear();
        if (G.ended) L.run(8);
        L.draw(3);
        record();
        return { log, ended: G.ended, full: G.S.full, on: L.on };
      }, mode);
      if (mode !== 'legacy') assert(await p.evaluate(() => __lumi.X.persist()));
      log('frame x y z mills arch feathers memories full');
      result.log.forEach((x) => log(x));
      await shot(mode === 'legacy' ? 'quota' : mode);
      if (mode === 'legacy') {
        await pause();
        await p.evaluate(() => {
          const b = document.querySelector('#again');
          b.click();
          b.click();
        });
        await p.waitForFunction(() => !again.disabled);
        log(await p.innerText('#pP'));
        assert((await state()).arch);
        assert(!(await state()).feathers.includes(1));
        assert.match(await p.innerText('#pP'), /Не вдалося/);
        await p.evaluate(() => {
          Storage.prototype.setItem = window.orig;
          document.querySelector('#back').click();
          __lumi.run(9);
        });
        await p.waitForFunction(() => JSON.parse(JSON.parse(localStorage['lumi.isles.v2']).raw).feathers.includes(1));
        log('retry', JSON.stringify(await state()));
        assert((await state()).feathers.includes(1));
        await c.close();
        continue;
      }
      assert(result.ended && !result.on);
      assert((await state()).arch && (await state()).mills.every(Boolean));
      const s = await state();
      assert.equal(s.feathers.filter(Boolean).length, mode === 'full' ? 24 : 0);
      assert.equal(s.memories.filter(Boolean).length, mode === 'full' ? 3 : 0);
      assert.equal(s.full, mode === 'full');
      if (mode === 'full') {
        await onward(p);
        await open();
        await pause();
        await shot('reload');
        log('reload', JSON.stringify(await state()));
        await p.goto(book);
        assert((await p.innerText('#places')).includes('Вузлик'));
        await shot('book');
        log(await p.innerText('#places'));
        await p.evaluate(() => (sessionStorage['lumi.guest.v1'] = '1'));
        await p.reload();
        await shot('guest');
        assert(!(await p.innerText('#places')).includes('Вузлик'));
        await p.goto(map, { waitUntil: 'commit' });
        await p.waitForURL('**/index.html', { waitUntil: 'commit' });
        log('guest', new URL(p.url()).pathname);
        await p.goto(url + 'map.html?m=night&from=isles', { waitUntil: 'commit' });
        await p.waitForURL('**/index.html', { waitUntil: 'commit' });
        await p.evaluate(() => sessionStorage.removeItem('lumi.guest.v1'));
        await open();
        await pause();
        await p.evaluate(() => {
          const b = document.querySelector('#again');
          b.click();
          b.click();
          __lumi.run(0.2);
          __lumi.draw(2);
        });
        await p.waitForFunction(() => !again.disabled);
        await shot('replay');
        assert.deepEqual(await p.evaluate(async () => (await import('./js/save.js')).loadLakeNest()), [30, 30]);
        log('replay', JSON.stringify(await p.evaluate(() => ({ ...localStorage }))));
        assert(!(await state())?.arch);
      }
      await c.close();
      if (mode === 'story') {
        c = await launch(mode, true);
        const cold = c.pages()[0];
        assert((await cold.goto(map)).fromServiceWorker());
        await cold.waitForFunction(() => window.__lumi, null, { timeout: 120000 });
        assert(await cold.evaluate(() => __lumi.G.done && !navigator.onLine));
        await cold.evaluate(() => {
          go.click();
          menu.click();
        });
        await onward(cold);
        assert(await cold.evaluate(() => !navigator.onLine));
        console.log('cold offline OK');
        await c.close();
      }
    }
  } finally {
    await c?.close();
    server.close();
  }
})();
