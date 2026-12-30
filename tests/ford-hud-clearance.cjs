// OUT=/tmp/... node tests/ford-hud-clearance.cjs
// Ordinary keyboard approach, then tap controls. No debug menu, teleport or simulated ticks.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const sizes = [[360, 640], [390, 844], [640, 360]];

async function approach(page) {
  await page.keyboard.down('w');
  for (let i = 0; i < 160; i++) {
    const [dx, z] = await page.evaluate(() => {
      const { W, P } = window.__lumi;
      return [W.path(P.z - 2) - P.x, P.z];
    });
    if (z < -23.8) break;
    for (const [key, pressed] of [['a', dx < -0.5], ['d', dx > 0.5]])
      await page.keyboard[pressed ? 'down' : 'up'](key);
    await page.waitForTimeout(80);
  }
  for (const key of ['w', 'a', 'd']) await page.keyboard.up(key);
  await page.locator('#pulse0').waitFor({ state: 'visible' });
}

async function capture(page, phase) {
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(250);
    const boxes = await page.evaluate(() => {
      const ids = ['goal', 'menu', 'jump', 'book2-pulses', 'act'];
      if (document.querySelector('#say.on')) ids.push('say');
      return Object.fromEntries(ids.map(id => [id, document.getElementById(id).getBoundingClientRect().toJSON()]));
    });
    console.log(phase, width, JSON.stringify(boxes));
    if (process.env.OUT) await page.screenshot({ path: path.join(process.env.OUT, phase + '-' + width + '.png') });
    // Central camera envelope from ears to body at the near-tree stop.
    const head = { left: width * 0.35, right: width * 0.65, top: height * 0.27, bottom: height * 0.68 };
    const disjoint = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
    for (const [id, box] of Object.entries(boxes)) {
      assert.ok(box.left >= 0 && box.top >= 0 && box.right <= width && box.bottom <= height, id);
      assert.ok(disjoint(box, head), phase + ' ' + width + ' head / ' + id);
      for (const [other, rect] of Object.entries(boxes))
        if (other !== id) assert.ok(disjoint(box, rect), id + ' / ' + other);
    }
    for (const id of ['pulse0', 'pulse1', 'pulse2', 'act']) {
      const rect = await page.locator('#' + id).boundingBox();
      assert.ok(rect.width >= 48 && rect.height >= 48, id);
    }
  }
}

(async () => {
  if (process.env.OUT) fs.mkdirSync(process.env.OUT, { recursive: true });
  const server = await (await import('../tools/chrome.js')).serve(process.env.ROOT);
  const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-angle=metal'] });
  try {
    const page = await browser.newPage({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    // Non-local origin so localhost auto-debug and the ?debug audio panel are both absent.
    await page.route('https://lumi.test/**', async route => {
      const url = new URL(route.request().url());
      const response = await page.request.get(server.url + url.pathname.slice(1));
      await route.fulfill({ response });
    });
    await page.addInitScript(() => {
      localStorage.setItem('lumi.quality', 'low');
      localStorage.setItem('lumi.heart.v1', JSON.stringify({ v: 1, stage: 7, visits: 1 }));
      const raw = JSON.stringify({ v: 2, ford: { stage: 1, visits: 1, pulses: [false, false, false] } });
      localStorage.setItem('lumi.book2.v2', JSON.stringify({ raw, legacy: null, generation: null }));
    });
    await page.goto('https://lumi.test/map.html?m=ford');
    await page.click('#go');
    await page.waitForFunction(() => window.__lumi?.on);
    assert.equal(await page.evaluate(() => !!window.__lumiDebug), false);
    await approach(page);
    await capture(page, 'arrived');
    await page.locator('#pulse0').tap();
    await page.waitForFunction(() => window.__lumi.G.selected === 0);
    await capture(page, 'selected');
    assert.equal(await page.locator('#say.on').count(), 0);
    await page.evaluate(() => {
      window.put = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (key === 'lumi.book2.v2') throw new DOMException('Full', 'QuotaExceededError');
        return window.put.call(this, key, value);
      };
    });
    await page.locator('#act').tap();
    await page.waitForFunction(() => document.querySelector('#say.on')?.textContent.includes('Не вдалося'));
    await capture(page, 'failed');
    await page.evaluate(() => { Storage.prototype.setItem = window.put; });
    await page.locator('#act').tap();
    await page.waitForFunction(() => window.__lumi.G.S.pulses[0]);
    await page.waitForTimeout(900);
    await capture(page, 'sent');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
