// NODE_PATH pointing to Playwright, node tests/save-recovery.cjs
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
(async () => {
  const server = await (await import('../tools/chrome.js')).serve();
  const dir = fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'lumi-recovery-'));
  let c;
  const restart = async () => {
    await c?.close();
    c = await chromium.launchPersistentContext(dir, { args: ['--use-angle=metal'], viewport: { width: 390, height: 600 } });
    const p = c.pages()[0];
    await p.goto(server.url + 'site.html');
    await p.evaluate(async () => { window.S = await import('./js/save.js'); });
    return p;
  };
  const read = p => p.evaluate(() => [S.load().visits, ...S.MAPS.map(id => S.loadMap(id, r => r ?? {}).visits ?? 0), S.loadMap('book2', r => r ?? {}).ford?.stage ?? 0, S.loadLakeNest(), S.load('walk').visits]);
  try {
    let p = await restart();
    const original = JSON.stringify({ raw: '{"v":1,"visits":7,"memories":[0,1],', legacy: null, generation: null });
    await p.evaluate(text => {
      localStorage['lumi.quality'] = 'low';
      localStorage['lumi.v1'] = '{"v":1,"visits":4}';
      localStorage['lumi.v2'] = text;
    }, original);
    await p.goto(server.url + 'index.html');
    await p.locator('#start').click({ timeout: 120000 });
    await p.evaluate(() => { __lumi.hold(true); __lumi.run(9); });
    const download = p.waitForEvent('download');
    await p.locator('#save-conflict').click();
    assert.equal(fs.readFileSync(await (await download).path(), 'utf8'), original);
    await p.goto('about:blank');
    p = await restart();
    assert.equal(await p.evaluate(() => localStorage['lumi.v2']), original);
    console.log('original bytes, download, start, autosave, pagehide and restart OK');
    await p.evaluate(async () => {
      localStorage.removeItem('lumi.v2');
      const s = S.load(); s.visits = 8; await S.store(s);
      for (const id of S.MAPS) await S.storeMap(id, { v: 1, visits: 9 });
      await S.storeMap('book2', { v: 2, ford: { stage: 2, visits: 9, pulses: [true, true, true] } });
      await S.storeLakeNest([32, 0]);
      const guest = S.load('walk'); guest.visits = 2; await S.store(guest, 'walk');
      Storage.prototype.setItem = () => { throw Error('permanent'); };
    });
    const maps = await p.evaluate(() => S.MAPS.length);
    const before = [8, ...Array(maps).fill(9), 2, [32, 0], 2];
    assert.equal(await p.evaluate(() => S.wipe(S.load())), false);
    p = await restart();
    assert.deepEqual(await read(p), before);
    const q = await c.newPage();
    await q.goto(server.url + 'site.html');
    await q.evaluate(async () => { window.S = await import('./js/save.js'); window.old = S.load(); });
    assert.ok(await p.evaluate(async () => {
      const set = Storage.prototype.setItem, remove = Storage.prototype.removeItem;
      Storage.prototype.setItem = function (k, v) { if (k === 'lumi.lake.v2') throw Error('quota'); set.call(this, k, v); };
      Storage.prototype.removeItem = function (k) { if (k === 'lumi.lake.v2') throw Error('interrupted'); remove.call(this, k); };
      return !!(await S.wipe(S.load())) && S.cleanupPending();
    }));
    assert.deepEqual(await q.evaluate(async () => {
      localStorage['lumi.v1'] = '{"v":1,"visits":98}';
      Storage.prototype.removeItem = () => { throw Error('still interrupted'); };
      return [S.saveExit(old), await S.store(old)];
    }), [false, false]);
    assert.equal(await p.evaluate(() => S.cleanupPending()), true);
    p = await restart();
    assert.deepEqual(await read(p), [0, ...Array(maps).fill(0), 0, null, 2]);
    assert.equal(await p.evaluate(() => S.cleanupPending() || !!localStorage['lumi.lake.v2']), false);
    console.log('failed commit, restart, successful retry, cleanup interruption, other tab and guest OK');
  } finally { await c?.close(); server.close(); fs.rmSync(dir, { recursive: true, force: true }); }
})();
