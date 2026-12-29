import * as T from 'three';
import * as W from './heart-world.js';
import { sky } from './scenery.js';
import { halo } from './gfx.js';
import { road } from './road.js';
import { load } from './save.js';
import { GLADES } from './forest-world.js';

function choir() {
  const [forest, lake, village, isles, night] = road().map((r) => r.S);
  return [
    load().chapter.q.map((q) => q === 2),
    forest.k.slice(0, 3).map((k, i) => k === GLADES[i].song.length),
    lake.got,
    village.lit.slice(0, 3),
    isles.mills,
    [5, 6, 7].map((k) => night.stage >= k),
  ];
}

export function buildHeart(scene, { calm }) {
  sky(scene);
  const ball = new T.SphereGeometry(1, 12, 8),
    gem = new T.OctahedronGeometry(),
    gold = 0xffec96;
  function add(geo, color, x, y, z, parent = scene) {
    const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color, roughness: 0.85 }));
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  const ground = new T.PlaneGeometry(100, 100, 100, 100).rotateX(-Math.PI / 2);
  const p = ground.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, W.terrainRaw(p.getX(i), p.getZ(i)));
  ground.computeVertexNormals();
  add(ground, 0x608973, 0, 0, 0).receiveShadow = true;
  const path = Array.from({ length: 121 }, (_, i) => {
    const { x, y, z } = W.spiral(i / 22);
    return new T.Vector3(x, y - 0.08, z);
  });
  path.push(new T.Vector3(0, 8, 0));
  add(new T.TubeGeometry(new T.CatmullRomCurve3(path), 160, 0.85, 10), 0xc99c69, 0, -0.47, 0);
  const pillar = add(new T.CylinderGeometry(0.55, 0.18, 32), gold, 0, 24, 0);
  Object.assign(pillar.material, { transparent: true, opacity: 0.42, depthWrite: false });
  pillar.material.emissive.set(gold);
  const friends = choir();
  // Six silhouettes on the horizon, in the order of the journey.
  const landmarks = [
    new T.IcosahedronGeometry(1, 1),
    new T.ConeGeometry(1, 3, 8),
    new T.TorusGeometry(1, 0.22, 8, 24, Math.PI),
    new T.CylinderGeometry(0.5, 0.8, 2, 6),
    new T.OctahedronGeometry(),
    new T.SphereGeometry(1, 16, 12),
  ];
  const notes = W.voices.map(({ x, y, z, color }, i) => {
    const a = (i * Math.PI) / 3,
      dx = Math.sin(a),
      dz = Math.cos(a);
    const trunk = add(new T.CylinderGeometry(1.1, 2.8, 36, 9), 0x75494a, dx * 41, 17, dz * 41);
    trunk.rotation.z = dx * 0.24;
    trunk.rotation.x = -dz * 0.24;
    add(ball, color, dx * 27, 33, dz * 27).scale.set(20, 5, 18);
    const horizon = new T.Group();
    horizon.rotation.y = a;
    scene.add(horizon);
    add(ball, color, 0, 3, 63, horizon).scale.set(17, 7, 13);
    const landmark = add(landmarks[i], color, 0, 13, 63, horizon);
    landmark.scale.setScalar(4);
    if (i === 0) add(new T.CylinderGeometry(1, 2, 9), 0x885645, 0, 10, 63, horizon);
    if (i === 3) add(new T.ConeGeometry(4, 4, 6), 0xb15456, 0, 19, 63, horizon);
    if (i === 5) landmark.material.emissive.set(0xffda8a);
    const note = add(gem, color, x, y + 1.6, z);
    const petal = add(ball, color, dx * 1.55, 8.09, dz * 1.55);
    petal.rotation.y = a;
    petal.scale.set(0.68, 0.12, 1.15);
    const group = new T.Group();
    scene.add(group);
    friends[i].forEach((helped, j) => {
      if (!helped) return;
      const b = a + (j - 1) * 0.29,
        r = 4.4,
        x = r * Math.sin(b),
        z = r * Math.cos(b);
      const body = add(ball, color, x, W.terrainRaw(x, z) + 0.55, z, group);
      body.rotation.y = b + Math.PI;
      body.scale.set(0.45, 0.56, 0.45);
      for (const side of [-1, 1]) {
        add(gem, color, side * 0.47, 0.88, 0, body).scale.set(0.28, 0.55, 0.27);
        add(ball, 0x302548, side * 0.36, 0.16, 0.91, body).scale.setScalar(0.12);
      }
    });
    return { note, petal, group };
  });
  const ring = add(new T.TorusGeometry(2.7, 0.1, 8, 56), gold, 0, 0, 0);
  // Follow the slope so the entire target circle stays above the ground.
  ring.material.emissive.set(gold);
  const beacon = halo('#ffdc75', 5, 0.85);
  scene.add(beacon);
  const wings = new T.Group();
  for (const side of [-1, 1]) {
    const wing = add(gem, gold, side * 0.46, 0.16, 0, wings);
    wing.scale.set(0.2, 0.56, 0.13);
    wing.rotation.z = -side * 0.86;
    wing.material.emissive.set(0xff962d);
  }
  return {
    detach() { scene.add(wings); },
    draw(G, cam, t, dt, { spark }) {
      if (!wings.parent) spark.add(wings);
      wings.visible = G.done;
      wings.quaternion.copy(spark.quaternion).invert().multiply(cam.quaternion);
      const { x, y, z } = G.goal;
      ring.position.set(x, y + 0.22, z);
      const slope = new T.Vector3(
        W.terrainRaw(x - 1, z) - W.terrainRaw(x + 1, z),
        2,
        W.terrainRaw(x, z - 1) - W.terrainRaw(x, z + 1),
      );
      ring.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), slope.normalize());
      beacon.position.set(x, y + 1.65, z);
      notes.forEach(({ note, petal, group }, i) => {
        const lit = i < G.S.stage;
        group.visible = G.done;
        petal.visible = lit;
        note.material.emissive.set(lit || i === G.S.stage ? note.material.color : 0);
        if (!calm) {
          note.rotation.y = t;
          group.position.y = 0.13 * Math.sin(3 * t + i);
          petal.position.y = 8.09 + 0.04 * Math.sin(t + i);
        }
      });
    },
  };
}
