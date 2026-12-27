// NODE_PATH pointing to an existing Playwright installation, node tests/save-race.cjs
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const server = await (await import('../tools/chrome.js')).serve();
  const c = await chromium.launchPersistentContext('');
  try {
    const pages = [c.pages()[0], await c.newPage()];
    for (const page of pages) {
      await page.goto(server.url + 'site.html');
      await page.evaluate(async () => {
        window.S = await import('./js/save.js');
        await navigator.serviceWorker.ready;
      });
    }
    let both = 0, wrong = 0;
    for (let i = 0; i < 60; i++) {
      await Promise.all(pages.map((p, j) => p.evaluate(n => {
        window.s = S.load(); s.visits = n;
      }, 100 + i * 2 + j)));
      const time = Date.now() + 20;
      const out = await Promise.all(pages.map(p => p.evaluate(t => {
        while (Date.now() < t) {}
        return S.store(s);
      }, time)));
      if (out.every(Boolean)) both++;
      const winner = out.indexOf(true);
      const values = await Promise.all(pages.map(p => p.evaluate(() => S.load().visits)));
      if (winner < 0 || !out.includes(false) || values.some(v => v !== 100 + i * 2 + winner)) wrong++;
    }
    console.log({ both, wrong });
    assert.equal(wrong, 0);
  } finally { await c.close(); server.close(); }
})();
