const { chromium } = require('playwright'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path');
const profile = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'book-'));
let site, url;
const errors = [];
let c, p;
const log = (...args) => console.log(new Date().toISOString(), ...args);
const read = (f, arg) => p.evaluate(f, arg),
  wait = (f, arg) => p.waitForFunction(f, arg, { timeout: 120000 }),
  press = (k) => p.keyboard.press(k),
  click = (s) => p.locator(s).click(),
  delay = (t) => p.waitForTimeout(t);
async function open(offline) {
  c = await chromium.launchPersistentContext(profile, {
    offline,
    viewport: { width: 800, height: 500 },
    args: [process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader'],
  });
  p = c.pages()[0];
  p.setDefaultTimeout(120000);
  p.on('pageerror', (e) => errors.push(e.message));
  const response = await p.goto(url);
  assert.equal(response.fromServiceWorker(), offline);
  log(c.browser().version(), offline);
}
// Рух до фіксованої точки або до виконання умови. null означає, що ціль досягнуто.
// Кожне рішення ґрунтується на поточному положенні, а не на тривалості натиску.
async function walk(target, r = 1, fly = false) {
  let held = '';
  try {
    for (let n = 0; n < 550; n++) {
      const { x, y, z, grounded, vy, beats, yaw } = await read(() => {
        const L = __lumi;
        return { ...(L.P || L.s.P), yaw: L.rig.yaw };
      });
      const t = typeof target === 'function' ? await target() : target;
      if (!t) return;
      const d = Math.hypot(t.x - x, t.z - z),
        a = Math.atan2(t.x - x, t.z - z) - yaw;
      if (n % 50 === 0) log('walk', x, y, z, t.x, t.z);
      if (d < r && !fly && typeof target !== 'function') return;
      const keys =
        d < r
          ? ''
          : (Math.cos(a) > 0.38 ? 'w' : Math.cos(a) < -0.38 ? 's' : '') +
            (Math.sin(a) > 0.38 ? 'a' : Math.sin(a) < -0.38 ? 'd' : '');
      for (const k of held) if (!keys.includes(k)) await p.keyboard.up(k);
      for (const k of keys) if (!held.includes(k)) await p.keyboard.down(k);
      held = keys;
      // Додатковий помах над ущелиною до Каменя Зорі.
      if (t.z === -94 && d > 9 && y < 26 && vy < 0 && beats) {
        await p.keyboard.up('Space');
        await p.keyboard.down('Space');
      }
      if ((fly && y < (t.top ?? t.y) - 1.5 && (grounded || (beats && vy < 1))) || (n % 50 === 49 && grounded))
        await press('Space');
      await delay(60);
    }
    throw Error('walk timeout');
  } finally {
    for (const k of held) await p.keyboard.up(k);
  }
}
async function duet(i) {
  await walk(
    () =>
      read((i) => {
        const { s, W } = __lumi;
        return s.near === (i === 3 ? 'tree' : 'stone') ? null : i === 3 ? W.TREE : W.STONES[i];
      }, i),
    i === 3 ? 6 : 1.9,
  );
  await wait(() => ['stone', 'tree'].includes(__lumi.s.near));
  await press('e');
  await wait(() => __lumi.s.duet);
  for (let n = 0; n < 900; n++) {
    const key = await read(() => {
      const { duet, t } = __lumi.s;
      if (!duet || duet.end) return -1;
      const q = duet.d,
        pos = q.pos(t),
        k = Math.round(pos),
        b = q.song.beats[k % 8];
      return k >= 8 && b?.[1] === 'p' && !q.filled[k % 8] && Math.abs(pos - k) < 0.14 ? b[0] + 1 : 0;
    });
    if (key === -1) break;
    if (key) await press(String(key));
    await delay(40);
  }
  await wait((i) => (i === 3 ? __lumi.s.S.finale : __lumi.s.S.stones.includes(i)), i);
  log('duet', i);
}
async function friend(i) {
  const talk = async (q) => {
    await walk(
      () =>
        read((i) => {
          const { chapter: C, s } = __lumi;
          if (s.near === 'friend') return null;
          return i === 1 ? C.story.owl.position : C.puffs[C.FRIENDS[i].puff].m.position;
        }, i),
      0.55,
    );
    await press('e');
    await wait(([i, q]) => __lumi.s.S.chapter.q[i] === q, [i, q]);
    log('friend', i, q);
  };
  await talk(1);
  for (let j = 0; j < 3; j++) {
    await walk(
      () =>
        read(
          ([i, j]) => {
            const { chapter: C, s } = __lumi;
            return s.S.chapter.got[i].includes(j) ||
              (i === 2 && s.near === 'lamp' && C.within(s.S, s.P, true)?.[1] === j)
              ? null
              : C.FRIENDS[i].items[j];
          },
          [i, j],
        ),
      0.6,
      i === 1,
    );
    if (i === 2) await press('e');
    await wait(([i, j]) => __lumi.s.S.chapter.got[i].includes(j), [i, j]);
    log('item', i, j);
  }
  if (i === 1) await owl();
  else await talk(2);
}
(async () => {
  site = await (await import('../tools/chrome.js')).serve();
  url = site.url.replace('127.0.0.1', 'book.localhost') + 'site.html';
  await open(false);
  assert.equal(await p.innerText('#story'), 'Почати Книгу I');
  await wait(() => document.querySelector('#offline').textContent.includes('офлайн'));
  await click('#story');
  await click('#start');
  await wait(() => window.__lumi?.s.mode === 'play');
  await click('#menuB');
  await click('[data-q=low]');
  await click('#resume');
  await duet(0);
  await friend(0);
  await rise(0);
  await glide({ x: 41, z: -27 }, 6);
  await duet(1);
  await friend(1);
  await star();
  await forest();
  await next('lake');
  await lake();
  await next('village');
  await village(2);
  await restart();
  await village();
  await next('isles');
  await isles();
  await next('night');
  await stages('night');
  await next('heart');
  await stages('heart');
  await end();
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await c?.close();
    site?.close();
    fs.rmSync(profile, { recursive: true, force: true });
  });
async function rise(i) {
  const u = await read((i) => __lumi.W.UPDRAFTS[i], i);
  await walk(() => read((u) => (__lumi.s.P.y > u.top - 3 ? null : u), u), 0.6, true);
  log('draft', i);
}
async function playing(id) {
  await p.waitForURL(id === 'forest' ? '**/forest.html' : '**/map.html?m=' + id);
  await wait(() => window.__lumi?.on);
  log(id);
  await press('Escape');
  await wait(() => !__lumi.on);
  assert(await p.locator('#onward').isHidden());
  await press('Escape');
  await wait(() => __lumi.on);
}
async function next(id) {
  await wait(() => !__lumi.on && __lumi.G.done);
  const button = p.locator('#onward');
  await button.waitFor();
  const label = await button.innerText();
  assert.match(label, /^Далі: /);
  log(label, await read(() => __lumi.G.report()));
  await button.click();
  await playing(id);
}
// Обхід скель із tools/forest-walk.mjs.
async function forest() {
  await walk({ x: -9, z: 37 });
  await walk({ x: -10, z: 21 });
  for (const g of [0, 2, 1, 3]) {
    if (g === 2) await walk({ x: -10, z: -10 });
    if (g === 1) await walk({ x: 7, z: -9 });
    await walk(g === 3 ? { x: 0, z: 9 } : await read((g) => __lumi.W.GLADES[g], g));
    const song = await read((g) => __lumi.W.GLADES[g].song, g);
    for (const [j, k] of song.entries()) {
      if ((await read((g) => __lumi.G.E[g].k, g)) > j) continue;
      const t = await read(([g, k]) => __lumi.W.STUMPS.find((s) => s.g === g && s.k === k), [g, k]);
      await walk(() => read(([g, j, t]) => (__lumi.G.E[g].k > j ? null : t), [g, j, t]), 0.32);
      await wait(([g, j]) => __lumi.G.E[g].k > j, [g, j]);
    }
    log('song', g);
  }
}
// Точки огляду та очікування зірочки з tools/lake-friends.mjs.
async function lake() {
  for (let g = 0; g < 3; g++) {
    const t = await read((g) => {
      const { W } = __lumi;
      return W.STONES.find((s) => s.g === g && s.k === (g === 2 ? 2 : W.LOST[g].right));
    }, g);
    await walk(await read((g) => __lumi.W.FRIENDS[g], g), 3);
    await walk(
      () => read(([g, t]) => (__lumi.G.stone?.g === g && __lumi.G.stone.k === t.k ? null : t), [g, t]),
      0.45,
    );
    await delay(400);
    await wait((g) => {
      const { G } = __lumi;
      return G.stone?.g === g && (g < 2 || G.star.at === G.stone.k);
    }, g);
    await press('e');
    await wait((g) => __lumi.G.got[g], g);
    log('lake', g);
  }
  await walk({ x: 0, z: 29 }, 0.5);
  await walk(() => read(() => (__lumi.G.done ? null : { x: 0, z: 0 })), 0.5);
}
async function village(until) {
  for (let n = 0; n < 10; n++) {
    const g = await read(() => __lumi.G.goal);
    if (!g || g.i === until) return;
    await walk(
      () =>
        read(() => {
          const { P, G } = __lumi,
            a = G.can(P),
            g = G.goal;
          if (
            a?.i === g.i &&
            (a.kind === 'take' || a.kind === 'fill' || (a.kind === 'put' && a.slot === g.i))
          )
            return null;
          return g;
        }),
      0.5,
    );
    await press('e');
    await wait((g) => __lumi.G.goal?.kind !== g.kind, g);
    log('village', g);
  }
  throw Error('village');
}
async function stages(id) {
  for (let i = 0; i < 7; i++) {
    await walk(
      () =>
        read((i) => {
          const { P, G } = __lumi;
          return G.S.stage > i || G.near(P) ? null : G.goal;
        }, i),
      0.8,
    );
    if (id === 'heart' || i >= 3) await press('e');
    await wait((i) => __lumi.G.S.stage === i + 1, i);
    log(id, i + 1);
  }
}
async function glide(t, r) {
  await p.keyboard.down('Space');
  try {
    await walk(t, r);
  } finally {
    await p.keyboard.up('Space');
  }
}
async function owl() {
  await walk({ x: 19, z: -31 }, 2);
  await rise(0);
  await glide({ x: 33, z: -30 }, 6);
  await walk(() => read(() => (__lumi.s.near === 'friend' ? null : __lumi.chapter.story.owl.position)), 0.7);
  await press('e');
  await wait(() => __lumi.s.S.chapter.q[1] === 2);
  log('owl');
}
async function star() {
  await walk({ x: 18, z: -42 }, 2);
  await rise(1);
  await glide({ x: -40, z: -94 }, 5);
  await duet(2);
  await glide({ x: 0, z: -8 }, 29);
  await duet(3);
  await wait(() => __lumi.s.mode === 'play');
  await friend(2);
  await wait(() => __lumi.chapter.fest.t < 0);
  await walk(() => read(() => (__lumi.s.mode === 'leave' ? null : __lumi.W.GATE)), 0.25);
  await playing('forest');
}
// Стратегія польоту з tests/isles-browser.cjs. Тут лише клавіатура в реальному часі.
async function isles() {
  const held = new Set();
  async function key(k, on) {
    if (held.has(k) === on) return;
    if (on) {
      await p.keyboard.down(k);
      held.add(k);
    } else {
      await p.keyboard.up(k);
      held.delete(k);
    }
  }
  let last = -1,
    flap = 0;
  try {
    for (let n = 0; n < 1800; n++) {
      const s = await read(() => {
        const { G, P, W, rig } = __lumi,
          q = G.guide(P) ?? W.HOME;
        const a = Math.atan2(q.x - P.x, q.z - P.z);
        return {
          i: G.next,
          end: G.ended,
          x: P.x,
          z: P.z,
          y: P.y,
          a: a - rig.yaw,
          d: W.D(P.x, P.z, q),
          kind: q.kind,
          h: q.y,
          ground: P.grounded,
          fall: P.vy < -1 && !P.inDraft && P.beats > 0,
          edge: !Number.isFinite(W.groundAt(P.x + Math.sin(a) * 2.5, P.z + Math.cos(a) * 2.5, P.y + 1).h),
        };
      });
      if (s.end) return;
      if (last !== s.i || n % 100 === 0) log('isles', s.i, s.kind, s.x, s.y, s.z);
      last = s.i;
      const draft = s.kind === 'draft',
        dive = s.kind === 'dive';
      const a = (Math.round((s.a * 4) / Math.PI) * Math.PI) / 4;
      for (const [k, v] of Object.entries({
        w: Math.cos(a),
        s: -Math.cos(a),
        a: Math.sin(a),
        d: -Math.sin(a),
      }))
        await key(k, v > 0.4 && !(draft && s.d < 0.6));
      const jump =
        (s.ground && (s.edge || (draft && s.d < 3))) || (s.fall && n > flap && s.h > s.y - s.d / 6 && !dive);
      if (jump) {
        await key('Space', false);
        flap = n + 8;
      }
      await key('Space', jump || !s.ground || (draft && s.d < 4));
      await key('Shift', dive && s.y > 16);
      await delay(50);
    }
    throw Error('flight timeout');
  } finally {
    for (const k of held) await key(k, false);
  }
}
async function snapshot(count) {
  const states = await read(
    (count) =>
      ['', 'forest.', 'lake.', 'village.', 'isles.', 'night.', 'heart.'].slice(0, count).map((id) => {
        const { raw, generation } = JSON.parse(localStorage['lumi.' + id + 'v2']);
        if (generation !== null && typeof generation !== 'string') throw Error('invalid generation ' + id);
        return JSON.parse(raw);
      }),
    count,
  );
  const [v, f, l, h, a, n, s] = states;
  const facts = [v.stones.length, v.finale, v.chapter.q, f.k, l.got, l.done, h.lit];
  assert.deepEqual(facts, [
    3,
    true,
    [2, 2, 2],
    [3, 4, 5, 6],
    [1, 1, 1],
    true,
    count === 4 ? [true, true, false, false] : [true, true, true, true],
  ]);
  if (count === 7) assert.deepEqual([a.mills, a.arch, n.stage, s.stage], [[true, true, true], true, 7, 7]);
  log('v2', count, JSON.stringify(facts), a?.arch, n?.stage, s?.stage);
  return states;
}
// Без сервера навіть запити самого SW не можуть звернутися до джерела.
async function restart() {
  await press('Escape');
  await wait(() => !__lumi.on);
  await wait(() => JSON.parse(JSON.parse(localStorage['lumi.village.v2']).raw).lit[1]);
  const before = await snapshot(4);
  await c.close();
  site.close();
  await open(true);
  assert(await read(() => !navigator.onLine && !!navigator.serviceWorker.controller));
  assert.deepEqual(
    (await snapshot(4)).map((s) => s.visits),
    before.map((s) => s.visits),
  );
  assert.equal(await p.innerText('#story'), 'Продовжити історію');
  await click('#story');
  await wait(() => window.__lumi?.s.mode === 'play');
  await click('#menuB');
  await click('#worldM');
  await click('li.on [data-id=village]');
  await playing('village');
  assert.deepEqual(await read(() => __lumi.G.lit), before[3].lit);
}
async function end() {
  for (let replay = 0; replay < 2; replay++) {
    await wait(() => !__lumi.on);
    assert.equal(await p.innerText('#pT'), 'Кінець Книги I');
    assert(await p.locator('#onward').isHidden());
    await snapshot(7);
    if (!replay) {
      await press('Escape');
      await wait(() => __lumi.on);
      await press('e');
    }
  }
  await click('#world');
  await p.locator('li.done [data-id=heart]').waitFor();
  assert.equal(await p.locator('li.done').count(), 7);
  await click('#site');
  await p.waitForURL('**/site.html');
  assert.equal(await p.innerText('#story'), 'Знову в Книгу I');
  await click('a[href^="memories.html"]');
  await p.getByText('Фінал Книги I', { exact: true }).waitFor();
  log('book');
  await click('a[href="site.html"]');
  await p.waitForURL('**/site.html');
  await click('#story');
  await wait(() => window.__lumi?.s.mode === 'play');
  assert(await read(() => __lumi.s.S.finale && !__lumi.s.walking));
  await snapshot(7);
  assert.deepEqual(errors, []);
  log('PASS valley');
}
