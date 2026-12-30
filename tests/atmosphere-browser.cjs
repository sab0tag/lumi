// A2.0-01: фіксовані кадри й регресії атмосферного профілю поляни Великого Дерева (?atmo=tree).
// OUT=/tmp/lumi-atmo-evidence BASE_WEB=/path/to/web@906f22e node tests/atmosphere-browser.cjs
// Без BASE_WEB порівняння з базовим комітом пропускається (але off/on і регресії все одно перевіряються).
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const OUT = process.env.OUT || '/tmp/lumi-atmo-evidence';
const BASE_WEB = process.env.BASE_WEB || '';
fs.mkdirSync(OUT, { recursive: true });
// Фінальний стан: усі три камені, пісня Дерева, усі спогади. Позиція не зберігається.
const SAVE = JSON.stringify({ v: 1, stones: [0, 1, 2], finale: true, memories: [0, 1, 2], orbs: [], blossoms: [], bonds: {}, visits: 1, pos: null, mute: true });
const TOL = 2 / 255 * 255; // допуск на канал (2/255) для детермінованого рендера
const LIMIT = 0.002; // 0.2 % пікселів (docs/review-1.1.md:81)

const meanAbsDiff = (a, b) => {
  let sum = 0;
  for (let i = 0; i < a.length; i += 4) sum += (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])) / 3;
  return +(sum / (a.length / 4)).toFixed(2);
};

const diffFraction = (a, b, tol = 2.01) => {
  assert.equal(a.length, b.length, 'buffers must have same size');
  let bad = 0;
  const n = a.length / 4;
  for (let i = 0; i < a.length; i += 4) {
    if (Math.abs(a[i] - b[i]) > tol || Math.abs(a[i + 1] - b[i + 1]) > tol || Math.abs(a[i + 2] - b[i + 2]) > tol) bad++;
  }
  return bad / n;
};

async function openPage(browser, origin, { query = '', profile = 'high', mobile = false, reducedMotion = null } = {}) {
  const ctx = await browser.newContext({
    viewport: mobile ? { width: 844, height: 390 } : { width: 1280, height: 720 },
    deviceScaleFactor: mobile ? 2 : 1,
    isMobile: mobile,
    hasTouch: mobile,
    ...(reducedMotion ? { reducedMotion } : {}),
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 400)); });
  await page.addInitScript(({ profile, SAVE }) => {
    // Детермінований PRNG для косметики (блимання, метелики, іскри), щоб кадри можна було порівнювати.
    let seed = 0x12345678;
    Math.random = () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
    localStorage['lumi.quality'] = profile;
    localStorage['lumi.v1'] = SAVE;
  }, { profile, SAVE });
  await page.goto(origin + 'index.html' + query);
  await page.waitForFunction(() => !!window.__lumi?.s, null, { timeout: 120000 });
  await page.evaluate(() => { const L = __lumi; L.begin(); L.hold(true); L.run(6); });
  return { ctx, page, errors };
}

/** Детерміновані фіксовані сцени (камери як у tests/browser.py, але без залежності від випадкових подій). */
async function setScene(page, name) {
  await page.evaluate((name) => {
    const L = __lumi, S = L.s.S;
    L.hold(true);
    // Кожна сцена самодостатня: стан і час не залежать від попередньої сцени.
    S.stones = [0, 1, 2]; S.memories = [0, 1, 2];
    [0, 1, 2].forEach((i) => Object.assign(L.s.rest[i], { r: 40, to: 40 }));
    if (name === 'dawn' || name === 'treebeam') {
      // До пісні Дерева: профіль не має бути активним.
      S.finale = false;
      Object.assign(L.s.rest[3], { r: 0, to: 0 });
    } else {
      // Фінал: усі камені, пісня Дерева, dawn -> 1.
      S.finale = true;
      Object.assign(L.s.rest[3], { r: 330, to: 330 });
    }
    if (name === 'dawn') { L.run(14); L.tp(1, 48); L.cam(Math.PI, 0.14, 7); L.run(1); }
    else if (name === 'treebeam') { L.tp(-38, -92); L.run(9); L.cam(Math.atan2(38, 84), 0.02, 7); }
    else if (name === 'finale') { L.run(14); L.tp(1.5, 6); L.cam(Math.PI, 0.10, 7); L.run(2); }
    else { L.run(14); L.tp(1, 48); L.cam(Math.PI, 0.14, 7); L.run(1); }
    L.draw(6);
  }, name);
}

async function capturePixels(page) {
  return page.evaluate(() => {
    const L = __lumi, gl = document.getElementById('view').getContext('webgl2');
    L.draw(1);
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, buf = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    let r = 0, g = 0, b = 0, mx = 0, clipped = 0;
    for (let i = 0; i < buf.length; i += 4) { r += buf[i]; g += buf[i + 1]; b += buf[i + 2]; const m = Math.max(buf[i], buf[i + 1], buf[i + 2]); if (m > mx) mx = m; if (buf[i] >= 250 && buf[i + 1] >= 250 && buf[i + 2] >= 250) clipped++; }
    const n = buf.length / 4;
    let s = '';
    const chunk = 0x8000;
    for (let i = 0; i < buf.length; i += chunk) s += String.fromCharCode.apply(null, buf.subarray(i, i + chunk));
    return { w, h, data: btoa(s), bytes: buf.length, mean: [+(r / n).toFixed(1), +(g / n).toFixed(1), +(b / n).toFixed(1)], max: mx, clipped: +(clipped / n).toFixed(5) };
  });
}

const decode = (p) => Buffer.from(p.data, 'base64');

async function screenshot(page, name) {
  const buf = await page.locator('#view').screenshot({ type: 'jpeg', quality: 82 });
  fs.writeFileSync(path.join(OUT, name + '.jpg'), buf);
}

/** Періодичний замір draw+readPixels (як tools/perf.js), повертає медіану/P95 і лічильники кадру. */
async function measure(page, n = 24) {
  return page.evaluate((n) => {
    const L = __lumi, gl = document.getElementById('view').getContext('webgl2'), px = new Uint8Array(4), t = [];
    L.draw(2);
    for (let i = 0; i < n; i++) {
      const a = performance.now();
      L.draw(1);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      t.push(performance.now() - a);
    }
    const info = L.info();
    const sorted = t.slice().sort((a, b) => a - b), q = (f) => +sorted[Math.floor(sorted.length * f)].toFixed(2);
    return { p50: q(0.5), p95: q(0.95), drawCalls: info.calls, triangles: info.triangles };
  }, n);
}

(async () => {
  const server = await (await import('../tools/chrome.js')).serve(path.resolve(__dirname, '../web'));
  const baseServer = BASE_WEB ? await (await import('../tools/chrome.js')).serve(BASE_WEB) : null;
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || undefined,
    args: [...(process.platform === 'darwin' ? ['--use-angle=metal'] : []), '--mute-audio'],
  });
  const report = { date: new Date().toISOString(), baseCommit: process.env.BASE_COMMIT || '906f22e', browser: await browser.version(), gpu: null, checkpoints: {}, mobile: {}, reducedMotion: {}, checks: {}, baseWeb: !!baseServer };
  try {
    // ---------- desktop high: base 906f22e vs off vs on ----------
    const base = baseServer ? await openPage(browser, baseServer.url, {}) : null;
    const off = await openPage(browser, server.url, {});
    const on = await openPage(browser, server.url, { query: '?atmo=tree' });
    report.gpu = await on.page.evaluate(() => __lumi.gpu);
    const checkpointNames = ['valley', 'dawn', 'treebeam', 'finale'];
    for (const name of checkpointNames) {
      const px = {};
      for (const [tag, p] of base ? [['base', base], ['off', off], ['on', on]] : [['off', off], ['on', on]]) {
        await setScene(p.page, name);
        px[tag] = await capturePixels(p.page);
        if (tag !== 'base') await screenshot(p.page, `${name}-${tag}`);
      }
      const size = `${px.off.w}x${px.off.h}`;
      const r = { size };
      if (px.base) {
        assert.equal(px.base.bytes, px.off.bytes, 'base/off size ' + name);
        r.baseOff = diffFraction(decode(px.base), decode(px.off));
      }
      r.offOn = diffFraction(decode(px.off), decode(px.on));
      r.meanAbs = meanAbsDiff(decode(px.off), decode(px.on));
      r.meanOff = px.off.mean; r.meanOn = px.on.mean; r.maxOff = px.off.max; r.maxOn = px.on.max; r.clippedOff = px.off.clipped; r.clippedOn = px.on.clipped;
      report.checkpoints[name] = r;
      console.log(name, JSON.stringify(r));
    }
    // Вимкнений прапорець має бути в межах 0.2 % від базового коміту; активний — реально змінювати кадр.
    for (const name of checkpointNames) {
      if (base) assert.ok(report.checkpoints[name].baseOff <= LIMIT, `base/off ${name}: ${report.checkpoints[name].baseOff}`);
    }
    assert.ok(report.checkpoints.valley.offOn <= LIMIT, 'valley on/off must be identical outside the clearing');
    assert.ok(report.checkpoints.dawn.offOn <= LIMIT, 'dawn on/off must be identical before finale');
    assert.ok(report.checkpoints.treebeam.offOn <= LIMIT, 'treebeam on/off must be identical before finale');
    assert.ok(report.checkpoints.finale.offOn > 0.01, 'finale must visibly change with ?atmo=tree');

    // ---------- DOM, сховище, HUD і reload ----------
    const snap = async (p) => p.evaluate(() => ({
      keys: Object.keys(localStorage).sort(),
      storage: Object.fromEntries(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])),
      focusable: [...document.querySelectorAll('button,a[href],input,select,textarea,[tabindex]')]
        .filter((e) => !e.hidden && e.getClientRects().length).map((e) => e.id || e.tagName + ':' + (e.textContent || '').trim().slice(0, 24)),
      hud: {
        goal: document.getElementById('goal')?.textContent,
        say: document.getElementById('say')?.textContent,
        title: document.title,
        count: document.querySelectorAll('*').length,
      },
    }));
    await setScene(off.page, 'finale'); await setScene(on.page, 'finale');
    await off.page.waitForTimeout(700); await on.page.waitForTimeout(700);
    const offDom = await snap(off.page), onDom = await snap(on.page);
    report.checks.domSame = JSON.stringify(offDom.hud) === JSON.stringify(onDom.hud);
    report.checks.focusableSame = JSON.stringify(offDom.focusable) === JSON.stringify(onDom.focusable);
    report.checks.storageSame = JSON.stringify(offDom.storage) === JSON.stringify(onDom.storage);
    assert.equal(report.checks.domSame, true, 'HUD/DOM must not change');
    assert.equal(report.checks.focusableSame, true, 'focusable elements must not change');
    assert.equal(report.checks.storageSame, true, 'saves must not change');
    assert.equal(offDom.keys.some((k) => /atmo/i.test(k)), false, 'no atmo storage key');

    // HUD видимий на портретному екрані (для перевірки контрасту власником): окремі кадри off/on.
    await on.page.setViewportSize({ width: 390, height: 844 });
    await off.page.setViewportSize({ width: 390, height: 844 });
    await setScene(on.page, 'finale'); await setScene(off.page, 'finale');
    for (const [tag, p] of [['off', off], ['on', on]]) {
      await p.page.evaluate(() => { __lumi.draw(2); });
      await p.page.screenshot({ path: path.join(OUT, `hud-390x844-${tag}.jpg`), type: 'jpeg', quality: 82 });
    }
    report.checks.hudScreens = true;

    // Reload із прапорцем: стан і ключі ті самі, профіль знову активний, помилок немає.
    await on.page.setViewportSize({ width: 1280, height: 720 });
    await on.page.reload();
    await on.page.waitForFunction(() => !!window.__lumi?.s, null, { timeout: 120000 });
    await on.page.evaluate(() => { const L = __lumi; L.begin(); L.hold(true); L.run(6); });
    await setScene(on.page, 'finale');
    const onReload = await snap(on.page);
    assert.deepEqual(onReload.keys, onDom.keys, 'reload must keep the same storage keys');
    assert.equal(await on.page.evaluate(() => __lumi.s.S.finale === true && __lumi.s.S.memories.length === 3), true, 'finale state survives reload');
    report.checks.reloadOk = true;

    // ---------- Perf A/B (high, свіжі сторінки, та сама сцена, той самий прогін) ----------
    const perfOff = await openPage(browser, server.url, {});
    const perfOn = await openPage(browser, server.url, { query: '?atmo=tree' });
    const perf = { off: [], on: [] };
    for (let r = 0; r < 3; r++) {
      for (const [tag, p] of r % 2 ? [['on', perfOn], ['off', perfOff]] : [['off', perfOff], ['on', perfOn]]) {
        await setScene(p.page, 'finale'); perf[tag].push(await measure(p.page));
      }
    }
    const med = (arr, k) => { const a = arr.map((x) => x[k]).sort((x, y) => x - y); return a[Math.floor(a.length / 2)]; };
    report.perf = {
      off: { p50: med(perf.off, 'p50'), p95: Math.max(...perf.off.map((x) => x.p95)), drawCalls: med(perf.off, 'drawCalls'), triangles: med(perf.off, 'triangles') },
      on: { p50: med(perf.on, 'p50'), p95: Math.max(...perf.on.map((x) => x.p95)), drawCalls: med(perf.on, 'drawCalls'), triangles: med(perf.on, 'triangles') },
      raw: perf,
    };
    assert.equal(report.perf.off.drawCalls, report.perf.on.drawCalls, 'no extra draw calls');
    assert.equal(report.perf.off.triangles, report.perf.on.triangles, 'no extra triangles');
    console.log('perf', JSON.stringify({ off: report.perf.off, on: report.perf.on }));
    assert.deepEqual(perfOff.errors, [], 'perf off errors'); assert.deepEqual(perfOn.errors, [], 'perf on errors');
    await perfOff.ctx.close(); await perfOn.ctx.close();

    for (const [tag, p] of [['base', base], ['off', off], ['on', on]]) if (p) assert.deepEqual(p.errors, [], tag + ' console errors');

    // ---------- reduced motion (high, finale) ----------
    const rmOff = await openPage(browser, server.url, { reducedMotion: 'reduce' });
    const rmOn = await openPage(browser, server.url, { query: '?atmo=tree', reducedMotion: 'reduce' });
    await setScene(rmOff.page, 'finale'); await setScene(rmOn.page, 'finale');
    const rmDiff = diffFraction(decode(await capturePixels(rmOff.page)), decode(await capturePixels(rmOn.page)));
    report.reducedMotion = { offOn: rmDiff, errors: [...rmOff.errors, ...rmOn.errors] };
    assert.ok(rmDiff > 0.01, 'profile must still apply under prefers-reduced-motion');
    assert.deepEqual(report.reducedMotion.errors, [], 'reduced-motion console errors');
    await rmOff.ctx.close(); await rmOn.ctx.close();

    // ---------- mobile 844x390 DPR2, mobile profile ----------
    const mOff = await openPage(browser, server.url, { mobile: true, profile: 'mobile' });
    const mOn = await openPage(browser, server.url, { query: '?atmo=tree', mobile: true, profile: 'mobile' });
    await setScene(mOff.page, 'finale'); await setScene(mOn.page, 'finale');
    const mbOff = decode(await capturePixels(mOff.page)), mbOn = decode(await capturePixels(mOn.page));
    report.mobile.offOn = diffFraction(mbOff, mbOn);
    report.mobile.size = `${(await mOn.page.evaluate(() => { const gl = document.getElementById('view').getContext('webgl2'); return gl.drawingBufferWidth + 'x' + gl.drawingBufferHeight; }))}`;
    await screenshot(mOff.page, 'mobile-finale-off'); await screenshot(mOn.page, 'mobile-finale-on');
    assert.ok(report.mobile.offOn > 0.005, 'mobile profile should get the warm atmosphere');
    assert.deepEqual(mOff.errors, [], 'mobile off errors'); assert.deepEqual(mOn.errors, [], 'mobile on errors');
    await mOff.ctx.close(); await mOn.ctx.close();

    await base?.ctx.close(); await off.ctx.close(); await on.ctx.close();
    report.checks.ok = true;
    fs.writeFileSync(path.join(OUT, 'atmosphere-report.json'), JSON.stringify(report, null, 2) + '\n');
    console.log('atmosphere browser evidence OK ->', OUT);
  } finally {
    for (const ctx of browser.contexts()) await ctx.close().catch(() => {});
    await browser.close();
    server.close(); baseServer?.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
