// Golden-tree performance evidence path with the pulse HUD visible and a pulse selected.
// Usage: node tests/ford-pulse-perf.cjs [high medium mobile]
// ROOT=/path/to/web TAG=parent OUT=/tmp/dir node tests/ford-pulse-perf.cjs ...
// Writes the existing 300-frame snapshotFull JSON format out of tree; no repository files change.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const ROOT = process.env.ROOT || path.resolve(__dirname, '../web');
const TAG = process.env.TAG || 'current';
const OUT = process.env.OUT || fs.mkdtempSync(path.join(os.tmpdir(), 'lumi-pulse-perf-'));
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const server = await (await import('../tools/chrome.js')).serve(ROOT);
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || undefined,
    args: [...(process.platform === 'darwin' ? ['--use-angle=metal'] : []), '--mute-audio'],
  });
  try {
    const profiles = process.argv.slice(2);
    if (!profiles.length) profiles.push('high', 'medium', 'mobile');
    for (const profile of profiles) {
      const touch = profile === 'mobile';
      const ctx = await browser.newContext({
        viewport: touch ? { width: 360, height: 640 } : { width: 960, height: 600 },
        deviceScaleFactor: touch ? 3 : 1,
        ...(touch ? { isMobile: true, hasTouch: true } : {}),
      });
      await ctx.addInitScript(
        (q) => {
          localStorage['lumi.quality'] = q;
          localStorage['lumi.heart.v1'] = JSON.stringify({ v: 1, stage: 7, visits: 1 });
        },
        profile,
      );
      const page = await ctx.newPage();
      page.setDefaultTimeout(30000);
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      await page.goto(server.url + 'map.html?m=ford&debug');
      await page.waitForFunction(
        () => window.__lumi && window.__lumi.G && document.querySelector('#go') && !document.querySelector('#go').disabled,
        undefined,
        { timeout: 30000 },
      );
      await page.evaluate(() => window.__lumiDebug?.open(false));
      // The old stage-1 completion would open the end pause; this measurement script keeps play at the tree.
      await page.evaluate(() => {
        window.__lumi.X.finish = () => {};
      });
      await page.click('#go');
      await page.waitForFunction(() => window.__lumi.on);
      await page.evaluate(() => {
        const { W } = window.__lumi;
        const stopZ = W.TREE.z + 2;
        window.__lumi.drive((P) => {
          if (P.z <= stopZ) return { x: 0, z: 0 };
          const z = Math.max(stopZ, P.z - 1);
          return { x: Math.max(-0.5, Math.min(0.5, W.path(z) - P.x)), z: -1 };
        });
        window.__lumi.run(12);
        window.__lumi.drive(null);
      });
      await page.waitForFunction(() => window.__lumi.G.S.stage >= 1, undefined, { timeout: 5000 });
      const distance = await page.evaluate(() => {
        const { W, P } = window.__lumi;
        return Math.hypot(W.TREE.x - P.x, W.TREE.z - P.z);
      });
      if (!(distance < 4)) throw Error(`${profile}: expected to stand at the golden tree, got ${distance.toFixed(2)} m`);
      const hasHud = await page.evaluate(() => {
        const hud = document.getElementById('book2-pulses');
        return !!hud && !hud.hidden;
      });
      if (hasHud) {
        await page.keyboard.press('Digit2');
        await page.waitForFunction(() => document.getElementById('pulse1').getAttribute('aria-pressed') === 'true');
        await page.locator('#act').waitFor({ state: 'visible', timeout: 5000 });
      }
      await page.waitForTimeout(1200);
      await page.evaluate(
        () =>
          new Promise((resolve) => {
            let n = 305;
            function tick() {
              if (--n) requestAnimationFrame(tick);
              else resolve();
            }
            tick();
          }),
      );
      const snapshot = await page.evaluate(() => window.__lumiDebug.snapshotFull());
      const file = path.join(OUT, `${TAG}-${profile}-tree.json`);
      fs.writeFileSync(file, JSON.stringify(snapshot, null, 2) + '\n');
      console.log(profile, hasHud ? 'HUD+selection' : 'no HUD (parent)', snapshot.metrics, file);
      if (errors.length) throw Error(errors.join('\n'));
      await ctx.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log('done', OUT);
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
