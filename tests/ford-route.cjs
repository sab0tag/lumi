const assert = require('node:assert/strict');
const { chromium } = require('playwright');
(async () => {
  const server = await (await import('../tools/chrome.js')).serve();
  const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-angle=metal'] });
  try {
    const ctx = await b.newContext({
      viewport: { width: 360, height: 640 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 3,
    });
    const p = await ctx.newPage(),
      errors = [];
    p.on('pageerror', (e) => {
      console.error(e);
      errors.push(e.message);
    });
    p.on('console', (m) => {
      if (m.type() === 'error') {
        console.error(m.location(), m.text().slice(0, 400));
        errors.push(m.text());
      }
    });
    const map = server.url + 'map.html?m=',
      ford = map + 'ford&debug',
      heart = map + 'heart&debug';
    await p.goto(ford + '&from=heart&stage=7');
    await p.waitForURL('**/atlas.html');
    await p.evaluate(() => {
      localStorage['lumi.heart.v1'] = JSON.stringify({ v: 1, stage: 7, visits: 1 });
      sessionStorage['lumi.guest.v1'] = '1';
    });
    await p.goto(ford);
    await p.waitForURL('**/index.html?from=atlas');
    await p.evaluate(() => sessionStorage.removeItem('lumi.guest.v1'));
    // A denied write after singing must not unlock the next scene.
    await p.evaluate(() => {
      localStorage['lumi.heart.v1'] = JSON.stringify({ v: 1, stage: 6, visits: 1, pos: [0, 0] });
    });
    await p.goto(heart);
    await p.waitForFunction(() => window.__lumiDebug);
    await p.evaluate(() => {
      __lumiDebug.open(false);
      const put = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (key === 'lumi.heart.v2' || key.startsWith('lumi.exit.'))
          throw new DOMException('Full', 'QuotaExceededError');
        return put.call(this, key, value);
      };
    });
    await p.click('#go');
    await p.click('#act');
    await p.evaluate(() => __lumi.run(8));
    await p.waitForFunction(() => !__lumi.on);
    assert.equal(await p.evaluate(() => __lumi.X.persist()), false);
    assert.equal(await p.isVisible('#ford'), false);
    await p.goto(ford);
    await p.waitForURL('**/atlas.html');
    await p.evaluate(() => {
      localStorage['lumi.heart.v1'] = JSON.stringify({ v: 1, stage: 7, visits: 1 });
    });
    await p.goto(heart);
    await p.waitForFunction(() => window.__lumiDebug);
    await p.evaluate(() => {
      __lumiDebug.open(false);
      window.original = __lumi.gl;
    });
    await p.click('#go');
    const world = () =>
      p.evaluate(() => {
        const d = __lumiDebug;
        d.load({ dawn: 0.45, hemi: 1.1, mistK: 0.14, fog: 0.008, bloomS: 0.3, work: true, grid: true });
        __lumi.draw(1);
        if (__lumi.X.scene.fog.density !== 0.0012) throw Error('work light');
        d.reset();
        __lumi.draw(1);
      });
    await world();
    await p.click('#menu');
    await p.waitForSelector('#ford');
    assert.equal(await p.isVisible('#onward'), false);
    assert.equal(await p.evaluate(async () => await (await import('./js/offline.js')).ready), true);
    await ctx.setOffline(true);
    await p.click('#ford');
    await p.waitForFunction(() => __lumiDebug.snapshot().map === 'ford');
    assert.equal(await p.evaluate(() => __lumi.gl === original), true);
    await world();
    const state = () =>
      p.evaluate(() =>
        Object.fromEntries(Object.entries(localStorage).filter(([k]) => /^lumi\..+\.v[12]$/.test(k))),
      );
    const book2 = () =>
      p.evaluate(() => {
        const slot = localStorage['lumi.book2.v2'];
        return slot ? JSON.parse(JSON.parse(slot).raw) : null;
      });
    const heartSlot = () => p.evaluate(() => localStorage['lumi.heart.v2']);
    const heartBefore = await heartSlot();
    for (const [width, height] of [
      [360, 640],
      [390, 844],
    ]) {
      await p.setViewportSize({ width, height });
      await p.waitForFunction(() => document.querySelector('#goal').textContent.includes('камен'));
      const rects = await p.evaluate(() =>
        ['goal', 'menu', 'say', 'jump'].map((id) => document.getElementById(id).getBoundingClientRect().toJSON()),
      );
      console.log(
        width,
        height,
        rects.map((r) => [r.x, r.y, r.width, r.height]),
      );
      rects.forEach((r, i) => {
        assert(r.width > 0 && r.height > 0 && r.x >= 0 && r.y >= 0 && r.right <= width && r.bottom <= height);
        for (const s of rects.slice(i + 1))
          assert(r.right <= s.left || s.right <= r.left || r.bottom <= s.top || s.bottom <= r.top);
      });
    }
    await p.evaluate(() => {
      __lumi.drive((P) => ({ x: Math.max(-0.5, Math.min(0.5, __lumi.W.path(P.z - 1) - P.x)), z: -1 }));
      __lumi.run(9);
      __lumi.drive(null);
    });
    // Дорога до дерева тепер відкриває квест імпульсів, а не фінал.
    assert.equal(await p.evaluate(() => __lumi.G.S.stage === 1 && !__lumi.G.done), true);
    await p.waitForFunction(() => {
      const slot = localStorage['lumi.book2.v2'];
      const ford = slot && JSON.parse(JSON.parse(slot).raw).ford;
      return ford?.stage === 1 && ford.pulses?.every((v) => v === false);
    });
    assert.deepEqual(await book2(), { v: 2, ford: { stage: 1, visits: 1, pulses: [false, false, false] } });
    // Прогін міг пронести героя повз дерево; ставимо його в зону взаємодії.
    await p.evaluate(() => {
      const { P, W } = __lumi;
      P.x = W.TREE.x + 1.1;
      P.z = W.TREE.z + 1.1;
      P.y = W.groundAt(P.x, P.z).h;
      P.vx = P.vy = P.vz = 0;
      P.grounded = true;
      P.safe = { x: P.x, y: P.y, z: P.z };
      __lumi.run(0.1);
    });
    await p.waitForFunction(() => !document.getElementById('book2-pulses').hidden && !document.getElementById('act').hidden);
    for (const [width, height] of [
      [360, 640],
      [390, 844],
    ]) {
      await p.setViewportSize({ width, height });
      await p.waitForFunction(() => !document.getElementById('book2-pulses').hidden && !document.getElementById('act').hidden);
      const boxes = await p.evaluate(() => {
        const at = (id) => document.getElementById(id).getBoundingClientRect().toJSON();
        return Object.fromEntries(
          ['goal', 'menu', 'say', 'jump', 'act', 'book2-pulses', 'book2-hint', 'pulse0', 'pulse1', 'pulse2'].map((id) => [
            id,
            at(id),
          ]),
        );
      });
      console.log(
        width,
        height,
        Object.entries(boxes).map(([id, r]) => [id, Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]),
      );
      const controls = ['goal', 'menu', 'say', 'jump', 'act'],
        hud = ['book2-pulses', 'book2-hint', 'pulse0', 'pulse1', 'pulse2'],
        overlap = (a, b) => !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
      for (const id of [...controls, ...hud]) {
        const r = boxes[id];
        assert(r.width > 0 && r.height > 0 && r.x >= 0 && r.y >= 0 && r.right <= width && r.bottom <= height, id);
      }
      for (let i = 0; i < controls.length; i++)
        for (const s of controls.slice(i + 1))
          assert(!overlap(boxes[controls[i]], boxes[s]), `${controls[i]} / ${s} @ ${width}x${height}`);
      for (const a of hud)
        for (const b of controls) assert(!overlap(boxes[a], boxes[b]), `${a} / ${b} @ ${width}x${height}`);
    }
    for (const i of [0, 1, 2]) {
      await p.keyboard.press(String(i + 1));
      await p.waitForFunction((i) => document.getElementById('pulse' + i).getAttribute('aria-pressed') === 'true', i);
      await p.keyboard.press('e');
      await p.waitForFunction(
        (i) => {
          const slot = localStorage['lumi.book2.v2'];
          const ford = slot && JSON.parse(JSON.parse(slot).raw).ford;
          return ford?.pulses?.[i] === true;
        },
        i,
      );
    }
    assert.deepEqual(await book2(), { v: 2, ford: { stage: 2, visits: 1, pulses: [true, true, true] } });
    await p.waitForFunction(() => !__lumi.on);
    assert.equal(await p.textContent('#pT'), 'Скляний брід');
    assert.equal(await p.isVisible('#book2-pulses'), false);
    await p.reload();
    await p.waitForFunction(() => window.__lumiDebug);
    assert.equal(await p.evaluate(() => __lumiDebug.snapshot().map), 'ford');
    assert.equal(await p.evaluate(() => __lumi.G.done && __lumi.G.pulseDone && __lumi.G.report()[0][1] === 'Пройдено'), true);
    assert.deepEqual(await book2(), { v: 2, ford: { stage: 2, visits: 1, pulses: [true, true, true] } });
    assert.equal(await p.textContent('#go'), 'Повернутися');
    await p.click('#go');
    await p.waitForFunction(() => __lumi.on);
    await p.waitForTimeout(4500);
    assert.equal(await p.evaluate(() => __lumi.on), true, 'завантаження завершеного броду не повторює фінал');
    assert.equal(await p.isVisible('#pause'), false);
    await p.click('#menu');
    await p.waitForSelector('#rep');
    assert.equal(await p.textContent('#rep'), 'Скляний брідПройдено');
    await p.click('#again');
    await p.click('#again');
    await p.waitForFunction(() => {
      const slot = localStorage['lumi.book2.v2'];
      return slot && JSON.parse(JSON.parse(slot).raw).ford.stage === 0;
    });
    const afterReset = await state();
    assert.deepEqual(await book2(), { v: 2, ford: { stage: 0, visits: 1, pulses: [false, false, false] } });
    assert.equal(await heartSlot(), heartBefore);
    await p.evaluate(async () => {
      await __lumi.X.persist();
      dispatchEvent(new Event('pagehide'));
    });
    assert.deepEqual(await state(), afterReset);
    await p.click('#menu');
    await p.click('#home');
    await p.waitForURL('**/index.html?from=heart');
    await p.goto(ford);
    await p.waitForFunction(() => window.__lumiDebug);
    assert.equal(await p.evaluate(() => __lumiDebug.snapshot().map), 'ford');
    assert.equal(await p.evaluate(() => __lumi.G.done), false);
    assert.equal(await p.evaluate(() => __lumi.X.persist()), true);
    assert.deepEqual(await book2(), { v: 2, ford: { stage: 0, visits: 2, pulses: [false, false, false] } });
    assert.equal(await heartSlot(), heartBefore);
    const other = await ctx.newPage();
    await other.goto(server.url + 'atlas.html');
    await other.evaluate(async () => {
      const S = await import('./js/save.js');
      const { heartState } = await import('./js/heart.js');
      await S.wipeMap('heart', S.loadMap('heart', heartState), heartState);
    });
    await p.waitForURL('**/atlas.html');
    assert.deepEqual(errors, []);
    console.log('ford route ok');
  } finally {
    await b.close();
    server.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
