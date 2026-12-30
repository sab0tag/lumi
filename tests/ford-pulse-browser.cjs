const { chromium } = require('playwright');
const assert = require('node:assert/strict');

const heart = { v: 1, stage: 7, visits: 1 };
const book2 = (stage, pulses, visits = 1) => ({ v: 2, ford: { stage, visits, pulses } });

async function openGame(browser, base, { state = book2(1, [false, false, false]), viewport = { width: 960, height: 600 }, touch = false } = {}) {
  const context = await browser.newContext({ viewport, ...(touch ? { isMobile: true, hasTouch: true, deviceScaleFactor: 3 } : {}) });
  await context.addInitScript(
    ({ heart, state }) => {
      try {
        if (sessionStorage.getItem('lumi.pulse-test')) return;
        localStorage.setItem('lumi.heart.v1', JSON.stringify(heart));
        localStorage.setItem('lumi.book2.v2', JSON.stringify({ raw: JSON.stringify(state), legacy: null, generation: null }));
        localStorage.setItem('lumi.quality', 'low');
        sessionStorage.setItem('lumi.pulse-test', '1');
      } catch {
        // about:blank has no storage
      }
    },
    { heart, state },
  );
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push('console: ' + m.text());
  });
  await page.goto(base + 'map.html?m=ford&debug');
  await page.waitForFunction(
    () => window.__lumi && window.__lumi.G && document.querySelector('#go') && !document.querySelector('#go').disabled,
    undefined,
    { timeout: 30000 },
  );
  await page.evaluate(() => window.__lumiDebug?.open(false));
  await page.click('#go');
  await page.waitForFunction(() => window.__lumi.on);
  return { context, page, errors };
}

async function walkToTree(page) {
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
  const distance = await page.evaluate(() => {
    const { W, P } = window.__lumi;
    return Math.hypot(W.TREE.x - P.x, W.TREE.z - P.z);
  });
  assert.ok(distance < 4, `expected to stand within 4 m of the tree, got ${distance.toFixed(2)} m`);
  await page.waitForFunction(() => window.__lumi.G.S.stage >= 1, undefined, { timeout: 5000 });
}

async function liveState(page) {
  return page.evaluate(() => {
    const G = window.__lumi.G;
    return { stage: G.S.stage, pulses: G.S.pulses.slice(), selected: G.selected, confirming: G.confirming, on: window.__lumi.on, done: G.done };
  });
}

const savedBook2 = (page) =>
  page.evaluate(() => {
    const slot = localStorage.getItem('lumi.book2.v2');
    return slot ? JSON.parse(JSON.parse(slot).raw) : null;
  });

const waitSaved = (page, stage, pulses) =>
  page.waitForFunction(
    ([stage, pulses]) => {
      const slot = localStorage.getItem('lumi.book2.v2');
      if (!slot) return false;
      const raw = JSON.parse(JSON.parse(slot).raw);
      return raw.ford.stage === stage && pulses.every((v, i) => raw.ford.pulses[i] === v);
    },
    [stage, pulses],
    { timeout: 20000 },
  );

const waitPressed = (page, index, value = 'true') =>
  page.waitForFunction(
    ([index, value]) => document.getElementById('pulse' + index).getAttribute('aria-pressed') === value,
    [index, value],
    { timeout: 5000 },
  );

const waitDisabled = (page, index, value = true) =>
  page.waitForFunction(
    ([index, value]) => document.getElementById('pulse' + index).disabled === value,
    [index, value],
    { timeout: 10000 },
  );

const measure = async (page, width, height, label) => {
  await page.setViewportSize({ width, height });
  await page.waitForFunction(([w, h]) => innerWidth === w && innerHeight === h, [width, height], { timeout: 5000 });
  const boxes = await page.evaluate(() => {
    const at = (id) => document.getElementById(id).getBoundingClientRect().toJSON();
    return Object.fromEntries(
      ['goal', 'menu', 'say', 'jump', 'act', 'book2-hint', 'pulse0', 'pulse1', 'pulse2'].map((id) => [id, at(id)]),
    );
  });
  for (const [id, r] of Object.entries(boxes)) {
    assert.ok(r.width > 0 && r.height > 0, `${label}: #${id} must be laid out`);
    assert.ok(r.x >= 0 && r.y >= 0 && r.right <= width && r.bottom <= height, `${label}: #${id} leaves ${width}x${height} [${r.x}, ${r.y}, ${r.width}, ${r.height}]`);
  }
  const overlap = (a, b) => !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
  assert.equal(overlap(boxes.act, boxes.say), false, `${label}: #act and #say overlap`);
  for (const hud of ['book2-hint', 'pulse0', 'pulse1', 'pulse2'])
    for (const control of ['goal', 'menu', 'say', 'jump', 'act'])
      assert.equal(overlap(boxes[hud], boxes[control]), false, `${label}: #${hud} overlaps #${control}`);
};

(async () => {
  const server = await (await import('../tools/chrome.js')).serve();
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || undefined,
    args: [...(process.platform === 'darwin' ? ['--use-angle=metal'] : []), '--mute-audio'],
  });
  try {
    // Deliver pagehide after actual publication but before the scene callback.
    // A reload must recover the published version even on the final note.
    for (const index of [0, 2]) {
      const initial = [index === 2, index === 2, false];
      const { page, context, errors } = await openGame(browser, server.url, { state: book2(1, initial) });
      await walkToTree(page);
      await page.evaluate((i) => {
        const put = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, value) {
          const result = put.call(this, key, value);
          if (key === 'lumi.book2.v2' && JSON.parse(JSON.parse(value).raw).ford.pulses[i]) {
            Storage.prototype.setItem = put;
            queueMicrotask(() => {
              window.beforeCommit = !window.__lumi.G.S.pulses[i];
              dispatchEvent(new Event('pagehide'));
              window.exitJobs = Object.keys(localStorage).filter(k => k.startsWith('lumi.exit.'));
            });
          }
          return result;
        };
      }, index);
      await page.keyboard.press(String(index + 1));
      await page.keyboard.press('e');
      await page.waitForFunction(() => window.exitJobs);
      assert.equal(await page.evaluate(() => window.beforeCommit), true);
      assert.deepEqual(await page.evaluate(() => window.exitJobs), []);
      await page.reload();
      await page.waitForFunction(() => window.__lumi?.G);
      const restored = await liveState(page);
      assert.equal(restored.stage, index === 2 ? 2 : 1);
      assert.deepEqual(restored.pulses, [true, index === 2, index === 2]);
      assert.deepEqual(await page.evaluate(async () =>
        (await import('./js/gfx.js')).U.uRest.value.map(v => v.w)),
        index === 2 ? [1, 1, 1, 0] : [1, 0, 0, 0]);
      assert.deepEqual(errors, []);
      await context.close();
    }
    console.log('pagehide preserves first pulse and final stage');

    // ---------- live region, save failure/retry, focus and completion ----------
    const main = await openGame(browser, server.url);
    const p = main.page;
    await walkToTree(p);
    await p.waitForFunction(() => !document.getElementById('book2-pulses').hidden);
    const status = await p.evaluate(() => {
      const s = document.getElementById('book2-status');
      const g = document.getElementById('book2-pulses');
      return {
        exists: !!s,
        role: s?.getAttribute('role'),
        live: s?.getAttribute('aria-live'),
        atomic: s?.getAttribute('aria-atomic'),
        inside: !!g && g.contains(s),
        hidden: s?.hidden,
      };
    });
    assert.deepEqual(status, { exists: true, role: 'status', live: 'polite', atomic: 'true', inside: false, hidden: false });
    assert.equal(await p.getAttribute('#book2-hint', 'aria-live'), null, '#book2-hint must not be a live region');
    assert.equal(await p.getAttribute('#book2-hint', 'role'), null);

    await p.keyboard.press('Digit2');
    await waitPressed(p, 1);
    await p.waitForFunction(() => document.getElementById('book2-status').textContent.includes('Імпульс 2 обрано'));
    assert.equal(await p.evaluate(() => document.activeElement?.id || ''), 'view', 'digit selection must not steal focus');

    // Quota failure: nothing is marked sent, selection stays, and a retry works after storage recovers.
    await p.evaluate(() => {
      window.__setItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (key === 'lumi.book2.v2' || String(key).startsWith('lumi.exit.')) throw new DOMException('Full', 'QuotaExceededError');
        return window.__setItem.call(this, key, value);
      };
    });
    await p.keyboard.press('e');
    await p.waitForFunction(() => document.getElementById('book2-status').textContent === 'Не вдалося зберегти. Спробуй ще раз.');
    let live = await liveState(p);
    assert.equal(live.stage, 1);
    assert.deepEqual(live.pulses, [false, false, false]);
    await p.evaluate(async () => { window.beds = (await import('./js/gfx.js')).U.uRest.value; });
    const radii = () => p.evaluate(() => window.beds.map(v => v.w));
    assert.deepEqual(await radii(), [0, 0, 0, 0]);
    assert.equal(live.selected, 1, 'failed save must keep selection');
    assert.equal(live.confirming, false);
    assert.equal(await p.isDisabled('#pulse1'), false, 'failed send must not disable the button');
    assert.equal(await p.getAttribute('#pulse1', 'aria-pressed'), 'true');
    assert.match(await p.textContent('#say'), /Не вдалося зберегти\. Спробуй ще раз\./);

    await p.evaluate(() => {
      Storage.prototype.setItem = window.__setItem;
    });
    await p.keyboard.press('e');
    await waitDisabled(p, 1);
    await p.waitForFunction(() => window.beds[1].w === 1);
    assert.deepEqual(await radii(), [0, 1, 0, 0]);
    await waitSaved(p, 1, [false, true, false]);
    await p.waitForFunction(() => document.getElementById('book2-status').textContent.includes('Імпульс 2 надіслано'));
    live = await liveState(p);
    assert.deepEqual(live.pulses, [false, true, false]);
    assert.equal(live.selected, -1);
    console.log('desktop: live region, quota failure, retry, selection retained and sent once');

    // Keyboard activation with Space, E from a focused pulse button, then focus moves to the next enabled pulse.
    await p.locator('#pulse0').focus();
    await p.keyboard.press('Space');
    await waitPressed(p, 0);
    assert.equal(await p.evaluate(() => window.__lumi.P.grounded), true, 'Space on a pulse must not jump');
    await p.keyboard.press('e');
    await waitDisabled(p, 0);
    await p.waitForFunction(() => window.beds[0].w === 1);
    assert.deepEqual(await radii(), [1, 1, 0, 0]);
    await waitSaved(p, 1, [true, true, false]);
    await p.waitForFunction(() => document.activeElement?.id === 'pulse2');
    console.log('desktop: Space selects, E sends from a focused button, focus moves to the next enabled pulse');

    // Enter selects the last pulse; completion hides the HUD and moves focus onto the canvas.
    await p.keyboard.press('Enter');
    await waitPressed(p, 2);
    await p.keyboard.press('e');
    await waitDisabled(p, 2);
    await p.waitForFunction(() => window.beds[2].w === 1);
    assert.deepEqual(await radii(), [1, 1, 1, 0]);
    await waitSaved(p, 2, [true, true, true]);
    await p.waitForFunction(() => window.__lumi.G.done && document.getElementById('book2-pulses').hidden);
    await p.waitForFunction(() => document.getElementById('book2-status').textContent === 'Дерево прокинулося!');
    await p.waitForFunction(() => document.activeElement?.id === 'view');
    assert.equal((await liveState(p)).done, true);
    assert.deepEqual(main.errors, [], 'main page errors');
    console.log('desktop: Enter selects last pulse, completion announces, HUD hides and focus falls back to canvas');
    await main.context.close();

    // ---------- mobile layout, including long #say and a selected pulse label ----------
    const mobile = await openGame(browser, server.url, { viewport: { width: 360, height: 640 }, touch: true });
    const m = mobile.page;
    await walkToTree(m);
    await m.waitForFunction(() => !document.getElementById('book2-pulses').hidden);
    assert.doesNotMatch(await m.textContent('#book2-hint'), /\bE\b/, 'touch hint must not ask for E');
    await m.locator('#pulse1').tap();
    await waitPressed(m, 1);
    await m.evaluate(() => window.__lumi.X.say('Перейди струмок по каменях до золотого дерева. Імпульси 1, 2, 3 — вибір, E — надіслати біля дерева.', 120));
    await m.waitForTimeout(650);
    await measure(m, 360, 640, '360x640');
    await measure(m, 390, 844, '390x844');
    const removed = await m.evaluate(() => {
      window.__lumi.hud.destroy();
      return {
        root: !!document.getElementById('book2-pulses'),
        style: !!document.getElementById('book2-pulses-style'),
        status: !!document.getElementById('book2-status'),
      };
    });
    assert.deepEqual(removed, { root: false, style: false, status: false });
    assert.deepEqual(mobile.errors, [], 'mobile page errors');
    console.log('mobile: 360x640 and 390x844 fit (#act vs #say included), touch hint avoids E, destroy removes HUD nodes');
    await mobile.context.close();

    // ---------- reset during a pending save, then a stale failure ----------
    const race = await openGame(browser, server.url);
    const q = race.page;
    await walkToTree(q);
    await q.evaluate(() => {
      window.__originalStore = window.__lumi.X.store;
      window.__lumi.X.store = async (next, failure) => {
        const pulses = next?.ford?.pulses;
        if (Array.isArray(pulses) && pulses.filter(Boolean).length === 1) {
          await new Promise((resolve) => {
            window.__releasePulse = resolve;
          });
          return false;
        }
        return window.__originalStore(next, failure);
      };
    });
    await q.keyboard.press('Digit2');
    await waitPressed(q, 1);
    await q.keyboard.press('e');
    await q.waitForFunction(() => typeof window.__releasePulse === 'function');
    await q.click('#menu');
    await q.waitForFunction(() => !window.__lumi.on);
    await q.click('#again');
    await q.click('#again');
    await q.waitForFunction(() => window.__lumi.on && window.__lumi.G.S.stage === 0, undefined, { timeout: 15000 });
    await q.evaluate(() => window.__releasePulse());
    await q.waitForTimeout(300);
    live = await liveState(q);
    assert.equal(live.stage, 0, 'a reset during a pending save wins');
    assert.deepEqual(live.pulses, [false, false, false]);
    assert.equal(live.selected, -1);
    assert.equal(live.on, true);
    await q.evaluate(() => {
      window.__lumi.X.store = window.__originalStore;
    });

    await walkToTree(q);
    await q.evaluate(() => {
      window.__stale = window.__lumi.X.stale;
      window.__store = window.__lumi.X.store;
      window.__lumi.X.stale = () => true;
      window.__lumi.X.store = async () => false;
    });
    await q.keyboard.press('Digit1');
    await waitPressed(q, 0);
    await q.keyboard.press('e');
    await q.waitForFunction(() => document.getElementById('book2-status').textContent.includes('в іншій вкладці'));
    live = await liveState(q);
    assert.deepEqual(live.pulses, [false, false, false]);
    assert.equal(live.selected, 0);
    assert.equal(await q.isDisabled('#pulse0'), false);
    await q.evaluate(() => {
      window.__lumi.X.stale = window.__stale;
      window.__lumi.X.store = window.__store;
    });
    assert.deepEqual(race.errors, [], 'race page errors');
    console.log('desktop: pending pulse store cannot mutate a reset scene; stale failure shows reload message');
    await race.context.close();

    // ---------- a queued pause/autosave must wait for an in-flight confirmation ----------
    const barrier = await openGame(browser, server.url);
    const w = barrier.page;
    await walkToTree(w);
    await w.evaluate(() => {
      const G = window.__lumi.G,
        next = G.stateWith({ stage: 1, pulses: [false, true, false] });
      window.__pulseSaved = new Promise((resolve) => {
        window.__releasePulseSaved = resolve;
      });
      window.__barrierStore = window.__lumi.X.store(next, 'Не вдалося зберегти.', async () => {
        await window.__pulseSaved;
        G.S.stage = 1;
        G.S.pulses = [false, true, false];
        G.selected = -1;
      });
      // persist() must not snapshot G before the queued confirmation callback commits.
      window.__barrierPersist = window.__lumi.X.persist('Не вдалося зберегти.');
    });
    await w.waitForFunction(() => {
      const slot = localStorage.getItem('lumi.book2.v2');
      if (!slot) return false;
      const raw = JSON.parse(JSON.parse(slot).raw);
      return raw.ford.pulses[1] === true;
    });
    await w.evaluate(() => window.__releasePulseSaved());
    await w.evaluate(() => Promise.all([window.__barrierStore, window.__barrierPersist]));
    assert.deepEqual((await savedBook2(w)).ford.pulses, [false, true, false], 'pause/autosave must not roll back a confirmed pulse');
    assert.equal((await savedBook2(w)).ford.stage, 1);
    assert.deepEqual(barrier.errors, [], 'barrier page errors');
    console.log('desktop: queued persist waits for an in-flight confirmation and keeps its pulse');
    await barrier.context.close();

    // ---------- Heart -> Ford with partial pulses must use the progress message ----------
    const heartCtx = await browser.newContext({ viewport: { width: 960, height: 600 } });
    await heartCtx.addInitScript(
      ({ heart, state }) => {
        try {
          if (sessionStorage.getItem('lumi.cross-test')) return;
          localStorage.setItem('lumi.heart.v1', JSON.stringify(heart));
          localStorage.setItem('lumi.book2.v2', JSON.stringify({ raw: JSON.stringify(state), legacy: null, generation: null }));
          localStorage.setItem('lumi.quality', 'low');
          sessionStorage.setItem('lumi.cross-test', '1');
        } catch {
          // about:blank has no storage
        }
      },
      { heart, state: book2(1, [true, false, false]) },
    );
    const h = await heartCtx.newPage();
    h.setDefaultTimeout(20000);
    const herr = [];
    h.on('pageerror', (e) => herr.push(e.message));
    h.on('console', (msg) => {
      if (msg.type() === 'error') herr.push(msg.text());
    });
    await h.goto(server.url + 'map.html?m=heart&debug');
    await h.waitForFunction(() => window.__lumi && window.__lumi.G && document.querySelector('#go') && !document.querySelector('#go').disabled, undefined, { timeout: 30000 });
    await h.evaluate(() => window.__lumiDebug?.open(false));
    await h.click('#go');
    await h.waitForFunction(() => window.__lumi.on);
    await h.click('#menu');
    await h.locator('#ford').waitFor({ state: 'visible', timeout: 15000 });
    await h.click('#ford');
    await h.waitForFunction(() => !document.body.classList.contains('heart') && window.__lumi?.G?.S?.pulses, undefined, { timeout: 30000 });
    await h.waitForFunction(() => document.getElementById('say').textContent.includes('Лишилося імпульсів: 2'), undefined, { timeout: 5000 });
    assert.equal(await h.evaluate(() => window.__lumi.G.S.stage), 1);
    assert.deepEqual(await h.evaluate(() => window.__lumi.G.S.pulses), [true, false, false]);
    assert.equal(await h.isVisible('#book2-pulses'), false, 'HUD stays hidden at the bank');
    assert.deepEqual(herr, [], 'heart -> ford page errors');
    console.log('heart -> ford: partial progress message names the remaining pulses; HUD starts hidden');
    await heartCtx.close();

    console.log('ford pulse browser flow OK');
  } finally {
    for (const context of browser.contexts()) await context.close().catch(() => {});
    await browser.close();
    server.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
