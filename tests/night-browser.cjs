const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const out = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'night-'));
const url = 'https://lumi.test/';
(async () => {
  console.log(out);
  const full = process.argv.includes('--full');
  const mobile = process.argv.includes('--touch');
  const launch = (offline) => chromium.launchPersistentContext(path.join(out, 'profile'), {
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
    await p.goto(night + '&from=isles');
    await p.waitForURL('**/atlas.html');
    assert.equal(await p.evaluate(() => localStorage.getItem('lumi.night.v2')), null);
    await p.evaluate(() =>
      localStorage.setItem(
        'lumi.isles.v1',
        JSON.stringify({
          v: 1,
          arch: true,
          mills: [true, true, true],
          visits: 1,
        }),
      ),
    );
    await p.evaluate(() => sessionStorage.setItem('lumi.guest.v1', '1'));
    await p.goto(night + '&from=atlas');
    await p.waitForURL('**/index.html*');
    assert.equal(await p.evaluate(() => localStorage.getItem('lumi.night.v2')), null);
    await p.goto(url + 'memories.html?place=night');
    await p.locator('.place.locked').waitFor();
    assert.equal(await p.locator('.mem').count(), 0);
    console.log('locked and guest redirects without night save, guest book locked');
    await p.evaluate(() => sessionStorage.removeItem('lumi.guest.v1'));
    await p.goto(url + 'atlas.html');
    await p.evaluate(async () => {
      await navigator.serviceWorker.register('sw.js');
      await navigator.serviceWorker.ready;
    });
    await p.waitForFunction(() => navigator.serviceWorker.controller !== null);
    const noDebug = () =>
      p.evaluate(() => ({
        nodes: document.querySelectorAll('#lumi-debug, #lumi-debug-btn, #lumi-debug-css').length,
        bus: typeof window.__lumiDebug,
      }));
    // Manual check of the Debug menu: node tests/night-browser.cjs --debug-menu [--touch]
    if (process.argv.includes('--debug-menu')) {
      await p.goto(night + '&from=atlas&debug');
      await p.waitForFunction(() => window.__lumi?.on && window.__lumiDebug);
      const rects = () =>
        p.evaluate(() =>
          Object.fromEntries(
            ['top', 'sound', 'hear', 'menuB'].map((id) => {
              const e = document.getElementById(id);
              const r = e && !e.hidden ? e.getBoundingClientRect() : null;
              return [id, r && [r.left, r.top, r.width, r.height].map(Math.round)];
            }),
          ),
        );
      await p.evaluate(() => window.__lumiDebug.open(false));
      const closed = await rects();
      await p.evaluate(() => window.__lumiDebug.open(true));
      assert.deepEqual(await rects(), closed, 'opening the panel moves HUD boxes');
      assert.equal(await p.locator('#lumi-debug').count(), 1);
      await p.evaluate(() => {
        const b = window.__lumiDebug;
        b.set('body', 2);
        b.set('fog', 0.01);
        b.set('profile', 'low');
        b.set('grid', true);
      });
      assert.deepEqual(
        await p.evaluate(() => Object.keys(window.__lumiDebug.over).sort()),
        ['body', 'fog', 'grid', 'profile'],
      );
      await p.getByRole('button', { name: 'Reset all' }).click();
      assert.deepEqual(await p.evaluate(() => window.__lumiDebug.over), {}, 'Reset all keeps overrides');
      assert.equal(await p.evaluate(() => localStorage.getItem('lumi.debug.preset')), null);
      assert.equal(await p.evaluate(() => __lumi.level !== undefined && !!document.querySelector('#lumi-debug')), true);
      await p.evaluate(() => window.__lumiDebug.set('grid', true));
      await p.waitForTimeout(500);
      await shot('debug-menu-grid');
      await p.evaluate(() => window.__lumiDebug.reset());
      assert.deepEqual(errors, []);
      console.log('debug menu ok');
      return;
    }
    if (mobile) {
      // Reference frames: HUD boxes must not overlap and the picture must not be washed out.
      const refView = async (name, stage, dz, dx = 0) => {
        await p.evaluate(
          ([stage, dz, dx]) => {
            const L = __lumi,
              g = L.W.stops[Math.min(stage, 6)];
            L.G.S.stage = stage;
            if (dz !== null) {
              L.P.x = g.x + dx;
              L.P.z = g.z + dz;
              L.rig.yaw = L.P.yaw = Math.PI;
            }
            L.run(0.6, true);
            L.draw(20);
            L.X.say('Тихо-тихо… Совенята заснули, а долина танцює.', 5);
          },
          [stage, dz, dx],
        );
        await p.waitForTimeout(700);
        const hud = await p.evaluate(() => {
          const snd = document.getElementById('sound');
          if (snd) {
            snd.hidden = false;
            snd.place();
          }
          const box = (id) => {
            const e = document.getElementById(id);
            if (!e || e.hidden || getComputedStyle(e).display === 'none') return null;
            if (id === 'say' && !e.classList.contains('on')) return null;
            const r = e.getBoundingClientRect();
            return { id, l: r.left, t: r.top, r: r.right, b: r.bottom };
          };
          return {
            h: innerHeight,
            w: innerWidth,
            boxes: ['top', 'goal', 'menuB', 'menu', 'hear', 'sound', 'say', 'act', 'jump'].map(box).filter(Boolean),
          };
        });
        for (const a of hud.boxes) {
          assert.ok(a.l >= 0 && a.r <= hud.w && a.t >= 0 && a.b <= hud.h, name + ': ' + a.id + ' outside the screen');
          for (const b of hud.boxes) {
            if (a.id < b.id)
              assert.ok(a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t, `${name}: ${a.id} overlaps ${b.id}`);
          }
        }
        console.log(name, 'sound button', hud.boxes.some((b) => b.id === 'sound') ? 'checked' : 'hidden, not checked');
        const goal = hud.boxes.find((b) => b.id === 'goal');
        assert.ok(goal.b <= hud.h / 3, name + ': quest hint leaves the top third');
        for (const b of hud.boxes.filter((b) => ['say', 'sound'].includes(b.id))) {
          assert.ok(b.id === 'sound' || b.t >= hud.h / 3, name + ': banner covers the top third');
        }
        await shot('ref-' + name);
        const img = fs.readFileSync(path.join(out, 'ref-' + name + '.jpg')).toString('base64');
        const lum = await p.evaluate(async (b64) => {
          const bmp = await createImageBitmap(await (await fetch('data:image/jpeg;base64,' + b64)).blob());
          const c = new OffscreenCanvas(90, 160),
            x = c.getContext('2d');
          x.drawImage(bmp, 0, 0, 90, 160);
          const d = x.getImageData(0, 0, 90, 160).data;
          let sum = 0,
            hot = 0;
          for (let i = 0; i < d.length; i += 4) {
            const l = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
            sum += l;
            hot += l > 0.9;
          }
          return { mean: sum / (d.length / 4), hot: hot / (d.length / 4) };
        }, img);
        console.log('ref', name, lum, hud.boxes.map((b) => b.id).join());
        assert.ok(lum.mean < 0.6, name + ': frame is washed out ' + lum.mean);
        assert.ok(lum.hot < 0.04, name + ': blown highlights ' + lum.hot);
      };
      await c.unrouteAll();
      await c.setOffline(true);
      // Write the current zero-find arch through the public snapshot API.
      assert.ok(
        await p.evaluate(async () => {
          const Save = await import('./js/save.js');
          const { islesState } = await import('./js/isles.js');
          const src = Save.loadMap('isles', islesState);
          return Save.storeMap('isles', islesState(src), src);
        }),
      );
      await p.goto(url + 'map.html?m=isles&from=atlas');
      await p.waitForFunction(() => window.__lumi?.on);
      assert.deepEqual(await noDebug(), { nodes: 0, bus: 'undefined' }, 'debug menu leaked into the default run');
      await p.locator('#menu').tap();
      await p.getByText(/Далі: Країна/).tap();
      await p.waitForURL('**/map.html?m=night');
      await p.waitForFunction(() => window.__lumi?.on);
      assert.equal(await p.evaluate(() => navigator.onLine), false);
      const session = await c.newCDPSession(p);
      const touch = (type, y) =>
        session.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: y ? [{ x: 65, y }] : [],
        });
      await p.waitForTimeout(800);
      await shot('phone');
      for (const [w, h] of [
        [390, 844],
        [360, 640],
      ]) {
        await p.setViewportSize({ width: w, height: h });
        await p.waitForTimeout(1500);
        await refView(`start-${w}x${h}`, 0, null);
      }
      await touch('touchStart', 460);
      await touch('touchMove', 390);
      await p.waitForFunction(() => __lumi.G.S.stage === 3 && __lumi.G.near(__lumi.P));
      await touch('touchEnd');
      await p.waitForTimeout(400);
      await shot('phone-tree');
      await p.locator('#act').tap();
      await p.waitForFunction(() => __lumi.G.S.stage === 4);
      console.log('offline touch', await p.evaluate(() => [__lumi.P.z, __lumi.G.S.stage, navigator.onLine]));
      await refView('friend', 4, 5);
      await refView('final', 7, 14);
      await refView('trail-slabs', 0, 4);
      await refView('ridges', 3, 6, 1.5);
      // 360 degree turn on the spot: grass is camera-centred and never frustum-culled, so no sector may lose it.
      const grass = await p.evaluate(() => {
        const g = __lumi.view.lush.grass.children;
        return g.map((m) => ({ culled: m.frustumCulled, n: m.geometry.instanceCount }));
      });
      assert.ok(grass.length >= 2 && grass.every((m) => !m.culled && m.n > 0), 'grass pools: ' + JSON.stringify(grass));
      for (let k = 0; k < 4; k++) {
        await p.evaluate((k) => {
          __lumi.rig.yaw = __lumi.P.yaw = Math.PI + (k * Math.PI) / 2;
          __lumi.run(0.3, true);
          __lumi.draw(10);
        }, k);
        await p.waitForTimeout(300);
        await shot('turn' + k * 90);
      }
      await p.locator('#menu').tap();
      await p.locator('#again').tap();
      await p.locator('#again').tap();
      await p.waitForFunction(() => __lumi.on && __lumi.G.S.stage === 0);

      await touch('touchStart', 460);
      for (let i = 0; i < 100; i++) {
        const a = await p.evaluate(() => {
          const { G, W, P, rig } = __lumi;
          const q = W.STARS[0];
          return G.S.stars[0] ? null : Math.atan2(q.x - P.x, q.z - P.z) - rig.yaw;
        });
        if (a === null) break;
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchMove', touchPoints: [{ x: 65 - 55 * Math.sin(a), y: 460 - 55 * Math.cos(a) }],
        });
        await p.waitForTimeout(60);
      }
      assert.equal(await p.evaluate(() => __lumi.G.S.stars[0]), 1);
      await touch('touchEnd');
      await p.waitForTimeout(550);
      await shot('phone-star');
      console.log('touch star', await p.locator('#say').textContent());
      await p.locator('#menu').tap();
      await p.locator('#home').tap();
      await p.waitForURL('**/index.html*');
      assert.deepEqual(errors, []);
      return;
    }
    await p.goto(url + 'map.html?m=isles&from=atlas');
    await p.waitForFunction(() => window.__lumi?.on);
    assert.deepEqual(await noDebug(), { nodes: 0, bus: 'undefined' }, 'debug menu leaked into the default run');
    await p.keyboard.press('Escape');
    await p.getByText(/Далі: Країна/).click();
    await p.waitForURL('**/map.html?m=night');
    await p.waitForFunction(() => window.__lumi?.on);
    await p.waitForTimeout(800);
    await shot('start');
    async function walkLoop() {
      const targets = await p.evaluate(() => {
        const { STARS, MEMORIES } = __lumi.W;
        return [...STARS, ...MEMORIES].sort((a,b) => b.x - a.x || Math.sign(a.x) * (b.z - a.z));
      });
      const held = new Set();
      for (const point of targets) {
        for (let n = 0; n < 200; n++) {
          const keys = await p.evaluate(({ x, z }) => {
            const { P, rig } = __lumi;
            const a = Math.atan2(x - P.x, z - P.z) - rig.yaw;
            if (Math.hypot(x - P.x, z - P.z) < 1.4) return '';
            return (Math.cos(a) > .38 ? 'w' : Math.cos(a) < -.38 ? 's' : '') +
              (Math.sin(a) > .38 ? 'a' : Math.sin(a) < -.38 ? 'd' : '');
          }, point);
          if (!keys) break;
          for (const k of held) if (!keys.includes(k)) { await p.keyboard.up(k); held.delete(k); }
          for (const k of keys) if (!held.has(k)) { await p.keyboard.down(k); held.add(k); }
          await p.waitForTimeout(55);
          assert.ok(n < 199, JSON.stringify(point));
        }
        if (point.title) console.log(point.title, await p.locator('#say').textContent());
      }
      for (const k of held) await p.keyboard.up(k);
      assert.deepEqual(await p.evaluate(() => __lumi.G.report().slice(3,5).map(r => r[1])), [24,3]);
    }
    if (full) {
      await walkLoop();
      await p.keyboard.press('Escape');
      console.log('before story', await p.evaluate(() => __lumi.G.report()));
      assert.equal(await p.evaluate(() => __lumi.G.full), false);
      await p.locator('#world').click();
      await p.locator('[data-id=night]').click();
      await p.waitForFunction(() => window.__lumi?.on);
    }
    await p.evaluate(() => {
      window.framesMs = [];
      let last = performance.now();
      const frame = (t) => {
        if (t > last) framesMs.push(t - last);
        last = t;
        if (framesMs.length < 600) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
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
    const rAF = await p.evaluate(() => {
      const sorted = framesMs.slice().sort((a, b) => a - b);
      return {
        n: sorted.length,
        p95: sorted[Math.floor(sorted.length * 0.95)],
        quality: __lumi.level,
      };
    });
    console.log('rAF', rAF);
    // Budget classes from docs/PERFORMANCE_BUDGET.md; only this headless runner was measured, devices were not.
    const budget = (target, limit) => ({ target, p95LimitMs: limit, measured: null, status: 'not measured' });
    const p95Report = {
      commit: require('child_process').execSync('git rev-parse HEAD').toString().trim(),
      runner: { mobile, viewport: p.viewportSize(), browser: 'headless Chromium, not a target device', ...rAF },
      classes: {
        'Legacy GT 750M': budget('30 fps', 33.4),
        'iPhone 13 / 13 Pro, Pixel 7': budget('60 fps, fallback 30', 16.7),
        'M1 / M3 Pro / RTX 4060': budget('60 fps', 16.7),
      },
    };
    fs.writeFileSync(path.join(out, 'p95-report.json'), JSON.stringify(p95Report, null, 2));
    await p.waitForFunction(() => !__lumi.on);
    assert.equal(await p.locator('#pT').textContent(), 'Свято тихої ночі');
    const report = await p.evaluate(() => __lumi.G.report());
    console.log('festival', report);
    assert.deepEqual(report.slice(3,5).map(r => r[1]), full ? [24,3] : [0,0]);
    assert.equal(report.length, full ? 6 : 5);
    await shot('report');
    await p.locator('#world').click();
    await p.waitForSelector('li.done [data-id=night]');
    await c.close();
    c = await launch(true);
    p = c.pages()[0];
    p.setDefaultTimeout(30000);
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(url + 'atlas.html');
    assert.ok(await p.evaluate(() => !navigator.onLine && !!navigator.serviceWorker.controller));
    console.log('cold offline Chromium restart, SW controls atlas');
    await p.locator('[data-id=night]').click();
    await p.waitForFunction(() => window.__lumi?.on && __lumi.G.done);
    const restored = await p.evaluate(() => __lumi.G.S);
    console.log('reentry', restored);
    assert.equal(restored.visits, full ? 3 : 2);
    assert.equal(await p.evaluate(() => __lumi.G.full), full);
    const book = await c.newPage();
    await book.goto(url + 'memories.html?place=night');
    assert.equal(await book.locator('.mem b').count(), full ? 3 : 0);
    console.log('offline book', await book.locator('#places').innerText());
    await book.screenshot({ path: path.join(out, 'book.jpg') });
    await book.close();
    assert.equal(restored.stage, 7);
    if (!await p.evaluate(() => __lumi.on)) await p.locator('#back').click();
    if (!full) {
      await walkLoop();
      assert.equal(await p.evaluate(() => __lumi.G.full), true);
      console.log('offline after story', await p.locator('#say').textContent());
      await shot('last-star');
    }
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => {
      const s = JSON.parse(JSON.parse(localStorage['lumi.night.v2']).raw);
      return s.visits === __lumi.G.S.visits && s.stars.every(Boolean) && s.memories.every(Boolean);
    });
    const second = await c.newPage();
    second.setDefaultTimeout(18000);
    await second.goto(night + '&from=atlas');
    await second.waitForFunction(() => window.__lumi?.on);
    assert.equal(await second.evaluate(() => __lumi.G.full), true);
    await second.keyboard.press('Escape');
    await p.locator('#save-conflict').waitFor({ state: 'visible' });
    await second.locator('#again').click();
    await second.locator('#again').click();
    await second.waitForFunction(() => window.__lumi.on && __lumi.G.S.stage === 0);
    await p.close();
    await second.waitForFunction(() => JSON.parse(JSON.parse(localStorage['lumi.night.v2']).raw).stage === 0);
    assert.equal(await second.evaluate(() => __lumi.G.S.stars.some(Boolean) || __lumi.G.S.memories.some(Boolean)), false);
    console.log('second tab reset survived stale pagehide');
    assert.deepEqual(errors, []);
  } finally {
    await c.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
