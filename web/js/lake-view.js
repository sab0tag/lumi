// Вигляд озера. Природа — зі спільного набору lush.js. Відображення — не другий рендер, а перевернуті копії під водою, тож воно однакове на будь-якій якості графіки.
import * as THREE from 'three';
import { mat, halo, paint, paintSmooth, merge, limb, xf, shader, U } from './gfx.js';
import * as W from './lake-world.js';
import { damp, smooth, lerp } from './world.js';
import { species } from './biome.js';
import { TEX } from './foliage.js';
import { mountains, reedGeo } from './valley-view.js';
import { underside } from './scenery.js';
import * as Lush from './lush.js';
const C = (c) => new THREE.Color(c), TINT = ['#ffd45e', '#ff9ec4', '#ffeeb0'];
const ball = (r, c, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => paintSmooth(new THREE.SphereGeometry(r, 14, 10).scale(sx, sy, sz).translate(x, y, z), c);
const cyl = (r0, r1, h, c, x = 0, y = 0, z = 0, n = 12) => paint(new THREE.CylinderGeometry(r0, r1, h, n).translate(x, y, z), c);
// Водяні друзі дивляться на Лумі. Після відповіді над кожним розквітає квітка.
function friendGeo(i) {
  const fur = ['#ac643f', '#91c679', '#754976'][i], parts = [];
  for (const d of [-1, 1]) {
    if (i === 0) parts.push(ball(.15, fur, d*.34,.85,0), ball(.16,fur,d*.31,.23,.27));
    if (i === 1) parts.push(ball(.19,fur,d*.45,.09,-.13,1,.55,1.6), ball(.18,'#91bb50',d*.21,.54,-.32));
    if (i === 2) parts.push(ball(.45,'#efa0c9',d*.43,.52,0,1,1.22,.23), ball(.25,'#ffce78',d*.36,.14,0,1,1,.33), ball(.14,'#fff4cb',d*.61,.63,.09,1,1,.34), ball(.05,fur,d*.15,.85,.18));
  }
  if (i === 0) parts.push(ball(.43,fur,0,.18,0),ball(.23,'#ffe2b6',0,.48,.36,1.35,.7,.65),ball(.075,'#432538',0,.55,.51));
  if (i === 1) parts.push(ball(.6,'#538364',0,.18,-.23,1,.73,1.18));
  if (i === 2) parts.push(ball(.15,fur,0,.29,.12,1,1.85,1));
  const r = [.46,.32,.24][i], y = [.64,.37,.59][i], z = [0,.46,.19][i];
  parts.push(ball(r,fur,0,y,z));
  for (const d of [-1,1]) parts.push(ball(.055,'#30203b',d*r*.44,y+.03,z+r*.88),ball(.018,'#ffffff',d*r*.44,y+.05,z+r*.88+.05));
  return merge(parts);
}
function flowerGeo() {
  return merge([ball(.11,'#ffb743'), ...Array.from({length:6}, (_,k) => ball(.105,'#fff1ad',.16*Math.sin(k*Math.PI/3),.16*Math.cos(k*Math.PI/3),-.05))]);
}
/** Матеріал відображення: світло падає, як на справжню річ, брижі гойдають, над водою нічого не малюється. Кольори живі: вода пам'ятає світ таким, яким він був. */
const mirrorMat = (o = {}) => mat({ alive: true, ...o, head: ['', 'if(vLW.y>.0)discard;'], vertex: (s) => s.replace('vWN=normalize(', 'transformedNormal=(viewMatrix*vec4((vec4(transformedNormal,0.)*viewMatrix).xyz*vec3(1.,-1.,1.),0.)).xyz;vWN=normalize(').replace('vLW=lw.xyz;', 'lw.x+=sin(lw.y*3.1+lw.z*.6+uTime*1.5)*min(.07,-lw.y*.05);vLW=lw.xyz;') });
/** Суша кільцем від мілини до краю: під водою землі немає, там живе відображення. Кольори вершин потрібні лише двійникові у воді. */
function ground() {
  const N = 46, S = 300, pos = [], col = [], idx = [], c = C(0), a = C('#4f8f5c'), b = C('#9cc46f'), sand = C('#f3dcc6');
  for (let i = 0; i <= N; i++) for (let j = 0; j <= S; j++) { const q = j / S * 6.28319, r = lerp(W.shore(q) - 0.75, W.edge(q) * 0.9999, (i / N) ** 1.2), x = Math.cos(q) * r, z = Math.sin(q) * r; pos.push(x, W.terrainRaw(x, z), z); c.lerpColors(a, b, W.noise(x * 0.14, z * 0.14)).lerp(sand, smooth(3.6, 1.4, W.inland(x, z))); col.push(c.r, c.g, c.b); if (i < N && j < S) { const k = i * (S + 1) + j, w = S + 1; idx.push(k, k + 1, k + w, k + 1, k + w + 1, k + w); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const MARK = [ // гриб, кущ-куля, вежа з камінців, високий соняшник, очеретяний курінь
  () => merge([cyl(0.2, 0.28, 1.2, '#fff3e2', 0, 0.5, 0), paint(new THREE.SphereGeometry(0.85, 16, 8, 0, 6.283, 0, 1.57).scale(1, 0.75, 1).translate(0, 1, 0), '#ef6f6c'), ...[0, 1.3, 2.6, 3.9, 5.2].map((a) => ball(0.13, '#fff7e8', Math.cos(a) * 0.55, 1.46, Math.sin(a) * 0.55, 1, 0.6, 1))]),
  () => merge([ball(0.85, '#4fa07c', 0, 0.7, 0), ball(0.55, '#5cb08a', 0.6, 0.45, 0.3), ...[0, 1, 2, 3, 4, 5].map((i) => ball(0.13, '#fff1a8', Math.cos(i * 1.9) * 0.7, 0.8 + (i % 3) * 0.28, Math.sin(i * 1.9) * 0.6))]),
  () => merge([[0.62, 0.25], [0.5, 0.72], [0.38, 1.12], [0.27, 1.45], [0.17, 1.7]].map(([r, y], i) => ball(r, i % 2 ? '#a79bb8' : '#d9cfe0', (i % 2) * 0.06, y, 0, 1, 0.5, 1))),
  () => merge([cyl(0.05, 0.07, 2, '#5d9b63', 0, 0.95, 0, 6), ...Array.from({ length: 10 }, (_, i) => ball(0.2, '#ffcf4a', Math.cos(i * 0.628) * 0.52, 2.05 + Math.sin(i * 0.628) * 0.52, 0.1, 1.15, 1.15, 0.35)), ball(0.36, '#8a5a3c', 0, 2.05, 0.16, 1, 1, 0.4), ball(0.3, '#5d9b63', 0.3, 0.8, 0, 1.2, 0.3, 0.6)]),
  () => merge([paint(new THREE.ConeGeometry(0.85, 1.9, 9).translate(0, 0.95, 0), '#dcb878'), cyl(0.9, 0.9, 0.12, '#b98d54', 0, 0.35, 0), ball(0.14, '#ff9ec4', 0, 1.98, 0)]),
];
/** Гніздо: перший постійний слід гравця у світі. Сплетений обідок і троє яєць, лише примітиви, без моделі.
 * NEST_LIFT піднімає його над килимом трави: без цього в густих місцях берега гніздо тоне в стеблах. */
const NEST_LIFT = 0.3;
const nestGeo = () => merge([
  paint(new THREE.TorusGeometry(0.46, 0.16, 8, 20).rotateX(Math.PI / 2).translate(0, 0.14, 0), '#9c7248'),
  // Основа заходить у ґрунт і тримає обідок над травою навіть на схилі.
  cyl(0.52, 0.34, NEST_LIFT + 0.32, '#7a5636', 0, -NEST_LIFT / 2 - 0.04, 0, 20),
  ball(0.12, '#cfe8f0', -0.14, 0.2, 0.08), ball(0.12, '#d8ecec', 0.13, 0.19, -0.09), ball(0.12, '#e3f1e0', 0.02, 0.21, 0.13),
]);
const starShape = () => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r = i % 2 ? 0.27 : 0.62; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } return new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 }).translate(0, 0.62, -0.06); };
const ITEM = [
  () => merge([ball(0.44, '#ffdf7a', 0, 0.46, 0, 1, 1.02, 1), cyl(0.15, 0.2, 0.4, '#bff0ea', 0, 1.02, 0), cyl(0.17, 0.17, 0.2, '#a5714e', 0, 1.28, 0), ball(0.17, '#ffffff', -0.17, 0.62, 0.32, 0.6, 1, 0.5)]),
  () => merge([...Array.from({ length: 7 }, (_, i) => { const a = (i - 3) * 0.36; return paint(xf(new THREE.ConeGeometry(0.19, 1.12, 7).rotateX(Math.PI).translate(0, 0.6, 0), 0, 0, 0, 0, 0, -a, 1, 1, 0.8), i % 2 ? '#ff9ec4' : '#fff0ea'); }), ball(0.26, '#ff86b2', 0, 0.12, 0, 1.3, 0.7, 0.9), ball(0.17, '#ffffff', 0, 0.42, 0.24)]),
  () => paint(starShape(), '#ffeaa0'),
];
const archGeo = () => merge(Array.from({ length: 17 }, (_, i) => { const a = i / 16 * Math.PI, q = Lush.boulder(0.54, i).scale(1.05 + 0.1 * Math.sin(i * 5), 0.98, 1.15); return paintSmooth(xf(q, Math.cos(a) * W.ARCH.R, Math.sin(a) * W.ARCH.R, 0, 0, 0.2 * Math.sin(i * 3), a + Math.PI / 2), ['#d9cfe0', '#c4b8d0', '#eadfe6'][i % 3]); }));
/** Спогад: той самий кристал, що й у долині (world.js MEMORIES), простіший за форму загубленої речі. */
const memGeo = () => paintSmooth(new THREE.OctahedronGeometry(0.32, 0).scale(0.8, 1.35, 0.8), '#d9c4ff');
const FLAT = 'varying vec3 w;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}';

/** Чи дивимося на точку w крізь воду озера. */
const THROUGH = '(w.y<0.&&cameraPosition.y>0.&&length(mix(cameraPosition,w,cameraPosition.y/(cameraPosition.y-w.y)).xz)<27.+2.*sin(3.*atan(mix(cameraPosition,w,cameraPosition.y/(cameraPosition.y-w.y)).z,mix(cameraPosition,w,cameraPosition.y/(cameraPosition.y-w.y)).x)+.6)+sin(5.*atan(mix(cameraPosition,w,cameraPosition.y/(cameraPosition.y-w.y)).z,mix(cameraPosition,w,cameraPosition.y/(cameraPosition.y-w.y)).x)+1.))';
/** Природа озера: вишні на терасах, гліцинії схиляються до води, рожевий світанок. */
export function wild() {
  return Lush.world(W, { seed: 52, trees: species(W.TREES, [['sakura', 0.58, 1.12], ['wisteria', 0.24, 1.15], ['oak', 0.1, 0.8], ['gold', 0.08, 1.05]], { near: (x, z) => W.inland(x, z) - 1, wet: ['wisteria', 1, 1.15] }), pathDist: undefined, sandy: (x, z) => smooth(3.2, 1.2, W.inland(x, z) + (W.noise(x * 0.5, z * 0.5) - 0.5) * 1.6),
    keep: [[W.GATE.x, W.GATE.z, 4], [W.SPAWN.x, W.SPAWN.z, 2.5], ...W.MARKS.map((m) => [m.x, m.z, 1.8]), ...W.STONES.map((m) => [m.x, m.z, 1.9])], land: (r) => { const a = r() * 6.283, d = 30 + Math.sqrt(r()) * 24; return [Math.cos(a) * d, Math.sin(a) * d]; }, count: { bushes: 46, rocks: 110, ferns: 160 },
    CROWNS: { wisteria: { lo: '#4f8a63', hi: '#b9d98a' } }, PETALS: [0, 2, 3, 0, 5], FLOWERS: { all: 1300, dense: 1400, R: 55 }, SLICE: { x: 0, z: 0, r: 55 }, grassTone: Lush.toned('#5aa06a', 0.34, '#c6c870') });
}
export function buildLake(scene, { level, Q, G }) {
  let bunny = null, cape = null; scene.traverse((o) => { if (o.isSkinnedMesh && !bunny) bunny = o; }); cape = scene.children.find((o) => o.isMesh && o.material?.side === THREE.DoubleSide && o.material.map); // зайчик уже на сцені: шукаємо, що віддзеркалити
  const under = new THREE.Group(); under.scale.y = -1; scene.add(under); const mm = mirrorMat(), real = mat({ rim: 0.18 });
  const add = (o, to = scene, cast = true) => { if (to === scene) { o.castShadow = cast; o.receiveShadow = true; } to.add(o); return o; };
  /** Річ на березі й вона ж у воді. */
  const both = (geo, x = 0, y = 0, z = 0, ry = 0, m = real, cast = true) => [scene, under].map((to) => { const o = add(new THREE.Mesh(geo, to === scene ? m : mm), to, cast); o.position.set(x, y, z); o.rotation.y = ry; return o; });
  const dummy = new THREE.Object3D(), crowd = (geo, list, m = real) => { const o = new THREE.InstancedMesh(geo, m, list.length); list.forEach((t, i) => { dummy.position.set(t.x, t.y, t.z); dummy.rotation.set(0, t.a, 0); dummy.scale.setScalar(t.s); dummy.updateMatrix(); o.setMatrixAt(i, dummy.matrix); }); o.frustumCulled = false; const q = new THREE.InstancedMesh(geo, mm, list.length); q.instanceMatrix = o.instanceMatrix; q.frustumCulled = false; add(o); add(q, under); return o; };
  const V = wild(), lush = Lush.grow(scene, V, G, Q, { land: false, sky: 'own', hole: THROUGH, fall: false, peaks: 0.55 }); both(ground(), 0, 0, 0, 0, mat({ std: true, vc: false, detail: 'ground', rough: 0.95 }), false); { const c = add(new THREE.Mesh(underside(W.edge, (x, z) => { const k = Math.hypot(x, z), e = W.edge(Math.atan2(z, x)) * 0.9999 / (k || 1); return W.terrainRaw(x * e, z * e); }, 36, 260, 22, 7), mat({ std: true, detail: 'cliff', head: ['', `vec3 w=vLW;if(${THROUGH})discard;`] }))); c.castShadow = false; }
  mountains(scene, { flip: -1, k: 0.55, hole: `{vec3 u=w;vec3 w=vec3(u.x,-u.y,u.z);if(!${THROUGH})discard;}` });
  // дерева, кущі й очерет біля берега мають двійника у воді; скільки їх малювати, вирішує справжня сітка
  const twins = lush.planted.filter((o) => o.isInstancedMesh && o.material.colorWrite && (o.castShadow || o.material.map === TEX.raceme)).map((o) => { const s = o.material, leaf = !!s.userData.depth, m = leaf ? mirrorMat({ billboard: true, side: THREE.DoubleSide, map: s.map, vc: false, grow: 0.62, sss: 0.4 }) : s.map ? mirrorMat({ map: s.map, vc: false, side: THREE.DoubleSide }) : mm, q = new THREE.InstancedMesh(o.geometry, m, o.instanceMatrix.count); q.instanceMatrix = o.instanceMatrix; q.instanceColor = o.instanceColor; q.boundingSphere = o.boundingSphere; q.frustumCulled = o.frustumCulled; under.add(q); return [o, q]; });
  crowd(reedGeo(), W.REEDS, mat({ side: THREE.DoubleSide, wind: 0.13, flat: true, sss: 0.5 })); crowd(paint(new THREE.IcosahedronGeometry(1, 1).scale(1, 0.7, 0.85), '#b8adc2'), W.ROCKS);
  W.MARKS.forEach((m) => both(MARK[m.k](), m.x, m.y, m.z, m.a));
  // Мушлі «Усе знайдено»: та сама форма, що й загублена мушля на арці, але дрібніша й лежить одразу на березі.
  const shellPair = W.SHELLS.map((s) => { const p = both(ITEM[1](), s.x, s.y, s.z, s.a); p.forEach((o) => o.scale.setScalar(0.45)); return p; });
  // Спогади «Усе знайдено»: світний кристал над землею, зникає, щойно знайдений — як і мушлі, лише раз.
  const memMat = mat({ alive: true, rim: 0.4, glow: C('#c9b0ff').multiplyScalar(0.22) });
  const memPair = W.MEMORIES.map((m) => both(memGeo(), m.x, m.y + 0.9, m.z, 0, memMat));
  const flower = flowerGeo();
  const friends = W.FRIENDS.map(({ x, z }, i) => ({ body: both(friendGeo(i), x, 0, z), bloom: both(flower, x, 0, z) }));
  const nestPair = both(nestGeo()); nestPair.forEach((o) => { o.visible = false; });
  const stone = merge([cyl(W.STONE.r, W.STONE.r + 0.12, 0.5, '#e6dcea', 0, W.STONE.h - 0.25, 0, 20), paint(new THREE.TorusGeometry(W.STONE.r - 0.16, 0.05, 6, 28).rotateX(Math.PI / 2).translate(0, W.STONE.h, 0), '#9d8fb8'), paint(new THREE.CylinderGeometry(W.STONE.r, W.STONE.skirt, W.STONE.h + 0.1, 18, 1, true).translate(0, W.STONE.h / 2 - 0.1, 0), '#9cc0a4')]); W.STONES.forEach((s) => both(stone, s.x, s.top - W.STONE.h, s.z));
  both(merge([cyl(W.DAIS.r, W.DAIS.r + 0.1, 0.4, '#e6dcea', 0, W.DAIS.h - 0.2, 0, 28), paint(new THREE.CylinderGeometry(W.DAIS.r, W.DAIS.r + 0.55, W.DAIS.h + 0.1, 24, 1, true).translate(0, W.DAIS.h / 2 - 0.1, 0), '#9cc0a4')])); const archM = mat({ std: true, detail: 'rock', rim: 0.3 }); both(archGeo(), 0, 0, 0, 0, archM);
  // небо однакове вгорі й унизу, тому воно теж «відбивається» без другого рендеру
  const sky = new THREE.Mesh(new THREE.SphereGeometry(320, 24, 16), shader({ side: THREE.BackSide, transparent: false, uniforms: { f: { value: scene.fog.color } }, vertexShader: FLAT, fragmentShader: 'uniform vec3 f;uniform float uTime;uniform sampler2D uNoise;varying vec3 w;void main(){vec3 d=normalize(w-cameraPosition);float y=abs(d.y);vec3 c=mix(mix(f,vec3(.95,.55,.6),.62),vec3(.93,.72,.7),smoothstep(.0,.13,y));c=mix(c,vec3(.36,.66,.78),smoothstep(.1,.55,y));float n=texture2D(uNoise,d.xz/(y+.35)*.16+uTime*.0012).r;c+=vec3(.2,.13,.12)*smoothstep(.5,.8,n)*smoothstep(.04,.25,y);gl_FragColor=vec4(c,1.);}' })); sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);
  const water = new THREE.Mesh(new THREE.CircleGeometry(33, 48).rotateX(-Math.PI / 2), shader({ vertexShader: FLAT, uniforms: { calm: { value: 0 } }, fragmentShader: `uniform float uTime,calm;uniform sampler2D uNoise;varying vec3 w;void main(){vec3 v=normalize(cameraPosition-w);float a=atan(w.z,w.x),s=length(w.xz)-(27.+2.*sin(3.*a+.6)+sin(5.*a+1.));
    vec2 q=w.xz*vec2(.055,.085);float n=texture2D(uNoise,q+uTime*.006).r*.6+texture2D(uNoise,q*2.3-uTime*.009).r*.4,line=smoothstep(.045,.0,abs(n-.5))*smoothstep(-1.,.4,v.y+.2);
    float up=smoothstep(.05,.75,v.y);vec3 c=mix(vec3(.93,.72,.76),vec3(.2,.62,.66),up);float k=mix(.16,.34,up)+line*.13;c+=line*.16;float foam=smoothstep(-.75,-.1,s+sin(uTime*.8+a*20.)*.13)*(.45+.55*n);c=mix(c,vec3(1.,.95,.93),foam*.8);gl_FragColor=vec4(c,clamp(k+foam*.45,0.,.85));}` })); water.position.y = 0.002; water.renderOrder = -1; scene.add(water);
  const pads = new THREE.InstancedMesh(paint(new THREE.CylinderGeometry(1, 1, 0.03, 16, 1, false, 0.25, 5.8), '#6fb58c'), mat({ alive: true }), W.PADS.length); W.PADS.forEach((p, i) => { dummy.position.set(p.x, 0.03, p.z); dummy.rotation.set(0, p.a, 0); dummy.scale.set(p.s, 1, p.s); dummy.updateMatrix(); pads.setMatrixAt(i, dummy.matrix); }); pads.frustumCulled = false; scene.add(pads);
  const lotus = merge([0, 1].flatMap((r) => Array.from({ length: 7 }, (_, i) => paint(new THREE.SphereGeometry(0.2, 7, 5).scale(0.6, 1.6, 0.3).translate(0, 0.28, 0).rotateX(0.95 - r * 0.5).rotateY(i * 0.8976 + r * 0.45), r ? '#fff0f2' : '#ff9ec4'))).concat(ball(0.12, '#ffdc6e', 0, 0.16, 0))), buds = new THREE.InstancedMesh(lotus, mat({ alive: true, glow: '#2a1218' }), W.BUDS.length), buds2 = new THREE.InstancedMesh(lotus, mm, W.BUDS.length); buds2.instanceMatrix = buds.instanceMatrix; buds.frustumCulled = buds2.frustumCulled = false; scene.add(buds); under.add(buds2);
  const plank = paint(new THREE.BoxGeometry(W.BRIDGE.w * 2, 0.16, 1.86).translate(0, -0.08, 0), (x, y, z, c) => c.set(Math.abs(x) > 1 ? '#ffe9b8' : '#fff4f0')), deckM = mat({ alive: true, transparent: true, rim: 0.4 }); deckM.opacity = 0.88;
  const deck = new THREE.InstancedMesh(plank, deckM, W.BRIDGE.n), deck2 = new THREE.InstancedMesh(plank, mirrorMat({ glow: '#8a6a66' }), W.BRIDGE.n), step = (W.BRIDGE.z0 - W.BRIDGE.z1) / W.BRIDGE.n; deck.frustumCulled = deck2.frustumCulled = false; deck.receiveShadow = true; scene.add(deck); under.add(deck2);
  const slab = (m, i, k) => { const z = W.BRIDGE.z0 - (i + 0.5) * step, s = Math.max(0.001, k); dummy.position.set(0, W.deckY(z) - (1 - k) * 0.5, z); dummy.rotation.set(Math.atan2(W.deckY(z - 0.5) - W.deckY(z + 0.5), 1), 0, 0); dummy.scale.set(s, s, s); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); }; for (let i = 0; i < W.BRIDGE.n; i++) { slab(deck2, i, 1); deck.setColorAt(i, C('#fff')); }
  // коло арки: верхня половина над водою, нижня — під нею
  const fill = { value: 0 }, ringG = new THREE.TorusGeometry(W.ARCH.R - 0.72, 0.11, 8, 72, Math.PI), ringM = shader({ blending: THREE.AdditiveBlending, uniforms: { fill }, vertexShader: 'varying float a;void main(){a=1.-abs(uv.x*2.-1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float fill,uTime;varying float a;void main(){float k=step(a,fill)*(.8+.2*sin(uTime*2.+a*9.))+smoothstep(.06,.0,abs(a-fill))*step(.01,fill);gl_FragColor=vec4(vec3(1.,.86,.55)*k,k);}' });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(W.ARCH.R - 0.6, 48), shader({ side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { full: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float full,uTime;varying vec2 u;void main(){float d=length(u);gl_FragColor=vec4(mix(vec3(1.,.7,.6),vec3(.6,.9,1.),d),full*(.1+.3*smoothstep(.3,1.,d)+.05*sin(d*14.-uTime*2.)));}' })); disc.visible = false; disc.renderOrder = 1; scene.add(disc);
  const ringTop = new THREE.Mesh(ringG, ringM), ringLow = new THREE.Mesh(ringG, ringM); ringTop.renderOrder = 1; ringLow.renderOrder = -2; scene.add(ringTop); under.add(ringLow);
  // загублені речі: копія у воді є завжди, справжня з'являється, коли її покличуть
  const lost = ITEM.map((f, i) => { const g = f(), m2 = mirrorMat({ transparent: true, glow: C(TINT[i]).multiplyScalar(0.3) }), a = new THREE.Mesh(g, mat({ alive: true, rim: 0.3, glow: C(TINT[i]).multiplyScalar(0.16) })), b = new THREE.Mesh(g, m2), h = halo(TINT[i], 3.6, 0.5), h2 = halo(TINT[i], 3.6, 0.55); a.castShadow = true; h.renderOrder = 1; b.renderOrder = h2.renderOrder = 0; scene.add(a, h, h2); under.add(b); return { a, b, h, h2, t: 99, from: { x: 0, y: 0, z: 0 } }; });
  const slot = (i) => { const a = Math.PI * (0.75 - i * 0.25), R = W.ARCH.R + 0.5; return { x: Math.cos(a) * R, y: Math.sin(a) * R, z: 0 }; };
  const waves = Array.from({ length: 10 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, depthWrite: false, fog: false })); m.visible = false; m.renderOrder = 1; scene.add(m); return { m, t: 9, big: 1, sec: 1 }; }); let wi = 0;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 46, 16, 1, true).translate(0, 23, 0), new THREE.MeshBasicMaterial({ color: '#ffe2a0', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })); beam.renderOrder = 1; beam.visible = false; scene.add(beam);
  // зайчик у воді: та сама сітка й ті самі кістки, перевернута матриця; один виклик малювання
  const flip = new THREE.Matrix4().makeScale(1, -1, 1), twin = bunny && new THREE.SkinnedMesh(bunny.geometry, mm); if (twin) { twin.bind(bunny.skeleton, bunny.bindMatrix); twin.bindMode = 'detached'; twin.frustumCulled = false; twin.updateMatrixWorld = () => { twin.matrixWorld.multiplyMatrices(flip, bunny.matrixWorld); twin.bindMatrixInverse.copy(bunny.matrixWorld).invert(); }; scene.add(twin); }
  const cloak = cape && new THREE.Mesh(cape.geometry, mirrorMat({ vc: false, map: cape.material.map, side: THREE.DoubleSide })); if (cloak) { cloak.frustumCulled = false; cloak.updateMatrixWorld = () => { cloak.matrixWorld.multiplyMatrices(flip, cape.matrixWorld); }; scene.add(cloak); }
  let play = 0, grow = 0, bloom = -1, full = 0; const bright = C('#ffffff'), dim = C('#a99cc4'), k0 = new Float32Array(W.BRIDGE.n), petals = (r) => { W.BUDS.forEach((b, i) => { const s = smooth(0, 5, r - Math.hypot(b.x, b.z)); dummy.position.set(b.x, 0.03, b.z); dummy.rotation.set(0, b.a, 0); dummy.scale.set(lerp(0.3, 1.5, s), lerp(0.6, 1.4, s), lerp(0.3, 1.5, s)); dummy.updateMatrix(); buds.setMatrixAt(i, dummy.matrix); }); buds.instanceMatrix.needsUpdate = true; };
  const view = { lush, lost, beam, water, fill, twin, cloak, level, warm() { beam.visible = disc.visible = true; for (const w of waves) w.m.visible = true; for (const q of lost) q.a.visible = q.h.visible = true; },
    /** Після завантаження: повернуте вже на арці, дошки й лотоси — як були. */
    reset(G) { lost.forEach((q, i) => { q.t = G.got[i] ? 99 : 0; }); grow = G.open ? 1 : 0; k0.fill(0).forEach((_, i) => { k0[i] = i < G.planks ? 1 : 0; }); fill.value = G.done ? 1 : 0; full = G.done ? 1 : 0; bloom = G.done ? 60 : 0; petals(bloom); shellPair.forEach((p, i) => p.forEach((o) => { o.visible = !G.shells[i]; })); memPair.forEach((p, i) => p.forEach((o) => { o.visible = !G.memories[i]; })); },
    /** Мушлю піднято: ховаємо її пару (берег і відображення), один раз, назавжди для цього заходу. */
    shell(i) { shellPair[i].forEach((o) => { o.visible = false; }); },
    /** Спогад прочитано: ховаємо його кристал (берег і відображення), один раз, назавжди для цього заходу. */
    memory(i) { memPair[i].forEach((o) => { o.visible = false; }); },
    rise(i, p) { lost[i].t = 0; lost[i].from = { x: p.x, y: p.y, z: p.z }; },
    /** pos — [x, z] гнізда або null, поки його ще не поставили. Місце не рухається, тож достатньо виставити раз. */
    nest(pos) { if (!pos) { nestPair.forEach((o) => { o.visible = false; }); return; } const y = W.terrainRaw(pos[0], pos[1]) + NEST_LIFT; nestPair.forEach((o) => { o.visible = true; o.position.set(pos[0], y, pos[1]); }); },
    ring(x, y, z, color = '#ffffff', big = 4, sec = 1.6) { const r = waves[wi++ % waves.length]; Object.assign(r, { t: 0, big, sec }); r.m.position.set(x, Math.max(0.03, y), z); r.m.material.color.set(color); },
    draw(G, cam, t, dt, X) {
      friends.forEach(({ body, bloom }, i) => {
        const { x, z } = W.FRIENDS[i], yaw = Math.atan2(X.P.x - x, X.P.z - z);
        const y = (i === 2 ? 1 : .07) + Math.sin(t * (i === 2 ? 4 : 2) + i) * (i === 2 ? .19 : .05);
        body.forEach((o) => { o.position.y = y; o.rotation.y = yaw; });
        bloom.forEach((o) => { o.visible = !!G.got[i]; o.position.y = y + 1.46; o.rotation.y = yaw; });
      });
      // камера не пірнає: під водою лежать перевернуті копії, і казка б зламалася
      if (cam.position.y < 0.5 && Math.hypot(cam.position.x, cam.position.z) < 34) { cam.position.y = 0.5; cam.lookAt(X.rig.look); U.uCam.value.copy(cam.position); }
      sky.position.set(cam.position.x, 0, cam.position.z); for (const [o, q] of twins) { q.count = o.count; q.visible = o.visible && level !== 'low' && level !== 'mobile'; }
      lost.forEach((q, i) => {
        let x, y, z, s = 1, got = G.got[i]; const w = got ? q.from : { ...G.where(i) }; if (i === 2 && !got) { play = damp(play, G.star.tame && G.star.at >= 0 ? 1 : 0, 3, dt); const v = Math.atan2(w.x - cam.position.x, w.z - cam.position.z) + Math.sin(t * 1.1) * (cam.aspect < 1 ? 0.5 : 0.9); w.x += Math.sin(v) * 2.9 * play; w.z += Math.cos(v) * 2.9 * play; } // біля того, хто стоїть тихо, зірочка гойдається з боку в бік попереду: саме під каменем її не було б видно
        if (got) q.t += dt; const e = slot(i), f = got ? smooth(1.6, 4.4, q.t) : 0, bob = Math.sin(t * 1.6 + i * 2) * 0.08;
        x = lerp(w.x, e.x, f); z = lerp(w.z, e.z, f); y = lerp(w.y + (got ? smooth(0, 1.1, q.t) * 2 : 0), e.y, f) + Math.sin(Math.PI * f) * 3 + bob + 0.1; if (got) s = q.t < 0.7 ? 0.2 + 0.8 * smooth(0, 0.7, q.t) + Math.sin(q.t / 0.7 * Math.PI) * 0.25 : 1;
        const face = Math.atan2(cam.position.x - x, cam.position.z - z) * (1 - f) + Math.sin(t * 0.8 + i) * 0.35; q.a.visible = q.h.visible = !!got; q.a.position.set(x, y, z); q.a.rotation.y = face; q.a.scale.setScalar(s); q.b.position.set(x, y, z); q.b.rotation.y = face; q.b.scale.setScalar(got ? 1 : 1.15); q.h.position.set(x, y + 0.6, z); q.h2.position.set(x, -y - 0.6, z); q.h.material.opacity = 0.4; q.h2.material.opacity = got ? 0.3 : 0.5 + 0.16 * Math.sin(t * 2.4 + i);
      });
      if (G.open) grow = Math.min(1, grow + dt / 3); deck.visible = grow > 0; if (deck.visible) { for (let i = 0; i < W.BRIDGE.n; i++) { slab(deck, i, smooth(i / W.BRIDGE.n * 0.75, i / W.BRIDGE.n * 0.75 + 0.25, grow)); k0[i] = damp(k0[i], i < G.planks ? 1 : 0, 6, dt); deck.setColorAt(i, dummy.c ??= C(0)); deck.setColorAt(i, dummy.c.lerpColors(dim, bright, k0[i])); } deck.instanceMatrix.needsUpdate = deck.instanceColor.needsUpdate = true; }
      fill.value = damp(fill.value, G.done ? 1.01 : G.planks / W.BRIDGE.n * 0.86, 3, dt); full = damp(full, G.done ? 1 : 0, 0.9, dt); disc.visible = full > 0.01; archM.userData.glow.value.setRGB(0.42, 0.26, 0.2).multiplyScalar(full); disc.material.uniforms.full.value = full; if (G.done && bloom < 45) petals(bloom += dt * 7);
      for (const r of waves) { r.t += dt; r.m.visible = r.t < r.sec; if (r.m.visible) { const k = r.t / r.sec; r.m.scale.setScalar(0.3 + k * r.big); r.m.material.opacity = (1 - k) ** 2 * 0.8; } }
      const h = G.hint; beam.material.opacity = damp(beam.material.opacity, h ? 0.26 : 0, 1.5, dt); beam.visible = beam.material.opacity > 0.005; if (h) beam.position.set(h.x, 0, h.z);
      const wet = Math.hypot(cam.position.x, cam.position.z) < 48; if (twin) twin.visible = wet; if (cloak) cloak.visible = wet && cape.visible;
    } }; return view;
}
