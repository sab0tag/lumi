// Baseline measurement for the Atmospheric 2.0 audit (docs/atmospheric-2.0). Read-only for web/; writes JPG + JSON to OUT.
// Usage: OUT=/tmp/lumi-audit node docs/atmospheric-2.0/evidence/measure-valley-1280.mjs
// Requires Node 24, a Playwright install (docs/1.2/book-route.md) and Chrome at the usual macOS path.
import { chromium } from 'playwright';
import { serve } from '../../../tools/chrome.js';
import fs from 'node:fs';

const OUT = process.env.OUT || '/tmp/lumi-audit';
fs.mkdirSync(OUT, { recursive: true });
const AT = {
  start: [0, 50, 3.14],
  pond: [-20, 24, 3.9],
  tree: [2, 30, 3.4],
  cliff: [-17, 11, 3.9],
  houses: [12, 41, 2],
  fly: [4, 52, 3.44, 22],
};
const SAVE = JSON.stringify({ v: 1, stones: [0, 1, 2], finale: true, memories: [0, 1, 2], orbs: [], blossoms: [], bonds: {}, visits: 1, pos: null, mute: true });

async function open(browser, url, { profile, mobile }) {
  const ctx = await browser.newContext({
    viewport: mobile ? { width: 844, height: 390 } : { width: 1280, height: 720 },
    deviceScaleFactor: mobile ? 2 : 1,
    isMobile: mobile,
    hasTouch: mobile,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await page.addInitScript(({ profile, SAVE }) => {
    localStorage['lumi.quality'] = profile;
    localStorage['lumi.v1'] = SAVE;
  }, { profile, SAVE });
  await page.goto(url + 'index.html');
  await page.waitForFunction(() => !!window.__lumi?.s, null, { timeout: 120000 });
  await page.evaluate(() => {
    __lumi.hold(true);
    if (__lumi.s.mode === 'title') document.getElementById('start').click();
    __lumi.run(6);
  });
  return { ctx, page, errors };
}

async function shot(page, name) {
  await page.evaluate(() => document.querySelectorAll('body>*:not(#view)').forEach(e => { e.style.visibility = 'hidden'; }));
  await page.evaluate(() => __lumi.draw(8));
  const buf = await page.locator('#view').screenshot({ type: 'jpeg', quality: 82 });
  fs.writeFileSync(`${OUT}/${name}.jpg`, buf);
}

async function measureAt(page, [x, z, yaw, up = 0]) {
  return page.evaluate(([x, z, yaw, up]) => {
    const L = __lumi, W = L.W, P = L.s.P;
    Object.assign(P, { x, z, y: W.groundAt(x, z).h + up, vx: 0, vy: 0, vz: 0, grounded: !up, gliding: !!up });
    L.rig.yaw = yaw; L.rig.pitch = 0.14; L.rig.dist = L.rig.sd = 7; L.rig.cut = true;
    L.draw(8);
    const gl = document.getElementById('view').getContext('webgl2'), px = new Uint8Array(4), t = [], u = [];
    for (let i = 0; i < 16; i++) {
      const a = performance.now();
      L.draw(1);
      u.push(performance.now() - a);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      t.push(performance.now() - a);
    }
    const info = L.info();
    return { t, u, calls: info.calls, triangles: info.triangles };
  }, [x, z, yaw, up]);
}

const server = await serve(new URL('../../../web', import.meta.url).pathname);
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--use-angle=metal', '--mute-audio', '--disable-frame-rate-limit', '--disable-gpu-vsync'],
});
const result = { meta: { date: new Date().toISOString(), node: process.version, browser: await browser.version(), gpu: null, device: 'Apple M5 (macOS arm64)', note: 'uncapped headless, CPU+draw submit timing via readPixels sync; not vsync FPS' }, profiles: {} };
try {
  for (const profile of ['high', 'low']) {
    const { ctx, page, errors } = await open(browser, server.url, { profile, mobile: false });
    result.meta.gpu = await page.evaluate(() => __lumi.gpu);
    if (profile === 'high') {
      for (const [name, at] of Object.entries(AT)) {
        await measureAt(page, at);
        await shot(page, 'valley-' + name);
      }
      const load = await page.evaluate(() => {
        const nav = performance.getEntriesByType('navigation')[0];
        const res = performance.getEntriesByType('resource');
        return {
          domContentLoadedMs: Math.round(nav.domContentLoadedEventEnd),
          loadMs: Math.round(nav.loadEventEnd),
          resources: res.length,
          transferBytes: Math.round(res.reduce((s, r) => s + (r.transferSize || 0), 0)),
          decodedBytes: Math.round(res.reduce((s, r) => s + (r.decodedBodySize || 0), 0)),
        };
      });
      result.profiles[profile] = { load, points: {}, errors };
    }
    for (const [name, at] of Object.entries(AT)) {
      const rows = [];
      for (let r = 0; r < 3; r++) rows.push(await measureAt(page, at));
      const samples = rows.slice(1);
      const t = samples.flatMap(r => r.t).sort((a, b) => a - b);
      const u = samples.flatMap(r => r.u).sort((a, b) => a - b);
      const q = (a, f) => +a[Math.floor(a.length * f)].toFixed(2);
      (result.profiles[profile] ||= { points: {}, errors: [] }).points[name] = {
        frameMs: { p50: q(t, 0.5), p95: q(t, 0.95) },
        cpuJsMs: { p50: q(u, 0.5), p95: q(u, 0.95) },
        drawCalls: rows[0].calls,
        triangles: rows[0].triangles,
      };
    }
    await ctx.close();
  }
  const m = await open(browser, server.url, { profile: 'mobile', mobile: true });
  await measureAt(m.page, AT.start);
  await shot(m.page, 'valley-mobile-start');
  await measureAt(m.page, AT.pond);
  await shot(m.page, 'valley-mobile-pond');
  result.profiles.mobile = { points: {}, errors: m.errors };
  for (const name of ['start', 'pond']) {
    const rows = [];
    for (let r = 0; r < 3; r++) rows.push(await measureAt(m.page, AT[name]));
    const samples = rows.slice(1);
    const t = samples.flatMap(r => r.t).sort((a, b) => a - b);
    const u = samples.flatMap(r => r.u).sort((a, b) => a - b);
    const q = (a, f) => +a[Math.floor(a.length * f)].toFixed(2);
    result.profiles.mobile.points[name] = { frameMs: { p50: q(t, 0.5), p95: q(t, 0.95) }, cpuJsMs: { p50: q(u, 0.5), p95: q(u, 0.95) }, drawCalls: rows[0].calls, triangles: rows[0].triangles };
  }
  await m.ctx.close();
  fs.writeFileSync(OUT + '/PERFORMANCE_BASELINE.json', JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result, null, 2));
} finally {
  await browser.close();
  server.close();
}
