const { chromium } = require('playwright'),
  assert = require('node:assert/strict');
(async () => {
  const server = await (await import('../tools/chrome.js')).serve();
  const b = await chromium.launch({
    args: [process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader'],
  });
  console.log(b.version());
  try {
    for (const retry of [false, true])
      for (const [width, height] of [
        [844, 390],
        [390, 844],
      ]) {
        console.log(width, { retry });
        const p = await b.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true });
        const c = await p.context().newCDPSession(p);
        await p.goto(server.url + 'memories.html');
        await p.evaluate(() => {
          localStorage['lumi.quality'] = 'low';
          localStorage['lumi.lake.nest.v1'] = '[30,30]';
          localStorage['lumi.village.v1'] = JSON.stringify({ v: 1, lit: [true, true, true, true] });
          localStorage['lumi.isles.v1'] = JSON.stringify({
            v: 1,
            mills: [true, true, false],
            pos: [21, -58],
            visits: 1,
          });
        });
        await p.goto(server.url + 'map.html?m=isles');
        await p.waitForFunction(() => window.__lumi && !go.disabled);
        await p.evaluate(async () => {
          if (!(await (await import('./js/offline.js')).ready)) throw Error('SW');
          __lumi.hold(true);
          go.click();
          __lumi.run(0.1);
        });
        const shot = async (name) => {
          console.log(
            name,
            await p.evaluate(async () => {
              __lumi.draw(3);
              await Promise.all(
                document
                  .getAnimations()
                  .filter((a) => a instanceof CSSTransition)
                  .map((a) => a.finished.catch(() => {})),
              );
              const g = goal.getBoundingClientRect(),
                h = say.getBoundingClientRect();
              if (
                g.bottom > h.top ||
                h.bottom > jump.getBoundingClientRect().top ||
                g.right > menu.getBoundingClientRect().left ||
                [say, goal].some((e) => e.scrollWidth > e.clientWidth || e.scrollHeight > e.clientHeight)
              )
                throw Error('HUD overlap');
              return [goal, say].map((e) => [e.textContent, e.offsetTop, e.offsetHeight]);
            }),
          );
          await p.screenshot({
            path: (process.env.SHOTS || '.') + '/' + (retry ? 'retry-' : '') + width + '-' + name + '.jpg',
            quality: 85,
          });
        };
        const run = (n) =>
          p.evaluate((n) => {
            const { P, G, W } = __lumi;
            __lumi.run(n / 60);
            return {
              x: P.x,
              y: P.y,
              z: P.z,
              a: Math.atan2(62 - P.x, -55 - P.z) - __lumi.rig.yaw,
              air: P.air,
              glide: P.gliding,
              diving: P.diving,
              back: Math.atan2(21 - P.x, -58 - P.z) - __lumi.rig.yaw,
              rush: G.rush,
              need: G.need,
              tries: G.S.tries,
              mills: G.mills,
              rings: G.S.rings,
              ...__lumi.controls,
            };
          }, n);
        const joy = { x: 100, y: height - 90, id: 1 },
          jump = { x: width - 68, y: height - 95, id: 2 };
        const send = (type, ...touchPoints) =>
          c.send('Input.dispatchTouchEvent', { type: 'touch' + type, touchPoints });
        const steer = (s, down = 0) =>
          send(
            'Move',
            { ...joy, x: joy.x - 60 * Math.sin(s.a), y: joy.y - 60 * Math.cos(s.a) },
            { ...jump, y: jump.y + down },
          );
        const release = async () => {
          await send('End');
          const s = await run(1);
          console.log('released', JSON.stringify(s));
          assert(!s.mx && !s.my && !s.hold && !s.dive && !s.sprint);
        };
        await send('Start', joy);
        await send('Start', joy, jump);
        let s = await run(1);
        assert.equal(s.mills, 2);
        assert.equal(s.need, 15.5);
        if (retry) {
          for (let i = 0; i < 60 && s.y < 21; i++) s = await run(6);
          for (let i = 0; i < 160 && !s.tries; i++) {
            await steer(s);
            s = await run(6);
          }
          console.log('miss', JSON.stringify(s));
          assert.equal(s.tries, 1);
          assert(!s.rush && !s.diving && s.mills === 2 && s.need === 13.5);
          await shot('slow');
          for (let i = 0; i < 150 && s.y < 37; i++) {
            await steer({ ...s, a: s.back });
            s = await run(6);
          }
          assert(s.y >= 37);
        }
        for (let i = 0; i < 60 && s.y < 37; i++) s = await run(6);
        await shot('hint');
        assert.match(await p.innerText('#goal'), /потягни кнопку стрибка вниз/);
        let accelerated = false;
        for (let i = 0; i < 35 && s.mills === 2; i++) {
          await steer(s, 66);
          s = await run(6);
          if (
            !accelerated &&
            s.mills === 2 &&
            s.rush &&
            s.air >= s.need &&
            s.diving &&
            s.glide &&
            s.dive &&
            s.hold &&
            Math.hypot(s.mx, s.my) > 0.9
          ) {
            accelerated = true;
            console.log('rush', JSON.stringify(s));
            await shot('dive');
          }
        }
        assert(accelerated && s.rush && s.diving);
        console.log('wake', JSON.stringify(s));
        await release();
        assert.equal(s.mills, 3);
        await shot('wake');
        await p.waitForFunction(() => JSON.parse(JSON.parse(localStorage['lumi.isles.v2']).raw).mills[2]);
        await p.close();
      }
  } finally {
    await b.close();
    server.close();
  }
})();
