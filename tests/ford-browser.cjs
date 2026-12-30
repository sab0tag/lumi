const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const out = process.env.OUT || fs.mkdtempSync('/tmp/ford-');
console.log(out);
(async () => {
  const server = await (await import('../tools/chrome.js')).serve();
  const browser = await chromium.launch({
    executablePath: process.env.CHROME,
    args: [
      '--use-angle=metal',
      ...(process.env.UNCAPPED ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : []),
    ],
  });
  try {
    const profiles = process.argv.slice(2);
    if (process.env.MOTION && !profiles.length) profiles.push('high', 'medium', 'mobile');
    for (const profile of profiles.length ? profiles : ['high', 'medium', 'mobile', 'lake']) {
      const touch = profile === 'mobile',
        lake = profile === 'lake';
      const ctx = await browser.newContext({
        viewport: touch ? { width: 360, height: 640 } : { width: 960, height: 600 },
        deviceScaleFactor: touch ? 3 : 1,
        isMobile: touch,
        hasTouch: touch,
        ...(process.env.VIDEO ? { recordVideo: { dir: out, size: { width: 960, height: 600 } } } : {}),
      });
      const p = await ctx.newPage(),
        errors = [];
      p.on('pageerror', (e) => {
        console.error(e);
        errors.push(String(e));
      });
      p.on('console', (m) => {
        if (m.type() === 'error') {
          console.error(m.location(), m.text().slice(0, 1600));
          errors.push(m.text());
        }
      });
      const url = server.url + 'map.html?m=';
      await p.addInitScript(
        (q) => {
          localStorage['lumi.quality'] = q;
          localStorage['lumi.heart.v1'] = JSON.stringify({ v: 1, stage: 7, visits: 1 });
        },
        lake ? 'high' : profile,
      );
      await p.goto(url + (lake ? 'lake' : 'ford') + '&debug');
      await p.waitForFunction(() => window.__lumiDebug);
      await p.evaluate(() => __lumiDebug.open(false));
      await p.click('#go');
      await p.addStyleTag({ content: 'body>*:not(canvas){visibility:hidden!important}' });
      if (process.env.VIDEO) {
        await p.evaluate(() =>
          __lumi.drive((P) => {
            const { W } = __lumi,
              dx = W.TREE.x - P.x,
              dz = W.TREE.z - P.z,
              d = Math.hypot(dx, dz),
              k = Math.min(1, d / 8);
            return d < 0.8 ? { x: 0, z: 0 } : { x: (dx / d) * k, z: (dz / d) * k };
          }),
        );
        await p.waitForFunction(() => __lumi.G.S.stage === 1);
        await p.waitForFunction(() => __lumi.G.near(__lumi.P));
        for (let i = 0; i < 3; i++) {
          await p.keyboard.press(String(i + 1));
          await p.waitForFunction((i) => document.getElementById('pulse' + i).getAttribute('aria-pressed') === 'true', i);
          await p.keyboard.press('e');
          await p.waitForFunction((i) => __lumi.G.S.pulses[i] === true, i);
        }
        await p.waitForFunction(() => __lumi.G.done);
        await p.evaluate(() => __lumi.drive(null));
        await p.waitForTimeout(1400);
        assert.deepEqual(errors, []);
        await ctx.close();
        console.log(await p.video().path());
        continue;
      }
      if (process.env.MOTION) {
        // Stay on the playable route for the full 300-frame window, including turns.
        await p.evaluate(() => {
          let direction = -1;
          __lumi.drive((P) => {
            if (P.z < -13) direction = 1;
            if (P.z > 13) direction = -1;
            const dx = __lumi.W.path(P.z + direction) - P.x;
            return { x: Math.max(-0.5, Math.min(0.5, dx)), z: direction };
          });
        });
        await p.waitForTimeout(8500);
        const snapshot = await p.evaluate(() => __lumiDebug.snapshotFull());
        assert.equal(snapshot.metrics.frames, 300);
        fs.writeFileSync(out + '/' + profile + '-motion.json', JSON.stringify(snapshot, null, 2) + '\n');
        console.log(profile, snapshot.metrics);
        assert.deepEqual(errors, []);
        await ctx.close();
        continue;
      }
      await p.waitForTimeout(1700);
      await p.screenshot({ path: out + '/' + profile + '.png' });
      if (!lake) {
        await p.evaluate(() => {
          __lumi.drive((P) => ({ x: Math.max(-0.5, Math.min(0.5, __lumi.W.path(P.z - 1) - P.x)), z: -1 }));
        });
        await p.waitForFunction(() => __lumi.P.z < 5);
        await p.evaluate(() => __lumi.drive(null));
        await p.waitForTimeout(500);
        await p.screenshot({ path: out + '/' + profile + '-cross.png' });
        await p.evaluate(
          () =>
            new Promise((r) => {
              let n = 305;
              function tick() {
                if (--n) requestAnimationFrame(tick);
                else r();
              }
              tick();
            }),
        );
        const snap = await p.evaluate(() => __lumiDebug.snapshotFull());
        console.log(profile, snap.profile, snap.metrics);
        fs.writeFileSync(out + '/' + profile + '.json', JSON.stringify(snap, null, 2) + '\n');
      }
      if (profile === 'high' || lake) {
        for (const angle of [-1.3, 1.3]) {
          await p.evaluate((a) => {
            __lumi.rig.yaw = Math.PI + a;
            __lumi.rig.cut = true;
          }, angle);
          await p.waitForTimeout(450);
          await p.screenshot({ path: out + '/' + profile + '-' + (angle < 0 ? 'left' : 'right') + '.png' });
        }
      }
      assert.deepEqual(errors, []);
      await ctx.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
