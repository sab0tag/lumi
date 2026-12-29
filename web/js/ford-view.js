import * as T from 'three';
import { mat, paintSmooth, merge } from './gfx.js';
import { species } from './biome.js';
import * as Lush from './lush.js';
import { ground as terrain, underside } from './scenery.js';
import { Mirror } from './water.js';
import * as W from './ford-world.js';

function stone(k) {
  const g = Lush.boulder(1.26, k + 70).scale(1, 0.38, 1 - 0.04 * (k % 3));
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, Math.min(0, pos.getY(i) - 0.27));
  g.computeVertexNormals();
  const rock = paintSmooth(g, '#577289'),
    c = rock.attributes.color,
    v = rock.attributes.position;
  for (let i = 0; i < c.count; i++) {
    const h = v.getY(i) + 0.045 * Math.sin(6 * v.getX(i) + k) * Math.sin(7 * v.getZ(i));
    const moss = new T.Color('#48755b').lerp(new T.Color('#a9cf75'), 0.5 + 0.45 * Math.cos(4 * v.getX(i) + k));
    if (h > -0.12) c.setXYZ(i, moss.r, moss.g, moss.b);
  }
  return rock;
}
function reed(k) {
  const h = 1.1 + 0.22 * k,
    a = 0.09 * k;
  const parts = [
    paintSmooth(new T.CylinderGeometry(0.018, 0.046, h, 5, 1, true).translate(0, h / 2, 0), '#659478'),
    paintSmooth(new T.SphereGeometry(0.072, 6, 4).scale(1, 3, 1).translate(0, h, 0), '#ffe398'),
  ];
  for (let i = 0; i < 3; i++)
    parts.push(
      paintSmooth(
        new T.OctahedronGeometry(0.077)
          .scale(1, 5 + i, 0.35)
          .translate(0, 0.37, 0)
          .rotateZ(0.28 + i * 0.17)
          .rotateY(i * 2.39),
        '#87ba76',
      ),
    );
  return merge(parts).rotateZ(a);
}
function plant(scene, list, variants, shape, material) {
  for (let i = 0; i < variants; i++) {
    const items = list.filter((p) => p.k === i);
    const mesh = new T.InstancedMesh(shape(i), material, items.length);
    if (material.userData.depth) mesh.customDepthMaterial = material.userData.depth;
    items.forEach(({ x, y, z, a, s }, j) => {
      mesh.setMatrixAt(
        j,
        new T.Matrix4()
          .makeRotationY(a)
          .scale(new T.Vector3(s, s, s))
          .setPosition(x, y, z),
      );
      mesh.setColorAt(j, new T.Color().setHSL(0.11 + 0.15 * Math.sin(x), 0.22, 0.82 + 0.12 * Math.cos(z)));
    });
    mesh.computeBoundingSphere();
    mesh.boundingSphere.radius += 1;
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  }
}

// The water needs the bank silhouette, not a second full forest with individual leaves.
function reflectedBank(scene, trees) {
  const bank = new T.Group();
  const land = terrain(W, 64, 160);
  land.material.dispose();
  land.material = mat({ vc: false, color: '#538174', alive: true });
  bank.add(land);
  const shape = merge([
    paintSmooth(new T.CylinderGeometry(0.21, 0.44, 5, 6).translate(0, 2, 0), '#564455'),
    paintSmooth(new T.IcosahedronGeometry(2.8, 1).scale(1, 0.8, 1).translate(0, 5, 0), '#467460'),
    paintSmooth(new T.IcosahedronGeometry(1.9, 1).translate(1.6, 4.1, 0), '#68835e'),
  ]);
  const forest = new T.InstancedMesh(shape, mat({ alive: true }), trees.length);
  trees.forEach(({ x, y, z, a, s }, i) =>
    forest.setMatrixAt(
      i,
      new T.Matrix4()
        .makeRotationY(a)
        .scale(new T.Vector3(s, s, s))
        .setPosition(x, y, z),
    ),
  );
  forest.computeBoundingSphere();
  bank.add(forest);
  bank.visible = false;
  scene.add(bank);
  return bank;
}

function stream(scene, Q, trees) {
  let bank;
  const profile = { reflect: 0, reflectEvery: 1 };
  const rings = Array.from({ length: 6 }, () => new T.Vector3(0, 0, -10));
  const u = { rings: { value: rings }, M: { value: new T.Matrix4() }, on: { value: 0 }, tM: { value: null } };
  const mirror = new Mirror(u, W.POND, 30);
  const water = mat({
    std: true,
    vc: false,
    alive: true,
    transparent: true,
    color: '#408ba3',
    rough: 0.23,
    uniforms: u,
    head: ['uniform vec3 rings[6];uniform mat4 M;uniform float on;uniform sampler2D tM;', ''],
    fragment: `
    vec2 p=vLW.xz;
    float w=sin(p.x*2.+p.y*5.+uTime)*.45+sin(p.y*9.-uTime*1.4+p.x)*.3;
    float r=0.;
    for(int i=0;i<6;i++){
      float age=uTime-rings[i].z;
      float d=length(p-rings[i].xy)-age*1.65;
      r+=exp(-32.*d*d)*(1.-smoothstep(0.,1.8,age));
    }
    vec4 uv=M*vec4(vLW,1.);
    vec3 reflection=vec3(.18,.4,.62);
    if(on>.5) reflection=texture2D(tM,uv.xy/uv.w+vec2(.003,.009)*(w+r)).rgb;
    float f=pow(1.-abs(normalize(cameraPosition-vLW).y),3.);
    gl_FragColor=vec4(mix(gl_FragColor.rgb,reflection,.27+.54*f)+vec3(.4,.85,1.)*(r*.48+.09*max(0.,w)),.61+.29*f);`,
  });
  water.depthWrite = false;
  const bed = new T.PlaneGeometry(104, 19, 64, 1).rotateX(-Math.PI / 2);
  const pos = bed.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setZ(i, pos.getZ(i) + W.channel(pos.getX(i)));
  const m = new T.Mesh(bed, water);
  m.receiveShadow = true;
  scene.add(m);
  // Water ripples still animate every frame. A stationary camera can reuse the
  // reflected forest between wind updates. Rotation or a resize invalidates it.
  const eye = new T.Matrix4(),
    projection = new T.Matrix4();
  let index = 0,
    last = -Infinity;
  return {
    step(P, t) {
      if (W.flow(P.x, P.z).d < 1) rings[index++ % 6].set(P.x, P.z, t);
    },
    reflect(gl, cam, hide) {
      if (!m.visible || !Q.reflect) {
        u.on.value = 0;
        return;
      }
      const now = performance.now();
      profile.reflect = Math.min(Q.reflect, 320);
      profile.reflectEvery = Q.reflectEvery;
      if (
        u.on.value &&
        mirror.size === profile.reflect &&
        now - last < 33 &&
        eye.equals(cam.matrixWorld) &&
        projection.equals(cam.projectionMatrix)
      )
        return;
      bank ??= reflectedBank(scene, trees);
      bank.visible = true;
      let updated;
      try {
        updated = mirror.render(gl, scene, cam, profile, m, hide);
      } finally {
        bank.visible = false;
      }
      if (updated) {
        last = now;
        eye.copy(cam.matrixWorld);
        projection.copy(cam.projectionMatrix);
      }
    },
  };
}

export function buildFord(scene, { G, Q }) {
  const trees = species(W.TREES, [
    ['oak', 0.52, 1],
    ['wisteria', 0.33, 1],
    ['gold', 0.15, 1],
  ]);
  Object.assign(trees[0], { kind: 'gold', s: 1.4 });
  const V = Lush.world(W, {
    trees,
    sandy: (x, z) => (W.flow(x, z).d < 0 ? 1 : 0),
    seed: 87,
    FLOWERS: { all: 1400, dense: 1500, R: 54 },
    grassTone: Lush.toned('#338e77', 0.57, '#8bbd73'),
  });
  const lush = Lush.grow(scene, V, G, Q, { peaks: 0.45, land: false });
  // One close-range noise sample on lite materials. No extra render targets.
  const grain = Q.lite
    ? 'float grain=(texture2D(uNoise,vLW.xz*.83).g-.5)*(1.-smoothstep(4.,14.,distance(vLW,cameraPosition)));'
    : '';
  plant(
    scene,
    W.STONES,
    8,
    stone,
    mat({
      std: true,
      alive: true,
      rough: 0.46,
      detail: 'rock',
      fragment: grain && grain + 'gl_FragColor.rgb*=1.+.58*grain;',
    }),
  );
  const reeds = mat({
    wind: 0.085,
    bend: true,
    alive: true,
    sss: 0.24,
    fragment: 'gl_FragColor.rgb+=vec3(.43,.34,.13)*smoothstep(.51,.7,vColor.r);',
    // Collapse after wind and press, using the main eye even in the shadow pass.
    vertex: (s) =>
      s.replace(
        'vLW=lw.xyz;',
        'lw.xyz=mix(lw.xyz,org.xyz,smoothstep(32.,52.,distance(org.xyz,uCam))); vLW=lw.xyz;',
      ),
  });
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  depth.onBeforeCompile = (shader) => {
    const shared = { ...shader, fragmentShader: '' };
    reeds.onBeforeCompile(shared);
    shader.vertexShader = shared.vertexShader;
  };
  depth.customProgramCacheKey = () => 'reed-depth:' + reeds.customProgramCacheKey();
  reeds.userData.depth = depth;
  plant(scene, W.REEDS, 4, reed, reeds);
  // Keep the splat mask and the dark soil along its edge in the same UV space.
  const ground = terrain(V, 110, 260);
  lush.root.add(
    ground,
    new T.Mesh(
      underside(
        W.edge,
        (x, z) => {
          const k = 53.995 / (Math.hypot(x, z) || 1);
          return W.terrainRaw(x * k, z * k);
        },
        38,
        260,
        22,
        87,
      ),
      mat({ std: true, detail: 'cliff' }),
    ),
  );
  ground.material.dispose();
  ground.material = mat({
    std: true,
    vc: false,
    detail: 'ground',
    rough: 0.95,
    fragment:
      'float worn=texture2D(uSplat,vLW.xz/uSize+.5).r; gl_FragColor.rgb*=1.-.72*worn*(1.-worn);' +
      (grain && grain + 'gl_FragColor.rgb*=1.+.48*grain*worn;'),
  });
  // Adjust only the ford sky. The reflected sky uses the scene fog colour.
  const dome = lush.root.children.find(
    (o) => o.geometry?.type === 'SphereGeometry' && o.material.side === T.BackSide,
  );
  if (dome) {
    // A smaller moon above the ford, within the low camera's opening field.
    dome.material.fragmentShader = dome.material.fragmentShader.replace(
      'vec3(-.5,.42,-.76));float m=dot(v,md),R=.968',
      'vec3(-.115,.217,-.95));float m=dot(v,md),R=.997',
    );
  }
  // Capture after the Heart has detached. Only the instanced shoreline and
  // simplified forest are reflected. The hero still casts a contact shadow.
  let hidden;
  const water = stream(scene, Q, trees);
  return {
    lush,
    draw() {},
    footstep: water.step,
    reflect: (gl, cam) =>
      water.reflect(gl, cam, (hidden ??= scene.children.filter((o) => !o.isLight && !o.isInstancedMesh))),
  };
}
