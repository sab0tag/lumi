// Плащ має рухатися щокадру всією тканиною, а не лише кріпленням: регресія на реальному createPlay.frame.
// Історія: вільні ряди (не кріплення) оновлювались лише на кроці фізики 1/60 — на 90+ Гц замирали між кроками
// (b8b9d7c і раніше). Часткова правка (133c6bf/e6fdce4) прибрала замирання кріплення, але не вільних рядів,
// і додала ривок розтягу-схлопування. Наступна правка (b8b9d7c) прибрала замирання вільних рядів, але
// незалежна перевірка показала залишкову пульсацію на 90 Гц і нерівному кроці: фізика брала одну поточну
// матрицю грудей на всі підкроки кадру, тож результат залежав від ритму кадрів. Ця регресія ловить саме це —
// екранний крок вільних рядів (19, 58, 110), а не лише відсутність замирання чи поріг у світових одиницях.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setMaxListeners } from 'node:events';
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
globalThis.document = doc; globalThis.window = Object.assign(new EventTarget(), { innerWidth: 1920, innerHeight: 1080, document: doc });
setMaxListeners(100, doc, globalThis.window, N.joy, N.jump, N.view); // кожен fly() заново чіпляє слухачів createInput до тих самих заглушок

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
// Маршрут за методикою незалежної перевірки: старт (0,14,10) ширяння vz=-8, пряма 0-1.5с, поворот 1.5-3с
// (банк вліво-вправо), пікірування 2.7-3с, відпустити крила й сісти; reset на SPAWN; хода, біг, гальмування, спокій.
function driveAir(simT) {
  if (simT < 1.5) return { x: 0, z: -1, hold: true, jump: false, sprint: false, dive: false };
  if (simT < 2.2) return { x: 1, z: -1, hold: true, jump: false, sprint: false, dive: false };
  if (simT < 3.0) return { x: -1, z: -1, hold: true, jump: false, sprint: false, dive: simT >= 2.7 };
  return { x: 0, z: -1, hold: false, jump: false, sprint: false, dive: false };
}
function driveGround(simT) {
  if (simT < 1.5) return { x: 0, z: -0.48, hold: false, jump: false, sprint: false, dive: false };
  if (simT < 2.7) return { x: 0, z: -1, hold: false, jump: false, sprint: true, dive: false };
  return { x: 0, z: 0, hold: false, jump: false, sprint: false, dive: false };
}
/** Один прогін реального createPlay.frame: політ → посадка → reset на SPAWN → хода/біг/гальмування/спокій.
 * teleportAt, якщо задано, — момент (с від старту), коли герой миттєво зсувається на +35 одиниць по X. */
function fly(dtSeq, { maxSec = 8, teleportAt = null } = {}) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1920 / 1080, 0.1, 1000);
  const bunny = createBunny(buildGltf(), null), pool = { ripple() {} };
  const play = createPlay({ scene, cam, bunny, pool, canvas: N.view, calm: false });
  Object.assign(play.P, { x: 0, y: 14, z: 10, vx: 0, vy: 0, vz: -8, grounded: false, gliding: true, airT: 1 });
  let simT = 0, resetT = -1, didReset = false, teleported = false, teleFrame = -1;
  play.drive = () => (didReset ? driveGround(simT - resetT) : driveAir(simT));
  const frames = []; let t = 0, i = 0;
  while (t < maxSec) {
    const dt = Array.isArray(dtSeq) ? dtSeq[i % dtSeq.length] : dtSeq;
    play.frame(dt, 50); simT += dt; cam.updateMatrixWorld(true);
    if (!didReset && simT >= 4.5) { play.reset(W.SPAWN); didReset = true; resetT = simT; }
    if (teleportAt != null && !teleported && simT >= teleportAt) { Object.assign(play.P, { x: play.P.x + 35 }); teleported = true; teleFrame = i; }
    const pos = bunny.cape.geometry.attributes.position.array, v = (idx) => [pos[idx * 3], pos[idx * 3 + 1], pos[idx * 3 + 2]];
    const toPx = (idx) => { const p = new THREE.Vector3(pos[idx * 3], pos[idx * 3 + 1], pos[idx * 3 + 2]).project(cam); return [(p.x * 0.5 + 0.5) * 1920, (1 - (p.y * 0.5 + 0.5)) * 1080]; };
    const inv = bunny.root.getObjectByName('chest').matrixWorld.clone().invert();
    const local = idx => new THREE.Vector3(...v(idx)).applyMatrix4(inv).toArray();
    frames.push({ pin: local(6), local19: local(19), i, t: simT, tLocal: didReset ? simT - resetT : simT, phase: didReset ? 'ground' : 'air', grounded: play.P.grounded,
      v6: v(6), v19: v(19), v58: v(58), v110: v(110), px19: toPx(19), px58: toPx(58), px110: toPx(110) });
    t += dt; i++;
  }
  return { frames, teleFrame };
}
const dist3 = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
const dist2 = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const win = (frames, phase, lo, hi, key = 't') => frames.filter((f) => f.phase === phase && f[key] >= lo && f[key] < hi);
/** Скільки разів поспіль вершина `key` не зрушила між кадрами у вікні — замирання. */
function freezes(frameWin, key) { let n = 0; for (let k = 1; k < frameWin.length; k++) if (dist3(frameWin[k - 1][key], frameWin[k][key]) < 1e-6) n++; return n; }
/** p95 екранного кроку (px) вершини `key` між сусідніми кадрами вікна. */
function p95Step(frameWin, key) {
  const steps = []; for (let k = 1; k < frameWin.length; k++) steps.push(dist2(frameWin[k - 1][key], frameWin[k][key]));
  if (!steps.length) return 0; steps.sort((a, b) => a - b); return steps[Math.min(steps.length - 1, Math.floor(steps.length * 0.95))];
}

const RATES = { '30 Гц': 1 / 30, '60 Гц': 1 / 60, '90 Гц': 1 / 90, '120 Гц': 1 / 120, 'нерівний крок 12/21/14/19 мс': [0.012, 0.021, 0.014, 0.019] };

test('плащ: вільні ряди не замирають у польоті й на ходу/бігу, на всіх режимах кадрів', () => {
  for (const [name, dtSeq] of Object.entries(RATES)) {
    const { frames } = fly(dtSeq);
    const straight = win(frames, 'air', 0.9, 1.5), turn = win(frames, 'air', 1.5, 2.9);
    const walk = win(frames, 'ground', 0.5, 1.5, 'tLocal'), run = win(frames, 'ground', 1.9, 2.6, 'tLocal');
    assert.ok(frames.some(f => f.phase === 'air' && f.grounded), `${name}: герой не приземлився й не дійшов до ходи`);
    for (const section of [straight, turn, walk, run]) assert.ok(section.length > 2, name);
    for (const f of frames) assert.ok(dist3(f.pin, [0, 0.165, -0.24575]) < 1e-5, name);
    for (const key of ['v19', 'v58', 'v110']) {
      const lengths = straight.map(f => dist3(f.v6, f[key]));
      assert.ok(Math.max(...lengths) - Math.min(...lengths) > 0.001, name + ': тканина нерухома відносно грудей ' + key);
      assert.equal(freezes(straight, key), 0, `${name}: ${key} замирає на прямій`);
      assert.equal(freezes(turn, key), 0, `${name}: ${key} замирає в повороті`);
      assert.equal(freezes(walk, key), 0, `${name}: ${key} замирає на ході`);
      assert.equal(freezes(run, key), 0, `${name}: ${key} замирає на бігу`);
    }
  }
});

// На 69e07d2 колайдери випереджали кріплення на проміжних підкроках.
// На 90 Гц це давало цикл у три кадри з p95 2.443 px у першому вільному ряду.
test('плащ: екранний крок вільних рядів на прямій і нерівному кроці не стрибає вище виміреної межі', () => {
  for (const [name, dtSeq] of Object.entries(RATES)) {
    const { frames } = fly(dtSeq);
    const straight = win(frames, 'air', 0.9, 1.5);
    // Допуск на крок пропорційний найбільшій тривалості кадру.
    const dtMax = Array.isArray(dtSeq) ? Math.max(...dtSeq) : dtSeq;
    const limit = 20 * dtMax;
    for (const key of ['px19', 'px58', 'px110']) {
      const p95 = p95Step(straight, key);
      assert.ok(p95 < limit, `${name}: ${key} екранний крок p95=${p95.toFixed(3)}px ≥ межі ${limit}px`);
    }
    for (let i = 1; i < straight.length; i++) {
      const a = straight[i - 1], b = straight[i];
      assert.ok(dist3(a.local19, b.local19) < 0.2 * (b.t - a.t), name + ': ривок відносно грудей');
    }
  }
});

test('плащ: телепорт не тягне сітку через карту', () => {
  for (const dtSeq of Object.values(RATES)) {
    const { frames, teleFrame } = fly(dtSeq, { maxSec: 2, teleportAt: 0.05 });
    const after = frames.slice(teleFrame + 1, teleFrame + 6);
    assert.ok(after.length === 5, 'замало кадрів після телепорту для перевірки');
    for (const f of after) {
      const radius = Math.max(dist3(f.v6, f.v19), dist3(f.v6, f.v58), dist3(f.v6, f.v110));
      assert.ok(radius < 1.5, `після телепорту радіус вільних рядів від точки 6 = ${radius.toFixed(3)} — тканина тягнеться через карту`);
    }
  }
});

/** Зліт, планування з хитанням (крен і поворот), коротке пікірування, планування до посадки — усе в межах карти-зрізу. */
function drive(simT) {
  if (simT < 1) return { x: 0, z: 0, hold: true, jump: false, sprint: false, dive: false };
  if (simT < 2.2) return { x: Math.sin(simT * 3) * 0.6, z: -0.3, hold: true, jump: false, sprint: false, dive: false };
  if (simT < 2.6) return { x: 0, z: 0.2, hold: true, jump: false, sprint: false, dive: true };
  return { x: 0, z: 0, hold: true, jump: false, sprint: false, dive: false };
}
/** Один прогін реального createPlay.frame на заданому кроці кадру (число або послідовність для нерівного FPS). */
function glide(dtSeq, maxSec = 20) {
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
/** Скільки разів поспіль вершина `key` не зрушила між кадрами в польоті — замирання вільного ряду. */
function airFreezes(frames, key) {
  const air = frames.filter((f) => !f.grounded); let n = 0;
  for (let k = 1; k < air.length; k++) if (dist3(air[k - 1][key], air[k][key]) < 1e-6) n++;
  return n;
}
/** Найбільша друга різниця довжини відрізка a–b у польоті: ловить чергування «розтяг — схлопування», а не плавну зміну. */
function stretchJitter(frames, a, b) {
  const len = frames.filter((f) => !f.grounded).map((f) => dist3(f[a], f[b])); let max = 0;
  for (let k = 1; k < len.length - 1; k++) max = Math.max(max, Math.abs(len[k] - (len[k - 1] + len[k + 1]) / 2));
  return max;
}

test('плащ: вільні ряди тканини рухаються щокадру на 30/60/90/120 Гц і нерівному кроці, без замирання й без ривків розтягу', () => {
  for (const [name, dtSeq] of Object.entries(RATES)) {
    const frames = glide(dtSeq);
    assert.ok(frames.some((f) => !f.grounded), `${name}: жодного кадру в польоті`);
    assert.ok(frames.some((f) => f.grounded), `${name}: не приземлився`);
    for (const key of ['v19', 'v58', 'v110']) assert.equal(airFreezes(frames, key), 0, `${name}: вільний ряд ${key} замирає між кадрами`);
    for (const [a, b] of [['v6', 'v19'], ['v58', 'v110']]) {
      const j = stretchJitter(frames, a, b);
      assert.ok(j < 0.06, `${name}: тканина ${a}-${b} смикається (ривок ${j.toFixed(4)}) — верхній і вільний ряди рухаються різними темпами`);
    }
  }
});
