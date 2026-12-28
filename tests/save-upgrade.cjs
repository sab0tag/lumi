// NODE_PATH with Playwright, node tests/save-upgrade.cjs /path/to/old/web
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
(async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lumi-upgrade-'));
  const web = path.join(root, 'web');
  const server = await (await import('../tools/chrome.js')).serve(web);
  const launch = dir => chromium.launchPersistentContext(dir, { args: ['--use-angle=metal'], viewport: { width: 390, height: 600 } });
  let c;
  const results = [];
  try {
    for (const oldFirst of [true, false]) {
      const dir = path.join(root, String(oldFirst));
      fs.symlinkSync(path.resolve(process.argv[2]), web);
      c = await launch(dir);
      const old = c.pages()[0];
      await old.goto(server.url + (process.argv[3] === 'main' ? 'index.html' : 'site.html'));
      await old.evaluate(async () => {
        localStorage['lumi.v1'] = JSON.stringify({ v: 1, visits: 3, stones: [0], mute: true });
        localStorage['lumi.quality'] = 'low';
        if (await navigator.serviceWorker.getRegistration()) await navigator.serviceWorker.ready;
      });
      const play = async p => {
        await p.goto(server.url + 'index.html?from=site');
        await p.waitForFunction(() => !!window.__lumi?.s, null, { timeout: 120000 });
        await p.evaluate(() => { __lumi.hold(true); if (__lumi.s.mode === 'title') document.getElementById('start').click(); });
      };
      await play(old);
      assert.equal(await old.evaluate(() => __lumi.s.S.visits), 4);
      fs.unlinkSync(web);
      fs.symlinkSync(path.resolve('web'), web);
      const fresh = await c.newPage();
      await play(fresh);
      await fresh.evaluate(() => {
        const L = __lumi, m = L.W.MEMORIES[0];
        L.tp(m.x, m.z, m.y + 2); L.run(.4);
      });
      const read = p => p.evaluate(async () => {
        const s = (await import('./js/save.js')).load();
        return [s.visits, s.memories, s.stones];
      });
      await fresh.waitForFunction(async () => (await import('./js/save.js')).load().memories.includes(0));
      console.log('confirmed', await read(fresh), 'SW', await Promise.all([old, fresh].map(p => p.evaluate(() => !!navigator.serviceWorker.controller))));
      await old.evaluate(() => { __lumi.s.S.bonds.independent = 77; });
      for (const p of oldFirst ? [old, fresh] : [fresh, old]) {
        await p.goto('about:blank');
        if (p === old && oldFirst) {
          console.log('after old exit', await read(fresh));
          const download = fresh.waitForEvent('download', { timeout: 15000 });
          await fresh.locator('#save-conflict').click();
          const copy = JSON.parse(fs.readFileSync(await (await download).path(), 'utf8'));
          assert.equal(JSON.parse(copy['lumi.v1']).bonds.independent, 77);
        }
      }
      await c.close();
      c = await launch(dir);
      const page = c.pages()[0];
      await page.goto(server.url + 'site.html');
      results.push(await read(page));
      console.log({ oldFirst, restart: results.at(-1) });
      assert.deepEqual(await page.evaluate(async () => {
        const save = await import('./js/save.js');
        const legacy = localStorage['lumi.v1'];
        const story = save.load(), guest = save.load('walk');
        guest.visits++;
        await save.store(guest, 'walk');
        const before = save.load().visits;
        await save.wipe(story);
        localStorage['lumi.v1'] = legacy;
        return [before, save.load().visits, save.load('walk').visits];
      }), [5, 0, 1]);
      await c.close();
      fs.unlinkSync(web);
    }
    assert.deepEqual(results, [[5, [0], [0]], [5, [0], [0]]]);
  } finally { await c?.close(); server.close(); fs.rmSync(root, { recursive: true, force: true }); }
})();
