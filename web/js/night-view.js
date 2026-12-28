import * as T from 'three';
import * as W from './night-world.js';
import { rng, smooth } from './world.js';
import { halo } from './gfx.js';
import { sky } from './scenery.js';

const patterns = [
  [
    [-3, 1],
    [-2, 1],
    [-1, 0.6],
    [0, 0.6],
    [0.5, -0.5],
    [2, -0.5],
    [2.5, 0.7],
    [0, 0.6],
  ],
  [
    [-2, 1],
    [-1.4, -0.4],
    [-0.6, -1],
    [0.6, -1],
    [1.4, -0.4],
    [2, 1],
  ],
  [
    [-2, 0],
    [-1, 0.6],
    [0, 0],
    [1, 0.6],
    [2, 0],
    [1, 0.6],
    [0, 0],
    [0, -1],
    [0, 0],
    [0, 1.35],
  ],
];

export function buildNight(scene, { calm }) {
  sky(scene);
  const rnd = rng(606),
    ball = new T.SphereGeometry(1, 12, 9),
    gem = new T.OctahedronGeometry();
  function mesh(geo, color, x, y, z, parent = scene) {
    const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color }));
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  function glow(parent, x, y, z, size, color) {
    const m = halo(color, size, 0.6);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  // Build in batches so that the valley and flowers cost one draw per shape.
  function batch(geo, count, place, parent = scene) {
    const m = new T.InstancedMesh(geo, new T.MeshBasicMaterial(), count);
    const o = new T.Object3D();
    for (let i = 0; i < count; i++) {
      const [x, y, z, w, h, d, color, tilt = 0] = place(i);
      o.position.set(x, y, z);
      o.scale.set(w, h, d);
      o.rotation.z = tilt;
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, new T.Color(color));
    }
    parent.add(m);
    return m;
  }
  const ground = new T.RingGeometry(0, 56, 160, 90).rotateX(-Math.PI / 2);
  const pos = ground.attributes.position,
    colors = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      h = W.terrainRaw(x, z);
    pos.setY(i, h);
    colors.push(
      ...new T.Color(0x18294f).lerp(new T.Color(0x493872), 0.38 + 0.23 * Math.sin(x * 0.6 + z * 0.28) + h / 30).toArray(),
    );
  }
  ground.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  mesh(ground, 0xffffff, 0, 0, 0).material.vertexColors = true;
  mesh(new T.CircleGeometry(10, 64).rotateX(-Math.PI / 2), 0x101933, -18, W.POND.now, -8);
  batch(gem, 240, (i) => {
    const a = i * 2.4,
      r = 32 + rnd() * 18,
      x = r * Math.cos(a),
      z = r * Math.sin(a);
    if (Math.abs(x) < 10) return [x, -30, z, 1, 1, 1, 0x35336b];
    return [
      x,
      W.terrainRaw(x, z) - 2,
      z,
      2 + rnd() * 4,
      4 + rnd() * 14,
      3,
      [0x35336b, 0x504486, 0x245482][i % 3],
      rnd() * 0.5 - 0.25,
    ];
  });
  const stones = batch(new T.CircleGeometry(1, 18).rotateX(-Math.PI / 2), 88, (i) => {
    const z = 48 - i;
    return [W.trail(z), 0.04, z, 1.65 + rnd() * 0.3, 1, 0.49, 0x506da6];
  });
  const flowers = batch(ball, 480, (i) => {
    const z = 44 - rnd() * 83,
      x = W.trail(z) + (i % 2 ? 1 : -1) * (2 + rnd() ** 2 * 10);
    const r = 0.05 + rnd() * 0.16;
    return [x, W.terrainRaw(x, z) + 0.16, z, r, r * 1.65, r, 0xb28dff, rnd() - 0.5];
  });
  batch(new T.CylinderGeometry(0.045, 0.1, 0.55), 80, (i) => {
    const z = 42 - i;
    return [W.trail(z) + (i % 2 ? 1 : -1) * 2.3, 0.27, z, 1, 1, 1, 0x97aed5];
  });
  const caps = batch(new T.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), 80, (i) => {
    const z = 42 - i;
    return [W.trail(z) + (i % 2 ? 1 : -1) * 2.3, 0.48, z, 0.35, 0.24, 0.35, 0x68cadd];
  });
  const reactive = [
    [stones, 0x506da6, 0x86ffea],
    [caps, 0x65b6da, 0xffeeaa],
    [flowers, 0x8059bd, 0xffadf5],
  ].map(([m, a, b]) => ({ m, base: new T.Color(a), bright: new T.Color(b) }));
  const tree = new T.Group();
  scene.add(tree);
  tree.position.set(W.TREE.x, 0, W.TREE.z);
  for (let i = 0; i < 5; i++) {
    const root = mesh(ball, 0xb4bde3, -1.3, 0.09, 0.65 + i * 0.4, tree);
    root.scale.set(2.3, 0.17, 0.22);
    root.rotation.y = 0.3 + i * 0.19;
  }
  mesh(new T.CylinderGeometry(0.36, 1, 7, 12), 0x9289bb, 0, 3.5, 0, tree);
  batch(
    new T.CylinderGeometry(0.12, 0.38, 5),
    12,
    (i) => {
      const side = i % 2 ? 1 : -1;
      return [side * 1.65, 4 + i * 0.32, 0, 1, 1, 1, 0xb3b4dd, -side * 0.87];
    },
    tree,
  );
  const leaves = batch(
    ball,
    140,
    (i) => {
      const a = i * 2.4,
        r = rnd() * 4.8;
      return [Math.cos(a) * r, 10 - r * 0.7 + rnd() * 2, Math.sin(a) * r, 1, 1.2, 1, 0xeafaff, rnd() - 0.5];
    },
    tree,
  );
  const moon = glow(tree, 0, 8, 0, 17, 0x79ffee);
  const signs = patterns.map((points, k) => {
    const group = new T.Group(),
      g = W.stops[k];
    group.position.set(g.x, 3.6, g.z);
    scene.add(group);
    const path = points.map(([x, y]) => new T.Vector3(x, y, 0));
    const line = new T.Line(new T.BufferGeometry().setFromPoints(path), new T.LineBasicMaterial({ color: 0xffefac }));
    group.add(line);
    batch(gem, points.length, (i) => [points[i][0], points[i][1], 0, 0.17, 0.27, 0.17, 0xfff6cd], group);
    glow(group, 0, 0, 0, 6, 0x9073ff);
    return { group, line };
  });
  const friends = W.stops.slice(4).map((g, i) => {
    const root = new T.Group(),
      fur = [0x9982df, 0xff9056, 0xc2cbff][i];
    scene.add(root);
    root.position.set(g.x + (i === 1 ? 2 : -2), 1, g.z);
    const part = (x, y, z, w, h, d, c = fur) => {
      const m = mesh(ball, c, x, y, z, root);
      m.scale.set(w, h, d);
      return m;
    };
    part(0, 0, 0, 0.68, 0.85, 0.55);
    part(0, -0.13, 0.25, 0.5, 0.63, 0.4, 0xffeacf);
    part(0, 0.56, 0, 0.86, 0.67, 0.65);
    const eyes = [],
      wings = [];
    for (const s of [-1, 1]) {
      mesh(new T.ConeGeometry(0.32, 0.83, 9), fur, s * 0.51, 1.27, 0, root).rotation.z = -s * 0.32;
      part(s * 0.32, 0.52, 0.46, 0.35, 0.36, 0.2, 0xffecd3);
      eyes.push(part(s * 0.3, 0.54, 0.66, 0.085, 0.13, 0.05, 0x292347));
      if (i === 0) wings.push(part(s * 1.04, 0.13, 0, 0.83, 0.34, 0.13, 0x655bb4));
    }
    part(0, 0.35, 0.69, 0.12, 0.09, 0.08, i === 2 ? 0xffb23f : 0x443353);
    if (i === 1) part(0.95, -0.24, -0.2, 0.38, 0.87, 0.4).rotation.z = -0.88;
    if (i === 2) {
      const twin = root.clone();
      twin.position.set(-1.4, -0.27, 0);
      twin.scale.setScalar(0.72);
      root.add(twin);
      eyes.push(...eyes.map((e) => twin.children[root.children.indexOf(e)]));
    }
    return { root, eyes, wings, light: glow(root, 0, 0, -0.5, 5, 0xffd49a) };
  });
  const ring = mesh(new T.RingGeometry(2, 2.2, 48).rotateX(-Math.PI / 2), 0xffdc88, 0, 0, 0);
  const beacon = glow(scene, 0, 0, 0, 3, 0xffd766);
  const aurora = new T.Mesh(
    new T.CylinderGeometry(89, 89, 36, 96, 1, true),
    new T.ShaderMaterial({
      side: T.BackSide,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { time: { value: 0 }, joy: { value: 0 } },
      vertexShader: `varying vec2 v;
      void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 v;
      uniform float time,joy;
      void main(){
        float a=v.x*6.283185, wave=sin(7.*a+time*.16)+.45*sin(15.*a-time*.22);
        float y=v.y-.16-wave*.09;
        float rays=.78+.22*sin(256.*a+wave*7.+v.y);
        float alpha=smoothstep(0.,.07,y)*(1.-smoothstep(.07,.6,y))*rays;
        vec3 c=mix(vec3(.07,.85,.8),vec3(.54,.18,1.),smoothstep(0.,.4,y));
        gl_FragColor=vec4(c,alpha*(.35+.48*joy));
      }`,
    }),
  );
  aurora.position.y = 17;
  scene.add(aurora);
  const festival = batch(gem, 650, (i) => {
    const a = i * 2.4,
      r = 4 + rnd() * 19;
    return [r * Math.cos(a), rnd() * 14, r * Math.sin(a), 0.065, 0.16, 0.065, [0xffda85, 0x75ffe9, 0xf5b1ff][i % 3]];
  });
  const shape = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.22 : 0.52, a = i * Math.PI / 5;
    shape[i ? 'lineTo' : 'moveTo'](r * Math.sin(a), r * Math.cos(a));
  }
  const star = new T.ShapeGeometry(shape);
  const finds = [...W.STARS, ...W.MEMORIES].map((q, i) => {
    const memory = !!q.title;
    const m = mesh(memory ? gem : star, memory ? 0xff9ee9 : 0xffde69, q.x, 1, q.z);
    if (memory) {
      m.scale.set(0.48, 0.83, 0.48);
      mesh(new T.TorusGeometry(0.7, 0.05, 6, 32), 0xffdcff, 0, 0, 0, m).scale.set(2, 1.2, 1);
    }
    glow(m, 0, 0, 0, memory ? 5 : 2, memory ? 0xff61ee : 0xffbd47);
    return { m, key: memory ? 'memories' : 'stars', index: memory ? i - W.STARS.length : i };
  });
  const color = new T.Color();
  return {
    draw(G, cam, t, dt, { P }) {
      const stage = G.S.stage,
        phase = calm ? 0 : t;
      finds.forEach(({ m, key, index }, i) => {
        m.visible = !G.S[key][index];
        if (!m.visible) return;
        m.quaternion.copy(cam.quaternion);
        m.position.y = 1.25 + 0.12 * Math.sin(phase * 2 + i);
      });
      moon.material.color.set(G.full ? 0xffbaeb : 0x79ffee);
      ring.visible = beacon.visible = !!G.goal;
      if (G.goal) {
        ring.position.set(G.goal.x, 0.08, G.goal.z);
        beacon.position.set(G.goal.x, 1.3 + 0.18 * Math.sin(phase * 2), G.goal.z);
      }
      signs.forEach(({ group, line }, i) => {
        group.position.y = (stage > i ? 6 : 3.3) + 0.13 * Math.sin(phase + i);
        line.visible = stage >= i;
        line.material.color.set(stage > i ? 0xffefac : 0xc4bbff);
        group.scale.setScalar(stage > i ? 1.5 : stage === i ? 1 : 0.55);
      });
      moon.visible = stage >= 4;
      leaves.material.color.set(stage >= 4 ? 0xffffff : 0x999abe);
      friends.forEach(({ root, eyes, wings, light }, i) => {
        const helped = stage > 4 + i;
        light.visible = helped;
        root.position.y = 1 + (i === 0 ? 0.65 + (helped ? 1.4 : 0) + 0.24 * Math.sin(phase * 3) : 0);
        wings.forEach((m, k) => (m.rotation.z = (k ? 1 : -1) * Math.sin(phase * 5) * 0.55));
        if (i === 2) eyes.forEach((m) => (m.scale.y = helped ? 0.022 : 0.13));
      });
      aurora.material.uniforms.time.value = phase;
      aurora.material.uniforms.joy.value = Number(G.done);
      festival.visible = G.done;
      festival.position.set(0, 0, -30);
      festival.rotation.y = phase * 0.16;
      for (const { m, base, bright } of reactive) {
        for (let i = 0; i < m.count; i++) {
          const a = m.instanceMatrix.array,
            x = a[16 * i + 12],
            z = a[16 * i + 14];
          const d = Math.hypot(P.x - x, P.z - z);
          const lit = G.done || (stage >= 6 && Math.abs(z + 20) < 4) || (stage >= 5 && z < -10 && m === caps);
          m.setColorAt(i, color.copy(base).lerp(bright, Math.max(lit ? 0.65 : 0, smooth(6, 1, d))));
        }
        m.instanceColor.needsUpdate = true;
      }
    },
  };
}
