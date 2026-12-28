import * as T from 'three';
import * as W from './night-world.js';
import { rng, smooth } from './world.js';
import { halo, mat, canvasTex } from './gfx.js';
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
  // Same lit/fogged shader contract as scenery.js; `alive` keeps the night palette instead of the valley's desaturation.
  const lit = (o = {}) => mat({ vc: false, alive: true, ...o });
  const SHADE = { castShadow: true, receiveShadow: true };
  function mesh(geo, color, x, y, z, parent = scene, shade = SHADE) {
    const m = new T.Mesh(geo, lit({ color }));
    Object.assign(m, shade);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  function glow(parent, x, y, z, size, color) {
    const m = halo(color, size, 0.5);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  // Build in batches so that the valley and flowers cost one draw per shape.
  function batch(geo, count, place, parent = scene, material = lit(), shade = SHADE) {
    const m = new T.InstancedMesh(geo, material, count);
    Object.assign(m, shade);
    const o = new T.Object3D();
    for (let i = 0; i < count; i++) {
      const [x, y, z, w, h, d, color, tilt = 0, ry = 0] = place(i);
      o.position.set(x, y, z);
      o.scale.set(w, h, d);
      o.rotation.set(0, ry, tilt);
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
      ...new T.Color(0x18294f)
        .lerp(new T.Color(0x493872), 0.38 + 0.23 * Math.sin(x * 0.6 + z * 0.28) + h / 30)
        .toArray(),
    );
  }
  ground.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const land = mesh(ground, 0xffffff, 0, 0, 0, scene, { castShadow: false, receiveShadow: true });
  land.material = mat({ std: true, rough: 0.95, alive: true });
  mesh(new T.CircleGeometry(10, 64).rotateX(-Math.PI / 2), 0x101933, -18, W.POND.now, -8, scene, {
    receiveShadow: true,
  });
  // Three ridge layers: nearer ones are darker and sharper, farther ones lift toward the mist colour.
  const RIDGE = [
    [47, 0x241f52, 80, 1.1],
    [59, 0x34306c, 96, 1.5],
    [73, 0x4a4888, 112, 2],
  ];
  RIDGE.forEach(([radius, tone, n, size], layer) =>
    batch(
      gem,
      n,
      (i) => {
        const a = ((i + rnd() * 0.7) / n) * Math.PI * 2,
          x = radius * Math.cos(a),
          z = radius * Math.sin(a),
          crest = 0.55 + 0.45 * Math.sin(a * 3 + layer * 1.7) * Math.sin(a * 5 - layer),
          gap = Math.abs(x) < 9 ? 0.45 : 1;
        return [
          x,
          W.terrainRaw(x, z) - 2,
          z,
          (3 + rnd() * 3.5) * size,
          (4 + crest * 9 + rnd() * 5) * gap * (1 + layer * 0.35),
          (3 + rnd() * 2) * size,
          new T.Color(tone).offsetHSL(0, 0, rnd() * 0.03 - 0.015),
          rnd() * 0.3 - 0.15,
          rnd() * 3,
        ];
      },
      scene,
      lit(),
      { castShadow: false, receiveShadow: true },
    ),
  );
  // Soft mist bands between the ridge layers separate the planes.
  [53, 66].forEach((radius, k) => {
    const band = new T.Mesh(
      new T.CylinderGeometry(radius, radius, 12, 64, 1, true),
      new T.ShaderMaterial({
        side: T.BackSide,
        transparent: true,
        depthWrite: false,
        fog: false,
        uniforms: { c: { value: new T.Color(0x4a4590) }, k: { value: 0.34 - k * 0.06 } },
        vertexShader:
          'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:
          'varying vec2 v;uniform vec3 c;uniform float k;void main(){gl_FragColor=vec4(c,k*pow(1.-v.y,1.6)*smoothstep(0.,.08,v.y));}',
      }),
    );
    band.position.y = 4;
    band.renderOrder = -1;
    scene.add(band);
  });
  // Trail: irregular slabs sunk into the ground, each with a dark rim that fakes edge occlusion.
  const slab = new T.CylinderGeometry(1, 1.06, 0.11, 7),
    rim = new T.CylinderGeometry(1, 1, 0.05, 7);
  const slabAt = (i) => {
    const z = 48 - i,
      k = rnd();
    return [
      W.trail(z) + (rnd() - 0.5) * 0.5,
      0.05,
      z,
      1.05 + rnd() * 0.45,
      1,
      0.42 + rnd() * 0.1,
      0x38456f,
      0,
      rnd() * 0.5 - 0.25,
      k,
    ];
  };
  const slabs = Array.from({ length: 88 }, (_, i) => slabAt(i));
  batch(
    rim,
    88,
    (i) => {
      const [x, y, z, w, , d, , , ry] = slabs[i];
      return [x, 0.025, z, w * 1.1, 1, d * 1.18, 0x0a1226, 0, ry];
    },
    scene,
    lit(),
    { castShadow: false, receiveShadow: true },
  );
  const stones = batch(slab, 88, (i) => slabs[i], scene, lit({ glow: 0x06181c }), {
    castShadow: false,
    receiveShadow: true,
  });
  const flowers = batch(
    ball,
    480,
    (i) => {
      const z = 44 - rnd() * 83,
        x = W.trail(z) + (i % 2 ? 1 : -1) * (2 + rnd() ** 2 * 10);
      const r = 0.05 + rnd() * 0.16;
      return [x, W.terrainRaw(x, z) + r * 0.9, z, r, r * 1.65, r, 0xb28dff, rnd() - 0.5];
    },
    scene,
    lit({ glow: 0x241238 }),
    { castShadow: false, receiveShadow: false },
  );
  batch(new T.CylinderGeometry(0.045, 0.1, 0.55), 80, (i) => {
    const z = 42 - i,
      x = W.trail(z) + (i % 2 ? 1 : -1) * 2.3;
    return [x, W.terrainRaw(x, z) + 0.2, z, 1, 1, 1, 0x97aed5];
  });
  const caps = batch(
    new T.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
    80,
    (i) => {
      const z = 42 - i;
      const x = W.trail(z) + (i % 2 ? 1 : -1) * 2.3;
      return [x, W.terrainRaw(x, z) + 0.43, z, 0.35, 0.24, 0.35, 0x68cadd];
    },
    scene,
    lit({ glow: 0x0b2a2c }),
  );
  const reactive = [
    [stones, 0x38456f, 0x86ffea],
    [caps, 0x65b6da, 0xffeeaa],
    [flowers, 0x8059bd, 0xffadf5],
  ].map(([m, a, b]) => ({
    m,
    base: new T.Color(a),
    bright: new T.Color(b),
    vary: Float32Array.from({ length: m.count }, () => 0.82 + rnd() * 0.36),
  }));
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
    lit(),
  );
  const moon = glow(tree, 0, 8, 0, 17, 0x79ffee);
  // Star marker: dense core, thin cross rays and a short falloff instead of a wide cotton halo.
  const starMat = new T.SpriteMaterial({
      map: canvasTex(64, (g, s) => {
        const c = s / 2,
          r = g.createRadialGradient(c, c, 0, c, c, c * 0.5);
        r.addColorStop(0, 'rgba(255,255,255,1)');
        r.addColorStop(0.25, 'rgba(255,240,190,.75)');
        r.addColorStop(1, 'rgba(255,220,150,0)');
        g.fillStyle = r;
        g.fillRect(0, 0, s, s);
        for (const [x0, y0, x1, y1] of [
          [0, c, s, c],
          [c, 0, c, s],
        ]) {
          const l = g.createLinearGradient(x0, y0, x1, y1);
          l.addColorStop(0, 'rgba(255,240,190,0)');
          l.addColorStop(0.5, 'rgba(255,248,215,.85)');
          l.addColorStop(1, 'rgba(255,240,190,0)');
          g.strokeStyle = l;
          g.lineWidth = 1.4;
          g.beginPath();
          g.moveTo(x0, y0);
          g.lineTo(x1, y1);
          g.stroke();
        }
      }),
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
    coreMat = new T.MeshBasicMaterial({ color: 0xfffbe6 });
  const signs = patterns.map((points, k) => {
    const group = new T.Group(),
      g = W.stops[k];
    group.position.set(g.x, 3.6, g.z);
    scene.add(group);
    const path = points.map(([x, y]) => new T.Vector3(x, y, 0));
    const line = new T.Line(new T.BufferGeometry().setFromPoints(path), new T.LineBasicMaterial({ color: 0xffefac }));
    group.add(line);
    for (const [x, y] of points) {
      const star = new T.Sprite(starMat);
      star.position.set(x, y, 0);
      star.scale.setScalar(0.9);
      group.add(star);
      const core = new T.Mesh(ball, coreMat);
      core.position.set(x, y, 0);
      core.scale.setScalar(0.07);
      group.add(core);
    }
    glow(group, 0, 0, 0, 6, 0x9073ff);
    return { group, line };
  });
  const friends = W.stops.slice(4).map((g, i) => {
    const root = new T.Group(),
      fur = [0x9982df, 0xff9056, 0xc2cbff][i];
    scene.add(root);
    root.position.set(g.x + (i === 1 ? 2 : -2), 1, g.z);
    const body = (group, withWings) => {
      const eyes = [],
        wings = [];
      const part = (x, y, z, w, h, d, c = fur) => {
        const m = mesh(ball, c, x, y, z, group);
        m.scale.set(w, h, d);
        m.material.userData.glow.value.set(0x2a2338);
        return m;
      };
      part(0, 0, 0, 0.68, 0.85, 0.55);
      part(0, -0.13, 0.25, 0.5, 0.63, 0.4, 0xffeacf);
      part(0, 0.56, 0, 0.86, 0.67, 0.65);
      for (const s of [-1, 1]) {
        const ear = mesh(new T.ConeGeometry(0.32, 0.83, 9), fur, s * 0.51, 1.27, 0, group);
        ear.material.userData.glow.value.set(0x2a2338);
        ear.rotation.z = -s * 0.32;
        part(s * 0.32, 0.52, 0.46, 0.35, 0.36, 0.2, 0xffecd3);
        eyes.push(part(s * 0.3, 0.54, 0.66, 0.085, 0.13, 0.05, 0x292347));
        if (withWings) wings.push(part(s * 1.04, 0.13, 0, 0.83, 0.34, 0.13, 0x655bb4));
      }
      part(0, 0.35, 0.69, 0.12, 0.09, 0.08, i === 2 ? 0xffb23f : 0x443353);
      return { eyes, wings };
    };
    const { eyes, wings } = body(root, i === 0);
    if (i === 1) {
      const tail = mesh(ball, fur, 0.95, -0.24, -0.2, root);
      tail.scale.set(0.38, 0.87, 0.4);
      tail.rotation.z = -0.88;
      tail.material.userData.glow.value.set(0x2a2338);
    }
    if (i === 2) {
      const twin = new T.Group();
      twin.position.set(-1.4, -0.27, 0);
      twin.scale.setScalar(0.72);
      root.add(twin);
      eyes.push(...body(twin, false).eyes);
    }
    return { root, eyes, wings, light: glow(root, 0, 0, -0.5, 5, 0xffd49a) };
  });
  // Soft contact shadow: one gradient texture, flat quads on the ground under the tree, friends and pillars.
  const blobTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d'),
      r = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    r.addColorStop(0, 'rgba(0,0,0,.85)');
    r.addColorStop(0.55, 'rgba(0,0,0,.45)');
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(c);
  })();
  const blobMat = () =>
    new T.MeshBasicMaterial({
      map: blobTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      fog: false,
    });
  const blobGeo = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  function blob(x, z, size, parent = scene) {
    const m = new T.Mesh(blobGeo, blobMat());
    m.position.set(x, W.terrainRaw(x, z) + 0.05, z);
    m.scale.setScalar(size);
    m.renderOrder = 1;
    parent.add(m);
    return m;
  }
  blob(W.TREE.x, W.TREE.z, 9);
  const post = new T.InstancedMesh(blobGeo, blobMat(), 80),
    bo = new T.Object3D();
  for (let i = 0; i < 80; i++) {
    const z = 42 - i,
      x = W.trail(z) + (i % 2 ? 1 : -1) * 2.3;
    bo.position.set(x, W.terrainRaw(x, z) + 0.05, z);
    bo.scale.setScalar(1.1);
    bo.updateMatrix();
    post.setMatrixAt(i, bo.matrix);
  }
  post.renderOrder = 1;
  scene.add(post);
  friends.forEach((f) => {
    f.shadow = blob(f.root.position.x, f.root.position.z, 2.6);
  });
  const ring = mesh(new T.RingGeometry(2, 2.2, 48).rotateX(-Math.PI / 2), 0xffdc88, 0, 0, 0, scene, {});
  ring.material = new T.MeshBasicMaterial({ color: 0xffdc88 });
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
  const festival = batch(
    gem,
    650,
    (i) => {
      const a = i * 2.4,
        r = 4 + rnd() * 19;
      return [r * Math.cos(a), rnd() * 14, r * Math.sin(a), 0.065, 0.16, 0.065, [0xffda85, 0x75ffe9, 0xf5b1ff][i % 3]];
    },
    scene,
    new T.MeshBasicMaterial(),
    {},
  );
  const color = new T.Color();
  let leafStage = -1,
    lastKey = -1,
    lastX = 0,
    lastZ = 0;
  for (const r of reactive) {
    const a = r.m.instanceMatrix.array;
    r.xz = new Float32Array(r.m.count * 2);
    for (let i = 0; i < r.m.count; i++) r.xz.set([a[16 * i + 12], a[16 * i + 14]], 2 * i);
  }
  return {
    draw(G, cam, t, dt, { P }) {
      const stage = G.S.stage,
        phase = calm ? 0 : t;
      ring.visible = beacon.visible = !!G.goal;
      if (G.goal) {
        ring.position.set(G.goal.x, 0.08, G.goal.z);
        beacon.position.set(G.goal.x, 1.3 + 0.18 * Math.sin(phase * 2), G.goal.z);
      }
      signs.forEach(({ group, line }, i) => {
        group.position.y = (stage > i ? 6 : 3.3) + 0.13 * Math.sin(phase + i);
        line.visible = stage >= i;
        line.material.color.setHex(stage > i ? 0xffefac : 0xc4bbff);
        group.scale.setScalar(stage > i ? 1.5 : stage === i ? 1 : 0.55);
      });
      moon.visible = stage >= 4;
      if (stage !== leafStage) {
        leafStage = stage;
        leaves.material.color.set(stage >= 4 ? 0xffffff : 0x999abe);
        leaves.material.userData.glow.value.set(stage >= 4 ? 0x1c3a40 : 0);
      }
      friends.forEach(({ root, eyes, wings, light, shadow }, i) => {
        const helped = stage > 4 + i;
        light.visible = helped;
        shadow.material.opacity = 1 / (1 + Math.max(0, root.position.y - 1) * 0.6);
        root.position.y = 1 + (i === 0 ? 0.65 + (helped ? 1.4 : 0) + 0.24 * Math.sin(phase * 3) : 0);
        wings.forEach((m, k) => (m.rotation.z = (k ? 1 : -1) * Math.sin(phase * 5) * 0.55));
        if (i === 2) eyes.forEach((m) => (m.scale.y = helped ? 0.022 : 0.13));
      });
      aurora.material.uniforms.time.value = phase;
      aurora.material.uniforms.joy.value = Number(G.done);
      festival.visible = G.done;
      festival.position.set(0, 0, -30);
      festival.rotation.y = phase * 0.16;
      // Instance colours only change when the player has moved by a step or the story state flips.
      const key = stage * 2 + Number(G.done);
      if (key === lastKey && Math.hypot(P.x - lastX, P.z - lastZ) < 0.4) return;
      lastKey = key;
      lastX = P.x;
      lastZ = P.z;
      for (const { m, base, bright, xz, vary } of reactive) {
        for (let i = 0; i < m.count; i++) {
          const x = xz[2 * i],
            z = xz[2 * i + 1],
            d2 = (P.x - x) ** 2 + (P.z - z) ** 2;
          const on = G.done || (stage >= 6 && Math.abs(z + 20) < 4) || (stage >= 5 && z < -10 && m === caps);
          m.setColorAt(
            i,
            color
              .copy(base)
              .multiplyScalar(vary[i])
              .lerp(bright, Math.max(on ? 0.65 : 0, d2 < 36 ? smooth(6, 1, Math.sqrt(d2)) : 0)),
          );
        }
        m.instanceColor.needsUpdate = true;
      }
    },
  };
}
