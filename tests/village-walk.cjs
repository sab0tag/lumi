// NODE_PATH pointing to Playwright, node tests/village-walk.cjs
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

async function route(full) {
  const server = await (await import('../tools/chrome.js')).serve();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lumi-village-'));
  const launch = () => chromium.launchPersistentContext(dir, { args: ['--use-angle=metal'] });
  const url = server.url + 'map.html?m=village';
  const open = async p => {
    await p.goto(url);
    await p.waitForFunction(() => window.__lumi && !go.disabled);
    await p.evaluate(() => { __lumi.hold(true); go.click(); });
  };
  const read = p => p.evaluate(() => JSON.parse(JSON.parse(localStorage['lumi.village.v2']).raw));
  let c = await launch();
  try {
    let p = c.pages()[0];
    p.on('console', msg => { if (msg.type() === 'log') console.log(msg.text()); });
    if (!full) {
      await p.goto(server.url + 'site.html');
      await p.evaluate(() => {
        localStorage['lumi.village.v1'] = JSON.stringify({v:1,lit:[true,true,true,true],full:true});
        localStorage['lumi.lake.nest.v1'] = '[32,0]';
      });
      await open(p);
      assert.deepEqual(await p.evaluate(() => [__lumi.G.done,__lumi.G.full]), [true,false]);
      assert.ok(await p.evaluate(() => __lumi.X.persist()));
      assert.deepEqual((await read(p)).lit, [true,true,true,true]);
      await p.evaluate(async () => { menu.click(); await again.onclick(); await again.onclick(); });
      assert.deepEqual((await read(p)).lit, [false,false,false,false]);
      assert.deepEqual(await p.evaluate(async () => (await import('/js/save.js')).loadLakeNest()), [32,0]);
      console.log('legacy, replay and nest OK');
    }
    await open(p);
    if (full) await p.evaluate(() => {
      const set = Storage.prototype.setItem;
      window.restore = () => { Storage.prototype.setItem = set; };
      Storage.prototype.setItem = function(k,v) {
        if (k === 'lumi.village.v2') throw new DOMException('quota','QuotaExceededError');
        return set.call(this,k,v);
      };
    });
    const walk = async (x,z) => p.evaluate(([x,z]) => {
      const L = __lumi, held = new Set();
      function keys(...wanted) {
        for (const code of held) if (!wanted.includes(code)) {
          window.dispatchEvent(new KeyboardEvent('keyup',{code})); held.delete(code);
        }
        for (const code of wanted) if (code && !held.has(code)) {
          window.dispatchEvent(new KeyboardEvent('keydown',{code})); held.add(code);
        }
      }
      for (let i=0;i<500;i++) {
        const dx=x-L.P.x, dz=z-L.P.z;
        if (Math.hypot(dx,dz) < (x===14 || x===0 ? 2 : .65)) {
          keys(); L.run(.28); return;
        }
        const a=Math.atan2(dx,dz)-L.rig.yaw, f=Math.cos(a), r=-Math.sin(a);
        keys(Math.abs(f)>.38 && (f>0?'KeyW':'KeyS'), Math.abs(r)>.38 && (r>0?'KeyD':'KeyA'));
        L.run(.05);
      }
      throw Error('stuck '+[x,z,L.P.x,L.P.z]);
    },[x,z]);
    if (full) {
      const points = [[9,36],[15,32],[25,28],[28,22],[30,15],[32,8],[33,0],[33,-9],[27,-13],[22,-23],[17,-30],[6,-35],[-2,-29],[-11,-24],[-21,-21],[-27,-14],[-30,-6],[-24,0],[-23,10],[-22,18],[-19,25],[-14,32],[-5,36]];
      await walk(...points.shift());
      await p.waitForFunction(() => say.textContent.includes('Спробую ще раз'));
      await p.evaluate(() => { restore(); __lumi.run(9); });
      await p.waitForFunction(() => JSON.parse(JSON.parse(localStorage['lumi.village.v2'] || '{}').raw || '{}').lights?.includes(1));
      console.log('quota warning and autosave retry OK');
      for (const pt of points) await walk(...pt);
    }
    for (const [x,z] of [[5,30],[-6,27],[-31,5.5],[16,10],[28,-20],[14,-9],[-13,-11],[11.6,-7.3],[0,0]]) {
      if (!full && x===-31) await walk(-12,6);
      await walk(x,z);
      await p.keyboard.press('KeyE');
      console.log(x,z,await p.evaluate(() => { __lumi.run(2); return [__lumi.G.carry,__lumi.G.lit,__lumi.G.full]; }));
    }
    assert.ok(await p.evaluate(() => { __lumi.run(15); return __lumi.X.persist(); }));
    const s = await read(p);
    assert.deepEqual(s.lit,[true,true,true,true]);
    assert.equal(s.full,full);
    assert.equal(s.lights.filter(Boolean).length,full?20:0);
    assert.equal(s.memories.filter(Boolean).length,full?3:0);
    assert.ok(await p.evaluate(async () => (await import('/js/offline.js')).ready));
    await p.goto(server.url+'memories.html?place=village');
    await p.waitForSelector('.mem');
    assert.equal(await p.locator('.mem b').count(),full?3:0);
    await c.close(); server.close();
    c = await launch(); await c.setOffline(true); p = c.pages()[0];
    await open(p);
    assert.deepEqual(await p.evaluate(() => [!!navigator.serviceWorker.controller,!navigator.onLine,__lumi.G.done,__lumi.G.full]),[true,true,true,full]);
    console.log(full?'20+3':'0+0','book, cold restart offline OK');
  } finally {
    await c.close(); server.close(); fs.rmSync(dir,{recursive:true,force:true});
  }
}
route(true).then(() => route(false)).catch(e => { console.error(e); process.exitCode=1; });
