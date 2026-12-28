// Вигляд архіпелагу: вітряки, арка, вітер — тут, природа — зі спільного набору lush.js.
import * as THREE from 'three';
import { mat, halo, paint, paintSmooth, merge, limb, xf, shader } from './gfx.js';
import * as W from './isles-world.js';
import { damp, smooth, noise, lerp } from './world.js';
import { species } from './biome.js';
import * as Lush from './lush.js';
import { createBeast } from './beasts.js';
import { millTower, sails } from './homes.js';
const C = (c) => new THREE.Color(c), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const PLAIN = 'varying vec2 u;varying vec3 w;void main(){u=uv;vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}', HAZE = 'vec3 haze(vec3 c,float d){return mix(c,vec3(.8,.86,.95),1.-exp(-d*d*.000009));}';
/** Верх і скелястий низ одного острова. */
function isleGeo(o) {
  const S = 56, N = 12, pos = [], idx = [], K = 9, at = (i, j) => i * (S + 1) + j; for (let i = 0; i <= N + K; i++) for (let j = 0; j <= S; j++) {
    const a = j / S * 6.28319, R = W.edge(o, a) * 0.999, up = Math.min(1, i / N), t = Math.max(0, i - N) / K, n = noise(Math.cos(a) * 3 + o.x, Math.sin(a) * 3 + t * 4 + 50), r = R * up * (t ? (1 - t) ** 0.62 * (0.82 + n * 0.3) : 1), x = o.x + Math.cos(a) * r, z = o.z + Math.sin(a) * r;
    pos.push(x, (t ? W.topOf(o, o.x + Math.cos(a) * R, o.z + Math.sin(a) * R) - t * o.r * 1.35 * (0.75 + n * 0.5) : W.topOf(o, x, z)), z); if (i < N + K && j < S) idx.push(at(i, j), at(i, j + 1), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const a = C('#6fa552'), b = C('#a9c462'), rock = C('#b3a3a6'), deep = C('#6b6a92');
  return paintSmooth(g, (x, y, z, c) => { const d = o.y - 1.2 - y; if (d < 0) c.lerpColors(a, b, noise(x * 0.17 + 3, z * 0.17)); else c.lerpColors(rock, deep, smooth(0, o.r, d)).multiplyScalar(0.85 + noise(x * 0.5, y * 0.8 + z * 0.4) * 0.3); });
}
const TINT = ['#5cc0f2', '#f58fb4', '#ffc44d'];
const ROOFS = [['#2f7fc0', '#7fd0f5', '#c5e8ff'], ['#c4527e', '#f8a5c4', '#ffd6e2'], ['#cf8a24', '#ffd062', '#fff0b8']];
/** Стрічка: пласка смуга вздовж шляху, трохи скручена. */
function ribbonGeo(pts, wide, side, twist) {
  const pos = [], uv = [], idx = []; let len = 0; pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], t = V3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), n = V3(-t.z, 0, t.x).normalize(), u = V3().crossVectors(t, n), w = Math.sin(i * 0.11 + twist) * 0.7, c = V3(...p).addScaledVector(n, side + Math.sin(i * 0.17 + twist * 3) * 0.5).addScaledVector(u, Math.cos(i * 0.13 + twist) * 0.8), d = n.clone().multiplyScalar(Math.cos(w)).addScaledVector(u, Math.sin(w)); if (i) len += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]);
    for (const s of [-1, 1]) { pos.push(c.x + d.x * s * wide, c.y + d.y * s * wide, c.z + d.z * s * wide); uv.push(len, s * 0.5 + 0.5); } if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.userData.len = len; return g;
}
/** Природа островів: кожен має свою барву, з країв падає вода, обрій далеко, щоб туди не тягнуло. */
export function wild() {
  const V = Lush.world(W, { seed: 74, far: 1.75, SIZE: 236, edge: () => 999, rimD: (x, z) => Math.max(...W.ISLES.map((o) => W.edge(o, Math.atan2(z - o.z, x - o.x)) - D(x, z, o))),
    heightAt: (x, z) => { let b = W.ISLES[0], d = 1e9; for (const o of W.ISLES) { const q = D(x, z, o) - o.r; if (q < d) { d = q; b = o; } } return d < 4 ? W.topOf(b, x, z) : 0; }, terrain: W.terrainRaw,
    trees: species(W.TREES, [['sakura', 0.4, 1.05], ['gold', 0.32, 1.15], ['oak', 0.28, 0.72]], { seed: 9 }), land: (r) => { const o = W.ISLES[(r() * W.ISLES.length) | 0], a = r() * 6.283, d = Math.sqrt(r()) * o.r; return [o.x + Math.cos(a) * d, o.z + Math.sin(a) * d]; },
    keep: [[W.GATE.x, W.GATE.z, 4], [W.GATE.front.x, W.GATE.front.z, 1.5], ...W.MILLS.map((m) => [m.x, m.z, 3.2]), ...W.UPDRAFTS.map((u) => [u.x, u.z, u.r * 0.6])], count: { bushes: 40, rocks: 70, ferns: 50 }, BEDS: W.ISLES.map((o) => [o, o.r * 0.95, Math.round(o.r * 20)]), PETALS: [0, 1, 2, 5, 3], FLOWERS: { all: 0, dense: 0, R: 1 }, LEAFY: 0.8, grassTone: Lush.toned('#7fae3e', 0.3, '#d2bf5a') });
  return V;
}
/** Водоспади з країв островів: вода летить у хмари. */
const cascades = (sheet) => merge(W.ISLES.filter((o) => o !== W.STEP).flatMap((o, i) => [[2.1 + i * 1.7, 2.4], [2.5 + i * 1.7, 1.1]].map(([a, w]) => { const r = W.edge(o, a) * 0.97, x = o.x + Math.cos(a) * r, z = o.z + Math.sin(a) * r; return sheet({ x, y: W.topOf(o, x, z) + 0.05, z, a: Math.atan2(Math.cos(a), Math.sin(a)), w, h: Math.min(46, o.y + 22), out: 3.2 }); })));
const D = (x, z, o) => Math.hypot(x - o.x, z - o.z);
export function buildIsles(scene, { calm, Q, G: models }) {
  const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; scene.add(o); return o; }, ghost = (g, m) => { const o = mesh(g, m); o.castShadow = o.receiveShadow = false; return o; };
  // ---------- небо й море хмар ----------
  const sky = ghost(new THREE.SphereGeometry(500, 32, 24), shader({ side: THREE.BackSide, transparent: false, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: 'uniform vec3 uDay;uniform float uDawn;uniform sampler2D uNoise;varying vec3 d;void main(){vec3 v=normalize(d);float y=v.y,s=max(dot(v,uDay),0.),g=smoothstep(.95,.66,uDawn);vec3 c=mix(vec3(.72,.88,1.05),vec3(.2,.52,1.),smoothstep(-.02,.36,y));c=mix(c,vec3(.08,.3,.8),smoothstep(.35,.95,y));c=mix(c,vec3(1.,.72,.42),(.02+.6*pow(s,2.))*(.35+.65*g)*smoothstep(.55,-.05,y));vec2 q=v.xz/(abs(y)+.25);float n=texture2D(uNoise,q*.12).r*.6+texture2D(uNoise,q*.31+.2).r*.4;c=mix(c,vec3(1.,.97,.93),smoothstep(.5,.72,n)*smoothstep(.03,.25,y)*.6);c+=vec3(1.,.62,.28)*(pow(s,12.)*.35+pow(s,90.)*.5)+vec3(3.6,2.9,1.8)*smoothstep(.9975,.9987,s);gl_FragColor=vec4(c,1.);}' })); sky.frustumCulled = false; sky.renderOrder = -2;
  const sea = ghost(new THREE.CircleGeometry(480, 48).rotateX(-Math.PI / 2), shader({ transparent: false, depthWrite: true, vertexShader: PLAIN, fragmentShader: `uniform float uTime;uniform sampler2D uNoise;uniform vec3 uSunC,uDay;varying vec2 u;varying vec3 w;${HAZE}void main(){vec2 p=w.xz;float a=texture2D(uNoise,p*.0035+uTime*.0008).r,b=texture2D(uNoise,p*.013-uTime*.0012).r,c=texture2D(uNoise,(p+uDay.xz*9.)*.0035+uTime*.0008).r;float h=smoothstep(.25,.8,a*.7+b*.35);vec3 k=mix(vec3(.5,.64,.88),vec3(.98,.97,.97),h)+vec3(1.,.7,.4)*clamp((a-c)*2.2,-.1,.3);gl_FragColor=vec4(haze(k,distance(w,cameraPosition)*.8),1.);}` })); sea.position.y = W.CLOUD - 6;
  const r = W.rng(31), dummy = new THREE.Object3D(), blob = merge([[0, 0, 0, 1], [0.9, -0.1, 0.2, 0.7], [-0.85, -0.12, -0.1, 0.75], [0.2, -0.1, 0.8, 0.65], [-0.2, 0.3, -0.3, 0.7]].map(([x, y, z, s]) => paintSmooth(new THREE.IcosahedronGeometry(s, 2).translate(x, y, z), (a, y1, b, c) => c.set('#dfe8fb').lerp(C('#ffffff'), smooth(-0.6, 0.6, y1))))), puffs = new THREE.InstancedMesh(blob, mat({ alive: true, rim: 0.2, glow: '#6f7f9c' }), 74); puffs.frustumCulled = false; scene.add(puffs);
  const cloud = (i, x, y, z, s, flat, a) => { dummy.position.set(x, y, z); dummy.rotation.set(0, a, 0); dummy.scale.set(s, s * flat, s); dummy.updateMatrix(); puffs.setMatrixAt(i, dummy.matrix); }; for (let i = 0; i < 60; i++) { const a = r() * 6.283, d = 20 + Math.sqrt(r()) * 230, s = 9 + r() * 13; cloud(i, Math.cos(a) * d, W.CLOUD - 5, Math.sin(a) * d, s, 0.32, r() * 6); } for (let i = 60; i < 74; i++) { const a = (i + r() * 0.6) / 14 * 6.283, d = 190 + r() * 70; cloud(i, Math.cos(a) * d, 12 + r() * 60, Math.sin(a) * d, 10 + r() * 9, 0.4, r() * 6); }
  // ---------- острови ----------
  const lush = Lush.grow(scene, wild(), models, Q, { land: false, clouds: false, sky: 'own', fall: false, cascades }), land = mesh(merge(W.ISLES.map(isleGeo)), mat({ std: true, vc: false, detail: 'ground', rough: 0.95 })); land.castShadow = true;
  const mills = W.MILLS.map((m, i) => { const t = millTower(models, { wide: 0.72, alive: true, seed: i + 5, lo: ROOFS[i][0], hi: ROOFS[i][1], odd: ROOFS[i][2], door: [0, 0.8], panes: [[0, 4.6, 0.8], [2.2, 3.6, 0.7], [-2.2, 5.6, 0.7]], hub: m.hub - m.y + 0.15 }); t.position.set(m.x, m.y - 0.15, m.z); t.rotation.y = m.yaw; scene.add(t); const s = mesh(sails({ L: 5.7, w: 1.5, a: TINT[i], b: '#fffaf0', trade: true }), mat({ std: true, detail: 'soft', rough: 0.85, alive: true, side: THREE.DoubleSide, sss: 0.35 })); s.position.set(m.x + Math.sin(m.yaw) * 1.75, m.hub, m.z + Math.cos(m.yaw) * 1.75); s.rotation.order = 'YXZ'; s.rotation.y = m.yaw; return { s, m, a: 0.5 + i * 0.3, v: 0 }; });
  // Макет дракончика з ріжками й хвостом, зграя та совеня з китицями.
  const friends = W.MILLS.flatMap((m, i) => (i === 1 ? [-1, 0, 1] : [0]).map(n => {
    const c = createBeast('bird', models, { fur: Q.fur, seed: 5 * i + n + 2, tint: ['#83ffbf', '#fff3cf', '#ebcaff'][i] });
    const q = m.yaw + 0.9 + n * 0.42, x = m.x + Math.sin(q) * 4, z = m.z + Math.cos(q) * 4;
    const y = W.groundAt(x, z, m.y + 2).h;
    c.root.position.set(x, y, z);
    c.root.rotation.y = m.yaw;
    c.root.scale.setScalar(i === 1 ? 0.85 : 1.25);
    if (i !== 1) {
      const tip = new THREE.MeshStandardMaterial({ color: i ? '#9451ad' : '#ffbd42' });
      for (const side of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.46, 8), tip);
        horn.position.set(side * 0.23, 1.51, 0);
        horn.rotation.z = -side * 0.45;
        c.root.add(horn);
      }
      if (!i) {
        const tail = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.35, 10), tip);
        tail.position.set(0, 0.55, -0.82);
        tail.rotation.x = -1.32;
        c.root.add(tail);
      }
    }
    scene.add(c.root);
    return { c, i, n, x, y, z };
  }));
  const mark = halo('#fff2b8', 13, 0); scene.add(mark);
  // ---------- арка ----------
  const A = W.ARCH, yaw = Math.atan2(A.n.x, A.n.z), stones = []; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; stones.push(paintSmooth(xf(Lush.boulder(1.42, i).scale(1, 0.9, 1.05), Math.cos(a) * A.R, Math.sin(a) * A.R, 0, 0, 0, a), (x, y, z, c) => c.set(['#f4e6cf', '#e3cfb6', '#fff3dd'][i % 3]))); }
  const archM = mat({ alive: true, std: true, detail: 'rock', rim: 0.3 }), arch = mesh(merge(stones), archM, A.x, A.y, A.z); arch.rotation.y = yaw;
  const open = { value: 0 }, veil = ghost(new THREE.CircleGeometry(A.R - 0.6, 48), shader({ side: THREE.DoubleSide, uniforms: { open }, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float open,uTime;varying vec2 p;void main(){float d=length(p)/${(A.R - 0.6).toFixed(1)},a=atan(p.y,p.x),w=.5+.5*sin(a*5.+d*9.-uTime*2.2);gl_FragColor=vec4(mix(vec3(1.,.86,.5),vec3(1.,1.,.96),w),(.25+.6*w*smoothstep(.15,.95,d))*open*smoothstep(1.,.97,d));}` })); veil.position.copy(arch.position); veil.rotation.y = yaw;
  // ---------- потоки, стрічки, кільця ----------
  const drafts = W.UPDRAFTS.map((u) => { const on = { value: 0 }, m = ghost(new THREE.CylinderGeometry(u.r * 1.05, u.r * 0.9, 1, 28, 1, true).translate(0, 0.5, 0), shader({ side: THREE.DoubleSide, uniforms: { on, H: { value: 1 } }, vertexShader: PLAIN, fragmentShader: `uniform float uTime,on,H;uniform vec3 uPlayer;varying vec2 u;varying vec3 w;float h(float n){return fract(sin(n*91.7)*4375.5);}void main(){float a=0.;for(int k=0;k<2;k++){float q=11.+float(k)*8.,x=u.x*q+u.y*H*.035*(1.5+float(k)),c=mod(floor(x),q),f=abs(fract(x)-.5)*2.,s=fract(u.y*H*.05-uTime*(.3+.25*h(c+float(k)*7.))+h(c));a+=smoothstep(.75,.0,f)*smoothstep(0.,.5,s)*smoothstep(1.,.72,s)*step(.25,h(c+3.));}a=a*.75+.1;a*=smoothstep(0.,.04,u.y)*smoothstep(1.,.75,u.y);float D=distance(w,cameraPosition),E=distance(uPlayer+vec3(0.,1.,0.),cameraPosition),front=mix(1.,.12,smoothstep(1.,-1.,D-E)*step(length(uPlayer.xz-w.xz),14.))*smoothstep(3.,9.,D);gl_FragColor=vec4(mix(vec3(1.),vec3(1.,.8,.35),smoothstep(.0,.8,u.y)),min(.9,a*1.25)*on*front);}` })); m.position.set(u.x, u.y0 - 0.5, u.z); return { u, m, on, h: 0 }; });
  const flow = `uniform float uTime,on;varying vec2 u;varying vec3 w;void main(){float e=smoothstep(0.,.3,u.y)*smoothstep(1.,.7,u.y),s=.5+.5*sin(u.x*.5-uTime*4.+sin(u.y*5.)*.8),f=smoothstep(0.,1.,on*LEN*1.1-u.x*.95),near=smoothstep(1.5,7.,distance(w,cameraPosition));gl_FragColor=vec4(mix(vec3(1.,.98,.9),vec3(1.,.62,.12),s*.9),e*(.5+.5*s)*f*near);}`;
  const ribbons = W.RIBBONS.map((q) => { const on = { value: 0 }, parts = [[0.8, 0, 0], [0.28, 2, 2], [0.28, -2, 4]].map((a) => ribbonGeo(q.pts, ...a)), m = merge(parts), o = ghost(m, shader({ side: THREE.DoubleSide, uniforms: { on }, vertexShader: PLAIN, fragmentShader: flow.replace('LEN', (parts[0].userData.len + 6).toFixed(1)) })); o.frustumCulled = false; return { q, o, on }; });
  const rings = W.RINGS.map((q) => { const o = ghost(merge([paint(new THREE.TorusGeometry(q.r, 0.22, 8, 40), '#ffffff'), ...Array.from({ length: 8 }, (_, i) => paintSmooth(new THREE.SphereGeometry(0.5, 12, 8).scale(1, 1.5, 0.6).translate(q.r, 0, 0).rotateZ(i / 8 * 6.283), '#ffffff'))]), mat({ alive: true, color: '#ffffff', transparent: true, glow: '#8a8a96' })); o.position.set(q.x, q.y, q.z); o.rotation.set(q.tilt, q.yaw, 0, 'YXZ'); return { q, o, a: 0, f: 0 }; });
  // ---------- хмарка, що ловить; кола; смужки вітру; промінь ----------
  const soft = Array.from({ length: 9 }, () => { const s = halo('#ffffff', 3, 0); s.material.blending = THREE.NormalBlending; s.visible = false; scene.add(s); return s; }), puff = { t: 9, x: 0, y: 0, z: 0 };
  const waves = Array.from({ length: 4 }, () => { const m = ghost(new THREE.RingGeometry(0.93, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.visible = false; return { m, t: 9, big: 9 }; }); let wi = 0;
  const SN = 26, streak = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.03, 1), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, fog: false }), SN); streak.frustumCulled = false; scene.add(streak); const sp = Array.from({ length: SN }, () => V3((r() - 0.5) * 22, (r() - 0.5) * 14, (r() - 0.5) * 30)), aimAt = V3(), v = V3();
  const beam = ghost(new THREE.CylinderGeometry(0.9, 1.1, 60, 16, 1, true).translate(0, 30, 0), new THREE.MeshBasicMaterial({ color: '#ffd05e', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false })); beam.visible = false;
  const feather = new THREE.Shape();
  feather.moveTo(0, -0.65);
  feather.quadraticCurveTo(-0.48, 0.15, 0.25, 0.72);
  feather.lineTo(0.21, 0.1);
  feather.lineTo(0.08, 0);
  feather.lineTo(0.2, 0.04);
  feather.quadraticCurveTo(0.18, -0.31, 0, -0.45);
  const finds = (list, key, geometry, color, tint) => {
    const material = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
    return list.map((q, i) => {
      const item = new THREE.Mesh(geometry, material);
      item.position.set(q.x, q.y + 1, q.z);
      item.add(halo(tint, 2.7, 0.85));
      scene.add(item);
      return { item, q, key, i };
    });
  };
  const treasures = [
    ...finds(W.FEATHERS, 'feathers', new THREE.ShapeGeometry(feather), '#fffac0', '#ffa024'),
    ...finds(W.MEMORIES, 'memories', new THREE.OctahedronGeometry(0.46).scale(1, 1.5, 1), '#f7dbff', '#ad67ff'),
  ];
  // Віяло над брамою лишається після повернення. Його не можна підібрати.
  const fan = new THREE.Group();
  fan.position.set(W.GATE.x, W.GATE.y + 4.55, W.GATE.z);
  fan.rotation.y = W.GATE.yaw;
  for (const side of [-1, 0, 1]) {
    const plume = treasures[0].item.clone(false);
    plume.position.set(side * 0.49, side ? 0 : 0.23, 0);
    plume.rotation.z = -side * 0.72;
    fan.add(plume);
  }
  fan.add(halo('#ffd26a', 4, 0.7));
  scene.add(fan);
  return { lush, mills, ribbons, drafts, rings, open, beam, arch, warm() { beam.visible = true; soft.forEach((s) => { s.visible = true; }); }, puff(p) { Object.assign(puff, { t: 0, x: p.x, y: p.y, z: p.z }); }, ring(x, y, z, big = 12) { const w = waves[wi++ % waves.length]; w.t = 0; w.big = big; w.m.position.set(x, y, z); }, flash(k) { rings[k].f = 1; },
    draw(G, cam, t, dt, X) {
      const P = X.P, S = G.S, nx = G.next, go = nx < 0 ? null : G.guide(P); sky.position.copy(cam.position);
      fan.visible = S.full;
      fan.position.y = W.GATE.y + 4.55 + 0.1 * Math.sin(t * 2);
      for (const { item, q, key, i } of treasures) {
        item.visible = !S[key][i];
        if (!item.visible) continue;
        item.position.y = q.y + 1.15 + 0.16 * Math.sin(t * 2 + i);
        item.rotation.y = Math.atan2(cam.position.x - q.x, cam.position.z - q.z) + 0.45 * Math.sin(t + i);
      }
      mills.forEach((q, i) => { q.v = damp(q.v, S.mills[i] ? 1.9 : 0, S.mills[i] ? 0.9 : 3, dt); q.a += q.v * dt; q.s.visible = cam.position.distanceTo(q.s.position) > 6.5; q.s.rotation.z = q.a + (S.mills[i] ? 0 : Math.sin(t * 0.7 + i) * 0.03); });
      for (const { c, i, n, x, y, z } of friends) {
        const on = S.mills[i], phase = t * 1.3 + n;
        const lift = on ? (S.arch ? 4 : 2) + Math.sin(phase * 2) * 0.45 : 0;
        c.root.position.set(x + (on ? Math.sin(phase) : 0), y + lift, z + (on ? Math.cos(phase) : 0));
        c.root.visible = cam.position.distanceTo(c.root.position) < 60;
        if (c.root.visible) c.update(dt, { look: P, joy: on ? 1 : 0, cam });
      }
      const T = nx < 0 ? null : nx < 3 ? mills[nx].s.position : arch.position; mark.material.opacity = damp(mark.material.opacity, T && nx < 3 ? 0.4 + 0.2 * Math.sin(t * 2.4) : 0, 3, dt); if (T) mark.position.copy(T); mark.visible = mark.material.opacity > 0.01;
      open.value = damp(open.value, W.OPEN.all ? 1 : 0, 0.8, dt); veil.visible = open.value > 0.01; archM.userData.glow.value.setRGB(0.16, 0.1, 0.02).multiplyScalar(open.value * (1 + 0.4 * Math.sin(t * 2)));
      for (const d of drafts) { d.on.value = damp(d.on.value, d.u.after === 0 ? 1 : 0, 1.2, dt); d.h = damp(d.h || d.u.top - d.u.y0, d.u.top - d.u.y0, 1, dt); d.m.scale.y = d.h; d.m.material.uniforms.H.value = d.h; d.m.visible = d.on.value > 0.01; }
      for (const q of ribbons) { q.on.value = damp(q.on.value, q.q.on() ? 1 : 0, 0.7, dt); q.o.visible = q.on.value > 0.01; }
      rings.forEach((q, i) => { q.a = damp(q.a, S.mills[1] ? 1 : 0, 1.5, dt); q.f = Math.max(0, q.f - dt * 1.2); q.o.visible = q.a > 0.01; const lit = S.rings[i]; q.o.material.color.set(lit ? '#ffd24a' : '#ffffff'); q.o.material.opacity = q.a * 0.95; q.o.rotateZ((lit ? 1.6 : 0.25) * dt); q.o.scale.setScalar((lit ? 0.92 : 1 + 0.05 * Math.sin(t * 3 - i)) * (1 + q.f * 0.35)); });
      puff.t += dt; soft.forEach((s, i) => { const k = puff.t / 1.1; s.visible = k < 1; if (!s.visible) return; const a = i / 9 * 6.283, d = 0.8 + k * 2.6; s.position.set(puff.x + Math.cos(a) * d, puff.y + 0.2 + (i % 3) * 0.4 - k * 0.6, puff.z + Math.sin(a) * d); s.scale.setScalar(2.4 + k * 2.4); s.material.opacity = 0.9 * (1 - k); });
      for (const w of waves) { w.t += dt; const k = w.t / 1.8; w.m.visible = k < 1; if (k < 1) { w.m.scale.setScalar(1 + k * w.big); w.m.material.opacity = (1 - k) ** 2 * 0.9; } }
      const speed = Math.hypot(P.vx, P.vy, P.vz), show = !calm && !P.grounded ? smooth(8, 20, speed) * 0.55 : 0; streak.material.opacity = damp(streak.material.opacity, show, 5, dt); streak.visible = streak.material.opacity > 0.02;
      if (streak.visible) { aimAt.set(P.vx, P.vy, P.vz).normalize(); const L = lerp(0.6, 3.4, smooth(9, 24, speed)); sp.forEach((q, i) => { v.copy(q).sub(cam.position); for (const [c, n] of [['x', 22], ['y', 14], ['z', 30]]) v[c] = ((v[c] % n) + n * 1.5) % n - n / 2; dummy.position.copy(cam.position).add(v); dummy.scale.set(1, 1, L * smooth(1.5, 4, v.length())); dummy.lookAt(dummy.position.x + aimAt.x, dummy.position.y + aimAt.y, dummy.position.z + aimAt.z); dummy.updateMatrix(); streak.setMatrixAt(i, dummy.matrix); }); streak.instanceMatrix.needsUpdate = true; }
      const want = go && G.lost > 30 ? 0.34 : 0; beam.material.opacity = damp(beam.material.opacity, want, 1.5, dt); beam.visible = beam.material.opacity > 0.005; if (go && want) beam.position.set(go.x, go.kind === 'arch' ? go.y : go.y - 6, go.z);
    } };
}
