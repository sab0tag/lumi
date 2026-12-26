// Плащ має рухатися щокадру всією тканиною, а не лише кріпленням: регресія на реальному createPlay.frame.
// Раніше вільні ряди (не кріплення) оновлювались лише на кроці фізики 1/60 — на 90+ Гц вони «замирали» між кроками.
// Часткова правка прибрала замирання кріплення, але не вільних рядів, і додала нову біду: довжина між кріпленням
// і першим вільним рядом почала стрибати (тканина то розтягувалась, то схлопувалась), бо один ряд рухався щокадру,
// а інший — раз на 1/60. Ця регресія дивиться саме на вільні ряди (точки 19, 58, 110), а не тільки на кріплення (6).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

const ctxStub = () => ({
  fillRect() {}, beginPath() {}, ellipse() {}, fill() {}, stroke() {}, moveTo() {}, lineTo() {},
  quadraticCurveTo() {}, save() {}, restore() {}, translate() {}, rotate() {}, closePath() {},
  createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }),
  set fillStyle(v) {}, get fillStyle() { return '#000'; }, set strokeStyle(v) {}, get strokeStyle() { return '#000'; },
  set globalAlpha(v) {}, get globalAlpha() { return 1; }, set lineWidth(v) {}, get lineWidth() { return 1; }, set lineCap(v) {}, get lineCap() { return 'butt'; },
});
const node = () => Object.assign(new EventTarget(), { style: {}, classList: { set: new Set(), toggle(n, v) { this.set[v ? 'add' : 'delete'](n); } }, firstElementChild: { style: {} }, setPointerCapture() {} });
const N = { joy: node(), jump: node(), view: node() };
const doc = Object.assign(new EventTarget(), { hidden: false, menu: null, querySelector() { return this.menu; }, createElement: () => ({ width: 0, height: 0, getContext: () => ctxStub() }), getElementById: (id) => N[id] ?? null });
// bunny.js й slice-play.js (через input.js) очікують браузерні document/window; тут це мінімальні EventTarget-заглушки, як у tests/input.test.js.
globalThis.document = doc; globalThis.window = Object.assign(new EventTarget(), { innerWidth: 390, innerHeight: 800, document: doc });

const { createBunny } = await import('../web/js/bunny.js');
const { createPlay } = await import('../web/js/slice-play.js');
const W = await import('../web/js/slice-world.js');

// Процедурний скелет персонажа: ті самі кістки й ієрархія, що в tools/build-assets.js, без залежності від .glb.
const SPEC = [
  ['hips', -1, 0, 0.36, 0], ['chest', 0, 0, 0.6, 0], ['head', 1, 0, 0.8, 0],
  ['earL1', 2, -0.13, 1.23, -0.03], ['earL2', 3, -0.175, 1.46, -0.045], ['earL3', 4, -0.21, 1.68, -0.055],
  ['earR1', 2, 0.13, 1.23, -0.03], ['earR2', 6, 0.175, 1.46, -0.045], ['earR3', 7, 0.21, 1.68, -0.055],
  ['armL', 1, -0.17, 0.67, 0.03], ['foreL', 9, -0.3, 0.55, 0.06],
  ['armR', 1, 0.17, 0.67, 0.03], ['foreR', 11, 0.3, 0.55, 0.06],
  ['legL', 0, -0.13, 0.3, 0.02], ['footL', 13, -0.15, 0.1, 0],
  ['legR', 0, 0.13, 0.3, 0.02], ['footR', 15, 0.15, 0.1, 0],
  ['tail', 0, 0, 0.36, -0.2],
];
function buildGltf() {
  const scene = new THREE.Group(), bones = [], abs = [];
  SPEC.forEach(([name, parent, x, y, z], i) => {
    const b = new THREE.Bone(); b.name = name; abs[i] = [x, y, z];
    if (parent === -1) b.position.set(x, y, z); else { const [px, py, pz] = abs[parent]; b.position.set(x - px, y - py, z - pz); bones[parent].add(b); }
    bones[i] = b;
  });
  scene.add(bones[0]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0]), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array([1, 1, 1]), 3));
  geo.setIndex([0, 0, 0]);
  const skin = new THREE.SkinnedMesh(geo, new THREE.MeshStandardMaterial());
  skin.bind(new THREE.Skeleton(bones)); scene.add(skin);
  return { scene };
}
/** Зліт, планування з хитанням (крен і поворот), коротке пікірування, планування до посадки — усе в межах карти-зрізу. */
function drive(simT) {
  if (simT < 1) return { x: 0, z: 0, hold: true, jump: false, sprint: false, dive: false };
  if (simT < 2.2) return { x: Math.sin(simT * 3) * 0.6, z: -0.3, hold: true, jump: false, sprint: false, dive: false };
  if (simT < 2.6) return { x: 0, z: 0.2, hold: true, jump: false, sprint: false, dive: true };
  return { x: 0, z: 0, hold: true, jump: false, sprint: false, dive: false };
}
/** Один прогін реального createPlay.frame на заданому кроці кадру (число або послідовність для нерівного FPS). */
function fly(dtSeq, maxSec = 20) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 1000);
  const bunny = createBunny(buildGltf(), null), pool = { ripple() {} };
  const play = createPlay({ scene, cam, bunny, pool, canvas: N.view, calm: true });
  Object.assign(play.P, { x: 0, y: W.groundAt(0, 0).h + 9, z: 0, vx: 0, vy: -1, vz: -3, grounded: false, airT: 1 });
  let simT = 0; play.drive = () => drive(simT);
  const frames = []; let t = 0, i = 0, landedStreak = 0;
  while (t < maxSec) {
    const dt = Array.isArray(dtSeq) ? dtSeq[i % dtSeq.length] : dtSeq;
    play.frame(dt, 50); simT += dt;
    const pos = bunny.cape.geometry.attributes.position.array, v = (idx) => [pos[idx * 3], pos[idx * 3 + 1], pos[idx * 3 + 2]];
    frames.push({ grounded: play.P.grounded, v6: v(6), v19: v(19), v58: v(58), v110: v(110) });
    t += dt; i++; landedStreak = play.P.grounded ? landedStreak + 1 : 0;
    if (landedStreak > 60) break;
  }
  return frames;
}
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
/** Скільки разів поспіль вершина `key` не зрушила між кадрами в польоті — замирання вільного ряду. */
function freezes(frames, key) {
  const air = frames.filter((f) => !f.grounded); let n = 0;
  for (let k = 1; k < air.length; k++) if (dist(air[k - 1][key], air[k][key]) < 1e-6) n++;
  return n;
}
/** Найбільша друга різниця довжини відрізка a–b у польоті: ловить чергування «розтяг — схлопування», а не плавну зміну. */
function stretchJitter(frames, a, b) {
  const len = frames.filter((f) => !f.grounded).map((f) => dist(f[a], f[b])); let max = 0;
  for (let k = 1; k < len.length - 1; k++) max = Math.max(max, Math.abs(len[k] - (len[k - 1] + len[k + 1]) / 2));
  return max;
}

test('плащ: вільні ряди тканини рухаються щокадру на 30/60/90/120 Гц і нерівному кроці, без замирання й без ривків розтягу', () => {
  const configs = { '30 Гц': 1 / 30, '60 Гц': 1 / 60, '90 Гц': 1 / 90, '120 Гц': 1 / 120, 'нерівний крок 12/21/14/19 мс': [0.012, 0.021, 0.014, 0.019] };
  for (const [name, dtSeq] of Object.entries(configs)) {
    const frames = fly(dtSeq);
    assert.ok(frames.some((f) => !f.grounded), `${name}: жодного кадру в польоті`);
    assert.ok(frames.some((f) => f.grounded), `${name}: не приземлився`);
    for (const key of ['v19', 'v58', 'v110']) assert.equal(freezes(frames, key), 0, `${name}: вільний ряд ${key} замирає між кадрами`);
    for (const [a, b] of [['v6', 'v19'], ['v58', 'v110']]) {
      const j = stretchJitter(frames, a, b);
      assert.ok(j < 0.06, `${name}: тканина ${a}-${b} смикається (ривок ${j.toFixed(4)}) — верхній і вільний ряди рухаються різними темпами`);
    }
  }
});
