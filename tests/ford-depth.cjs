const assert = require('node:assert/strict');
const { chromium } = require('playwright');
(async () => {
  const site = await (await import('../tools/chrome.js')).serve();
  const b = await chromium.launch({ args: ['--use-angle=metal'] });
  try {
    const p = await b.newPage({ viewport: { width: 960, height: 600 } });
    await p.addInitScript(() => {
      localStorage['lumi.quality'] = 'high';
      localStorage['lumi.heart.v1'] = '{"v":1,"stage":7,"visits":1}';
    });
    await p.goto(site.url + 'map.html?m=ford&debug');
    await p.waitForFunction(() => window.__lumiDebug);
    await p.evaluate(() => __lumiDebug.open(false));
    await p.click('#go');
    await p.addStyleTag({ content: 'body>*:not(canvas){visibility:hidden!important}' });
    await p.waitForFunction(() => __lumi.on);
    const rows = await p.evaluate(async () => {
      const T = await import('three'),
        { U } = await import('./js/gfx.js');
      const r = __lumi.gl,
        s = new T.Scene(),
        cam = new T.OrthographicCamera(-2, 2, 3, -1, 0.1, 20);
      cam.position.z = 5;
      s.background = new T.Color(0);
      s.add(new T.AmbientLight(0xffffff, 3));
      const rt = new T.WebGLRenderTarget(256, 256),
        a = new Uint8Array(256 * 256 * 4);
      r.setRenderTarget(rt);
      return __lumi.X.scene.children
        .filter((o) => o.isInstancedMesh && o.customDepthMaterial)
        .map((o) => {
          const mesh = new T.InstancedMesh(o.geometry, o.material, 1);
          mesh.setMatrixAt(0, new T.Matrix4());
          s.add(mesh);
          function mask(m, d, t) {
            mesh.material = m;
            U.uCam.value.set(0, 0, d);
            U.uTime.value = t;
            r.render(s, cam);
            r.readRenderTargetPixels(rt, 0, 0, 256, 256, a);
            return a.filter((_, i) => i % 4 === 0).map((x) => (x ? 1 : 0));
          }
          const stats = [30, 42, 53].map((d) => {
            const c = mask(o.material, d, 0),
              depth = mask(o.customDepthMaterial, d, 0),
              wind = mask(o.customDepthMaterial, d, 3);
            return [
              d,
              c.reduce((a, b) => a + b),
              depth.reduce((a, b) => a + b),
              c.filter((x, i) => x !== depth[i]).length,
              wind.filter((x, i) => x !== depth[i]).length,
            ];
          });
          s.remove(mesh);
          return stats;
        });
    });
    assert.equal(rows.length, 4);
    for (const [near, mid, far] of rows) {
      assert(near[1] > mid[1] && mid[1] > 0);
      assert(near[4] > 0 && mid[4] > 0);
      for (const row of [near, mid, far]) assert.equal(row[3], 0);
      assert.deepEqual(far, [53, 0, 0, 0, 0]);
    }
    console.log(rows);
  } finally {
    await b.close();
    site.close();
  }
})();
