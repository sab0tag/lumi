// Browser contract test for the Book II Stage 2 pulse HUD.
// Run from the workspace: node tests/book2-hud-browser.cjs
// No files are written; the expected HUD is created by the game under test.
//
// State: stage 0 — tree not reached; stage 1 — reached, pulses incomplete;
// stage 2 — all three pulses done. Book II raw is v2
// { ford: { stage, visits, pulses } }. The HUD is shown only near the golden
// tree while stage === 1, playing, and pause/menu is closed.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const KEEP = ['goal', 'menu', 'say', 'act', 'jump'];
const HUD = ['book2-hint', 'pulse0', 'pulse1', 'pulse2'];

/** Seeds the two saves once per tab, before the game modules run. */
function seedScript({ stage, version = 2 }) {
  const flag = 'lumi.book2hud.seeded';
  try {
    if (sessionStorage.getItem(flag)) return;
    if (!localStorage.getItem('lumi.heart.v1') && !localStorage.getItem('lumi.heart.v2'))
      localStorage.setItem('lumi.heart.v1', JSON.stringify({ v: 1, stage: 7, visits: 1 }));
    if (!localStorage.getItem('lumi.book2.v2')) {
      const raw =
        version === 1
          ? { v: 1, ford: { stage, visits: 1 } }
          : { v: 2, ford: { stage, visits: 1, pulses: [false, false, false] } };
      localStorage.setItem(
        'lumi.book2.v2',
        JSON.stringify({ raw: JSON.stringify(raw), legacy: null, generation: null }),
      );
    }
    sessionStorage.setItem(flag, '1');
  } catch {
    // The initial about:blank document has no storage; the real navigation seeds it.
  }
}

const rect = (r) => `[${r.x.toFixed(1)}, ${r.y.toFixed(1)}, ${r.width.toFixed(1)}, ${r.height.toFixed(1)}]`;
const overlaps = (a, b) =>
  !(a.right <= b.left + 0.5 || b.right <= a.left + 0.5 || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5);

async function openGame(
  browser,
  base,
  stage,
  { viewport = { width: 960, height: 600 }, touch = false, version = 2 } = {},
) {
  const context = await browser.newContext({
    viewport,
    ...(touch ? { isMobile: true, hasTouch: true, deviceScaleFactor: 3 } : {}),
  });
  await context.addInitScript(seedScript, { stage, version });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + (e.stack || e.message)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push('console: ' + m.text());
  });
  await page.goto(base + 'map.html?m=ford&debug');
  await page.waitForFunction(
    () => window.__lumi && window.__lumi.G && document.querySelector('#go') && !document.querySelector('#go').disabled,
    undefined,
    { timeout: 30000 },
  );
  // The debug panel opens by default on desktop and would intercept game controls.
  await page.evaluate(() => window.__lumiDebug?.open(false));
  return { context, page, errors };
}

async function startGame(page) {
  await page.click('#go');
  await page.waitForFunction(() => window.__lumi && window.__lumi.on && window.__lumi.G);
}

/**
 * Moves the player to the golden tree using the game's public debug drive hook.
 * Only movement is driven; pulses are never changed here.
 */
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
  assert.ok(distance < 4, `expected to stand within 4 m of the golden tree, got ${distance.toFixed(2)} m`);
  await page.waitForFunction(() => window.__lumi.G.S.stage >= 1, undefined, { timeout: 5000 });
}

/** Walks away with real held movement keys, staying grounded. */
async function walkAwayFromTree(page) {
  await page.keyboard.down('s');
  try {
    await page.waitForFunction(
      () => {
        const { W, P } = window.__lumi;
        return Math.hypot(W.TREE.x - P.x, W.TREE.z - P.z) > 5.5;
      },
      undefined,
      { timeout: 10000 },
    );
  } finally {
    await page.keyboard.up('s');
  }
  await page.waitForFunction(() => window.__lumi.P.grounded, undefined, { timeout: 5000 });
}

const attr = (page, id, name) =>
  page.evaluate(
    ([id, name]) => {
      const el = document.getElementById(id);
      return el ? el.getAttribute(name) : null;
    },
    [id, name],
  );

const disabled = (page, id) =>
  page.evaluate((id) => {
    const el = document.getElementById(id);
    return el ? el.disabled : null;
  }, id);

const waitAttr = (page, id, name, value) =>
  page.waitForFunction(
    ([id, name, value]) => {
      const el = document.getElementById(id);
      return !!el && el.getAttribute(name) === value;
    },
    [id, name, value],
    { timeout: 5000 },
  );

const waitDisabled = (page, id, value = true) =>
  page.waitForFunction(
    ([id, value]) => {
      const el = document.getElementById(id);
      return !!el && el.disabled === value;
    },
    [id, value],
    { timeout: 10000 },
  );

const pressedStates = (page) =>
  page.evaluate(() => [0, 1, 2].map((i) => document.getElementById('pulse' + i)?.getAttribute('aria-pressed')));

async function assertNoSelection(page, why) {
  await page
    .waitForFunction(
      () =>
        [0, 1, 2].every((i) => {
          const el = document.getElementById('pulse' + i);
          return !!el && el.getAttribute('aria-pressed') === 'false';
        }),
      undefined,
      { timeout: 5000 },
    )
    .catch(() => {});
  assert.deepEqual(await pressedStates(page), ['false', 'false', 'false'], `${why}: selection should be cleared`);
}

const liveFord = (page) =>
  page.evaluate(() => {
    const G = window.__lumi.G;
    return {
      stage: G.S.stage,
      pulses: Array.isArray(G.S.pulses) ? G.S.pulses.slice() : null,
      done: !!G.done,
      on: !!window.__lumi.on,
    };
  });

async function expectLive(page, stage, pulses, done) {
  const live = await liveFord(page);
  assert.equal(live.stage, stage, 'ford stage');
  assert.deepEqual(live.pulses, pulses, 'ford pulses');
  assert.equal(live.done, done, 'ford done');
  return live;
}

async function waitLive(page, stage, pulses, done) {
  await page.waitForFunction(
    ([stage, pulses, done]) => {
      const G = window.__lumi && window.__lumi.G;
      return (
        !!G &&
        G.S.stage === stage &&
        Array.isArray(G.S.pulses) &&
        G.S.pulses.length === 3 &&
        pulses.every((value, i) => G.S.pulses[i] === value) &&
        !!G.done === done
      );
    },
    [stage, pulses, done],
    { timeout: 10000 },
  );
}

/** The parsed Book II save payload (the JSON string inside the v2 envelope). */
const savedBook2 = (page) =>
  page.evaluate(() => {
    const slot = localStorage.getItem('lumi.book2.v2');
    if (!slot) return null;
    try {
      return JSON.parse(JSON.parse(slot).raw);
    } catch {
      return null;
    }
  });

const waitSavedBook2 = (page, version, stage, pulses) =>
  page.waitForFunction(
    ([version, stage, pulses]) => {
      const slot = localStorage.getItem('lumi.book2.v2');
      if (!slot) return false;
      try {
        const raw = JSON.parse(JSON.parse(slot).raw);
        return (
          !!raw &&
          raw.v === version &&
          !!raw.ford &&
          raw.ford.stage === stage &&
          Array.isArray(raw.ford.pulses) &&
          raw.ford.pulses.length === 3 &&
          pulses.every((value, i) => raw.ford.pulses[i] === value)
        );
      } catch {
        return false;
      }
    },
    [version, stage, pulses],
    { timeout: 20000 },
  );

async function waitHud(page, visible) {
  const state = visible ? 'visible' : 'hidden';
  await page.locator('#book2-pulses').waitFor({ state, timeout: 5000 });
  await page.locator('#book2-hint').waitFor({ state, timeout: 5000 });
}

async function assertHudShown(page, why = '') {
  await waitHud(page, true);
  assert.equal(await page.isVisible('#book2-pulses'), true, `${why}: #book2-pulses should be visible`);
  assert.equal(await page.isVisible('#book2-hint'), true, `${why}: #book2-hint should be visible`);
}

async function assertHudHidden(page, why = '') {
  await waitHud(page, false);
  assert.equal(await page.isVisible('#book2-pulses'), false, `${why}: #book2-pulses should be hidden`);
  assert.equal(await page.isVisible('#book2-hint'), false, `${why}: #book2-hint should be hidden`);
}

/** Public HUD structure and ARIA contract, with nothing selected or sent. */
async function assertHudContract(page) {
  await assertHudShown(page, 'stage 1 near the tree, pulses unsent');
  const hud = await page.evaluate(() => {
    const group = document.getElementById('book2-pulses');
    const hint = document.getElementById('book2-hint');
    return {
      group: group && { role: group.getAttribute('role'), label: group.getAttribute('aria-label') },
      hint: hint ? hint.textContent.trim() : '',
      buttons: [0, 1, 2].map((i) => {
        const el = document.getElementById('pulse' + i);
        if (!el) return null;
        return {
          data: el.getAttribute('data-pulse'),
          text: el.textContent.trim(),
          label: el.getAttribute('aria-label'),
          pressed: el.getAttribute('aria-pressed'),
          disabled: el.disabled,
          tag: el.tagName,
          inGroup: !!group && group.contains(el),
          visible: !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length),
        };
      }),
    };
  });
  assert.equal(hud.group && hud.group.role, 'group', '#book2-pulses role');
  assert.equal(hud.group && hud.group.label, 'Імпульси', '#book2-pulses aria-label');
  assert.ok(hud.hint.length > 0, '#book2-hint must contain a hint');
  hud.buttons.forEach((button, i) => {
    assert.ok(button, `#pulse${i} must exist`);
    assert.equal(button.tag, 'BUTTON', `#pulse${i} should be a button`);
    assert.equal(button.data, String(i), `#pulse${i} data-pulse`);
    assert.equal(button.text, String(i + 1), `#pulse${i} visible label`);
    assert.equal(button.label, 'Імпульс ' + (i + 1), `#pulse${i} aria-label`);
    assert.equal(button.pressed, 'false', `#pulse${i} starts unpressed`);
    assert.equal(button.disabled, false, `#pulse${i} starts enabled`);
    assert.equal(button.visible, true, `#pulse${i} must be visible`);
    assert.equal(button.inGroup, true, `#pulse${i} must be inside #book2-pulses`);
  });
}

async function assertStaticLabels(page) {
  for (let i = 0; i < 3; i++) {
    assert.equal(await attr(page, 'pulse' + i, 'data-pulse'), String(i), `#pulse${i} id/data-pulse must stay static`);
    assert.equal(
      await attr(page, 'pulse' + i, 'aria-label'),
      'Імпульс ' + (i + 1),
      `#pulse${i} aria-label must stay static`,
    );
  }
}

async function selectByKey(page, index) {
  await page.keyboard.press('Digit' + (index + 1));
  await waitAttr(page, 'pulse' + index, 'aria-pressed', 'true');
}

async function showSay(page) {
  // Use the game's existing say UI so #say is laid out with real wrapped text.
  // This changes no quest state and no save.
  await page.evaluate(() =>
    window.__lumi.X.say(
      'Перейди струмок по каменях до золотого дерева. Імпульси 1, 2, 3 — вибір, E — надіслати біля дерева.',
      120,
    ),
  );
  await page.waitForTimeout(650);
}

/**
 * Every existing control and every pulse control must fit the viewport.
 * Pulse buttons and the hint must also not overlap each other or any existing
 * control. Check the action button against every other control as well.
 */
async function measureLayout(page, width, height, label) {
  const ids = [...KEEP, ...HUD];
  const rects = await page.evaluate((ids) => {
    const out = {};
    for (const id of ids) {
      const el = document.getElementById(id);
      out[id] = el ? el.getBoundingClientRect().toJSON() : null;
    }
    return out;
  }, ids);
  for (const id of ids) {
    const r = rects[id];
    assert.ok(r, `${label}: #${id} must exist`);
    assert.ok(r.width > 0 && r.height > 0, `${label}: #${id} must be laid out, got ${rect(r)}`);
    assert.ok(
      r.x >= -0.5 && r.y >= -0.5 && r.right <= width + 0.5 && r.bottom <= height + 0.5,
      `${label}: #${id} leaves ${width}x${height}, got ${rect(r)}`,
    );
  }
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const a = ids[i],
        b = ids[j];
      if (!HUD.includes(a) && !HUD.includes(b) && a !== 'act' && b !== 'act') continue;
      assert.equal(
        overlaps(rects[a], rects[b]),
        false,
        `${label}: #${a} ${rect(rects[a])} overlaps #${b} ${rect(rects[b])}`,
      );
    }
  }
  console.log(
    label,
    ['book2-hint', 'pulse0', 'pulse1', 'pulse2', 'act', 'goal', 'menu', 'say', 'jump']
      .map((id) => `${id}=${rect(rects[id])}`)
      .join(' '),
  );
  return rects;
}

(async () => {
  const server = await (await import('../tools/chrome.js')).serve();
  let browser;
  try {
    browser = await chromium.launch({
      executablePath: process.env.CHROME || undefined,
      args: [...(process.platform === 'darwin' ? ['--use-angle=metal'] : []), '--mute-audio'],
    });

    // ---------- 1–3, 5: desktop, save, reload, pause, stage 0, far E ----------
    const desktop = await openGame(browser, server.url, 1);
    const p = desktop.page;
    const heartBytes = () =>
      p.evaluate(() => ({
        v1: localStorage.getItem('lumi.heart.v1'),
        v2: localStorage.getItem('lumi.heart.v2'),
      }));
    const heartBefore = await heartBytes();
    assert.ok(
      heartBefore.v1 && JSON.parse(heartBefore.v1).stage === 7,
      'the seeded Heart chapter must be stage 7',
    );

    // The HUD belongs to play near the tree, not to the intro or the bank.
    await assertHudHidden(p, 'intro');
    await startGame(p);
    await assertHudHidden(p, 'stage 1 on the bank, outside the tree radius');

    // Away from the tree, keys must not select/send, and #act (if shown) must not advance.
    await p.keyboard.press('Digit2');
    await p.keyboard.press('e');
    await p.waitForTimeout(300);
    await expectLive(p, 1, [false, false, false], false);
    if (await p.isVisible('#act')) {
      await p.click('#act');
      await p.waitForTimeout(200);
      await expectLive(p, 1, [false, false, false], false);
    }
    const seededSaved = await savedBook2(p);
    assert.equal(seededSaved.v, 2, 'seed and active raw must be v2');
    assert.equal(seededSaved.ford.stage, 1, 'far E must not change the saved stage');
    assert.deepEqual(seededSaved.ford.pulses, [false, false, false], 'far E must not change saved pulses');

    await walkToTree(p);
    await waitLive(p, 1, [false, false, false], false);
    await assertHudContract(p);
    console.log('desktop: HUD hidden on the bank, visible + ARIA-correct near golden tree');

    // A focused pulse button must also activate from the keyboard (not only Digit keys).
    await p.locator('#pulse0').focus();
    await p.keyboard.press('Space');
    await waitAttr(p, 'pulse0', 'aria-pressed', 'true');
    assert.equal(await disabled(p, 'pulse0'), false, 'Space on a focused pulse selects without sending');
    await expectLive(p, 1, [false, false, false], false);
    await p.locator('#pulse1').focus();
    await p.keyboard.press('Enter');
    await waitAttr(p, 'pulse1', 'aria-pressed', 'true');
    assert.equal(await disabled(p, 'pulse1'), false, 'Enter on a focused pulse selects without sending');
    await expectLive(p, 1, [false, false, false], false);
    await p.waitForFunction(() => window.__lumi.P.grounded, undefined, { timeout: 5000 });
    console.log('desktop: Space and Enter activate focused pulse buttons without sending');

    // Pause hides the HUD and ignores selection/confirmation keys.
    await p.click('#menu');
    await p.locator('#pause').waitFor({ state: 'visible' });
    assert.equal(await p.evaluate(() => window.__lumi.on), false, 'menu should pause play');
    await assertHudHidden(p, 'pause');
    await p.keyboard.press('Digit1');
    await p.keyboard.press('e');
    await p.waitForTimeout(250);
    await expectLive(p, 1, [false, false, false], false);
    // Escape closes the pause menu; the pre-existing sound diagnostics panel
    // overlaps #back on desktop and is unrelated to this contract.
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => window.__lumi.on);
    await assertHudShown(p, 'resumed near tree');
    console.log('desktop: HUD hidden while paused; paused keys ignored');

    // Moving away hides the HUD and clears selection; E far away cannot send.
    await selectByKey(p, 1);
    await walkAwayFromTree(p);
    await assertHudHidden(p, 'far from tree');
    await p.keyboard.press('e');
    await p.waitForTimeout(300);
    await expectLive(p, 1, [false, false, false], false);
    await walkToTree(p);
    await assertHudShown(p, 'back near tree');
    await assertNoSelection(p, 'after leaving the tree radius');
    await expectLive(p, 1, [false, false, false], false);
    console.log('desktop: HUD hidden and selection cleared while far; far E cannot send');

    // Send pulse 2 (Digit2 + E), then pulse 1 (Digit1 + E), then pulse 3 (#act).
    // Confirm only after the successful persistence, so retryable saves cannot race.
    await selectByKey(p, 1);
    await p.keyboard.press('e');
    await waitDisabled(p, 'pulse1', true);
    await waitLive(p, 1, [false, true, false], false);
    await waitSavedBook2(p, 2, 1, [false, true, false]);
    assert.equal(await disabled(p, 'pulse0'), false);
    assert.equal(await disabled(p, 'pulse2'), false);
    assert.equal((await liveFord(p)).pulses.filter(Boolean).length, 1, 'one send increments once');

    // A repeated confirm must not send pulse 2 again.
    await p.keyboard.press('e');
    await p.waitForTimeout(250);
    await expectLive(p, 1, [false, true, false], false);
    assert.equal((await liveFord(p)).pulses.filter(Boolean).length, 1, 'duplicate E must not increment');
    console.log('desktop: pulse 2 selected/sent and persisted, duplicate confirm ignored');

    await selectByKey(p, 0);
    await p.keyboard.press('e');
    await waitDisabled(p, 'pulse0', true);
    await waitLive(p, 1, [true, true, false], false);
    await waitSavedBook2(p, 2, 1, [true, true, false]);
    console.log('desktop: pulse 1 selected/sent in any order and persisted');

    await selectByKey(p, 2);
    await p.locator('#act').waitFor({ state: 'visible', timeout: 5000 });
    await p.click('#act');
    await waitDisabled(p, 'pulse2', true);
    await waitLive(p, 2, [true, true, true], true);
    await assertHudHidden(p, 'all pulses done while playing');
    await waitSavedBook2(p, 2, 2, [true, true, true]);
    const savedDone = await savedBook2(p);
    assert.equal(savedDone.v, 2, 'saved Book II raw version after all pulses');
    assert.equal(savedDone.ford.stage, 2, 'saved stage becomes 2 after all pulses');
    assert.deepEqual(savedDone.ford.pulses, [true, true, true], 'saved pulses after all sends');
    assert.ok(Number.isInteger(savedDone.ford.visits) && savedDone.ford.visits >= 1, 'saved visits');
    assert.equal(await p.evaluate(() => window.__lumi.G.done), true, 'G.done after all pulses');
    await assertStaticLabels(p);

    await p.locator('#pause').waitFor({ state: 'visible', timeout: 20000 });
    assert.equal(await p.evaluate(() => window.__lumi.on), false, 'end pause should stop play');
    const endReport = await p.textContent('#rep');
    assert.match(endReport, /Скляний брід/, 'end report names the ford');
    assert.match(endReport, /Пройдено/, 'end report marks the ford done');
    assert.equal(await p.evaluate(() => window.__lumi.G.report()[0][1]), 'Пройдено');
    await assertHudHidden(p, 'end pause');
    console.log('desktop: pulse 3 sent via #act; saved v2 stage 2; end report Пройдено; HUD hidden');

    // Reload: stage 2 is still done, the HUD stays hidden, Heart bytes are untouched.
    await p.reload();
    await p.waitForFunction(
      () =>
        window.__lumi &&
        window.__lumi.G &&
        document.querySelector('#go') &&
        !document.querySelector('#go').disabled,
      undefined,
      { timeout: 30000 },
    );
    assert.equal(await p.evaluate(() => window.__lumi.G.done), true, 'reloaded stage 2 must be done');
    assert.equal(await p.textContent('#go'), 'Повернутися');
    await assertHudHidden(p, 'reloaded intro');
    await startGame(p);
    await expectLive(p, 2, [true, true, true], true);
    await assertHudHidden(p, 'stage 2 while playing');
    await p.click('#menu');
    await p.locator('#pause').waitFor({ state: 'visible' });
    assert.match(await p.textContent('#rep'), /Пройдено/, 'reload report marks the ford done');
    const afterReload = await savedBook2(p);
    assert.equal(afterReload.v, 2);
    assert.equal(afterReload.ford.stage, 2);
    assert.deepEqual(afterReload.ford.pulses, [true, true, true]);
    assert.deepEqual(await heartBytes(), heartBefore, 'Heart slot bytes must not change');
    assert.deepEqual(desktop.errors, [], 'desktop page/console errors');
    console.log('desktop: reload resumes stage 2 done, HUD hidden, report Пройдено, Heart bytes unchanged');
    await desktop.context.close();

    // ---------- 5: a fresh stage 0 keeps the HUD hidden, even near the tree, until it is reached ----------
    const zero = await openGame(browser, server.url, 0);
    const z = zero.page;
    await assertHudHidden(z, 'stage 0 intro');
    await startGame(z);
    await assertHudHidden(z, 'stage 0 playing');
    await z.keyboard.press('e');
    await z.waitForTimeout(200);
    await expectLive(z, 0, [false, false, false], false);
    await walkToTree(z);
    await z.waitForFunction(() => window.__lumi.G.S.stage === 1, undefined, { timeout: 5000 });
    await z.waitForFunction(() => document.querySelector('#pulse0'), undefined, { timeout: 5000 });
    await expectLive(z, 1, [false, false, false], false);
    await assertHudContract(z);
    assert.deepEqual(zero.errors, [], 'stage 0 page/console errors');
    console.log('stage 0: HUD hidden before stage 1; appears on reaching the tree');
    await zero.context.close();

    // ---------- legacy v1 stage 1 without pulses: migrates to v2 stage 1 + three false ----------
    const legacy = await openGame(browser, server.url, 1, { version: 1 });
    const l = legacy.page;
    await expectLive(l, 1, [false, false, false], false);
    await startGame(l);
    await assertHudHidden(l, 'legacy v1 far from tree');
    await walkToTree(l);
    await expectLive(l, 1, [false, false, false], false);
    await assertHudContract(l);
    await l.click('#menu');
    await l.locator('#pause').waitFor({ state: 'visible' });
    await assertHudHidden(l, 'legacy pause');
    await waitSavedBook2(l, 2, 1, [false, false, false]);
    assert.equal(await l.evaluate(() => window.__lumi.G.done), false, 'legacy stage 1 still needs pulses');
    assert.deepEqual(legacy.errors, [], 'legacy page/console errors');
    console.log('legacy v1: loads as v2 stage 1 + three false, HUD appears at the tree, save upgrades to v2');
    await legacy.context.close();

    // ---------- 4: touch layout at both phones and touch-driven confirmation ----------
    const mobile = await openGame(browser, server.url, 1, {
      viewport: { width: 360, height: 640 },
      touch: true,
    });
    const m = mobile.page;
    await startGame(m);
    await assertHudHidden(m, 'mobile far from tree');
    await walkToTree(m);
    await assertHudContract(m);

    await m.setViewportSize({ width: 640, height: 360 });
    await m.locator('#pulse0').tap();
    await waitAttr(m, 'pulse0', 'aria-pressed', 'true');
    await showSay(m);
    await measureLayout(m, 640, 360, '640x360');
    await m.setViewportSize({ width: 360, height: 640 });
    await m.locator('#pulse1').tap();
    await waitAttr(m, 'pulse1', 'aria-pressed', 'true');
    assert.equal(await disabled(m, 'pulse1'), false, 'a tap selects a pulse without sending it');
    await expectLive(m, 1, [false, false, false], false);
    await m.locator('#act').waitFor({ state: 'visible', timeout: 5000 });
    await showSay(m);
    const boxes360 = await measureLayout(m, 360, 640, '360x640');
    for (const id of HUD) assert.ok(boxes360[id].width > 0, `360x640: #${id} is visible`);
    await m.locator('#act').tap();
    await waitDisabled(m, 'pulse1', true);
    await waitLive(m, 1, [false, true, false], false);
    await waitSavedBook2(m, 2, 1, [false, true, false]);
    console.log('mobile: 360x640 layout fits/no overlap; tap pulse 2 + #act confirms');

    await m.setViewportSize({ width: 390, height: 844 });
    await m.waitForFunction(() => innerWidth === 390 && innerHeight === 844, undefined, { timeout: 5000 });
    await m.locator('#pulse2').tap();
    await waitAttr(m, 'pulse2', 'aria-pressed', 'true');
    await m.locator('#act').waitFor({ state: 'visible', timeout: 5000 });
    await showSay(m);
    const boxes390 = await measureLayout(m, 390, 844, '390x844');
    for (const id of HUD) assert.ok(boxes390[id].width > 0, `390x844: #${id} is visible`);
    await m.locator('#act').tap();
    await waitDisabled(m, 'pulse2', true);
    await waitLive(m, 1, [false, true, true], false);
    await waitSavedBook2(m, 2, 1, [false, true, true]);
    await assertStaticLabels(m);
    assert.deepEqual(mobile.errors, [], 'mobile page/console errors');
    console.log('mobile: 390x844 layout fits/no overlap; tap pulse 3 + #act confirms');
    await mobile.context.close();

    console.log('book2 pulse HUD browser contract OK');
  } finally {
    if (browser) {
      for (const context of browser.contexts()) await context.close().catch(() => {});
      await browser.close().catch(() => {});
    }
    server.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
