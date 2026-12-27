// NODE_PATH pointing to an existing Playwright installation, node tests/save-race.cjs
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const server = await (await import('../tools/chrome.js')).serve();
  const fs = require('node:fs');
  const dir = fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'lumi-race-'));
  const http = process.argv.includes('--http');
  const launch = () => chromium.launchPersistentContext(dir, http ? {
    args: ['--no-proxy-server', '--host-resolver-rules=MAP lumi.test 127.0.0.1'],
  } : {});
  const url = (http ? server.url.replace('127.0.0.1', 'lumi.test') : server.url) + 'site.html';
  let c = await launch();
  await c.addInitScript(() => Object.defineProperty(navigator, 'locks', { value: undefined }));
  try {
    const pages = [c.pages()[0], await c.newPage()];
    for (const page of pages) {
      await page.goto(url);
      await page.evaluate(async () => {
        window.S = await import('./js/save.js');
        if (navigator.serviceWorker) await navigator.serviceWorker.ready;
      });
    }
    if (http) assert.deepEqual(await pages[0].evaluate(() => [isSecureContext, !!navigator.locks, !!navigator.serviceWorker]), [false, false, false]);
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
    const [a, b] = pages;
    await b.close();
    await a.evaluate(() => {
      const state = S.load();
      addEventListener('pagehide', () => {
        state.visits = 500;
        S.store(state);
        state.visits = 501;
        S.saveExit(state);
      });
    });
    await a.goto('about:blank');
    await c.close();
    c = await launch();
    const page = c.pages()[0];
    await page.goto(url);
    const result = await page.evaluate(async () => {
      const save = await import('./js/save.js');
      const latest = save.load(), old = save.load();
      const visits = latest.visits;
      const real = Storage.prototype.setItem;
      Storage.prototype.setItem = () => { throw Error('quota'); };
      latest.visits++;
      const failed = await save.store(latest);
      Storage.prototype.setItem = real;
      const retry = await save.store(latest);
      const staleReset = await save.wipe(old);
      const fresh = await save.wipe(latest);
      return [visits, failed, retry, staleReset, fresh.visits, await save.store(old)];
    });
    console.log('restart, failure, retry, stale reset, reset, stale write', result);
    assert.deepEqual(result, [501, false, true, false, 0, false]);
  } finally { await c.close(); server.close(); fs.rmSync(dir, { recursive: true, force: true }); }
})();
