import * as THREE from 'three';
import * as W from './world.js';
import { RESTORE, LIGHT, MEMORY, MOVE, GUIDE } from './config.js';
import { createPlayer, stepPlayer } from './player.js';
import { Duet, SONGS } from './resonance.js';
import * as Save from './save.js';
import { missing, nextOrb, orbGoal } from './guide.js';
import { U, mat, halo, haloTex, shader } from './gfx.js';
import { buildScenery, flowerGeo, cullSectors, createBeam } from './scenery.js';
import { createBunny, createPuff, createSpark } from './bunny.js';
import * as A from './audio.js';
import * as H from './hud.js';
const { damp, clamp, smooth, lerp } = W, $ = (id) => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- сцена ----------
const canvas = $('view'), gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
let grassK = 1, dpr = Math.min(devicePixelRatio || 1, H.touch ? 1.5 : 1.6);
gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(55, 1, 0.1, 900); scene.fog = new THREE.FogExp2(0xffffff, 0.006);
const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.6), sun = new THREE.DirectionalLight(0xffffff, 2); sun.castShadow = true; sun.shadow.mapSize.setScalar(H.touch ? 1024 : 1536); Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 150 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; scene.add(hemi, sun, sun.target);
const N = { sky: new THREE.Color('#8f8fd8'), gnd: new THREE.Color('#4a3f6e'), sun: new THREE.Color('#b9b4ff'), fog: new THREE.Color().setRGB(0.32, 0.24, 0.42) }, Dy = { sky: new THREE.Color('#d8ecff'), gnd: new THREE.Color('#a3b56a'), sun: new THREE.Color('#ffe2b0'), fog: new THREE.Color().setRGB(0.72, 0.78, 0.8) };
const world = buildScenery(scene), bunny = createBunny(), spark = createSpark(); scene.add(bunny.root, spark);
const resize = () => { const w = innerWidth, h = innerHeight; gl.setPixelRatio(dpr); gl.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 68 : 55; cam.updateProjectionMatrix(); }; addEventListener('resize', resize); resize();

// ---------- стан ----------
let S = Save.load(), P = createPlayer(), t = 0, mode = 'title', duet = null, camYaw = Math.PI, camPitch = 0.24, camDist = 6.4, finaleT = -1, wake = 0, saveT = 0, hintT = 0, savedOk = true, dawn = 0;
const flash = {}, near = { kind: null }, rest = [0, 1, 2, 3].map(() => ({ r: 0, to: 0, wave: 0, sec: 6 })), hints = new Set();
const awakened = () => S.stones.length, count = () => awakened() + (S.finale ? 1 : 0);
const puffs = W.CREATURES.map((c, i) => { const m = createPuff(i); scene.add(m); return { ...c, i, m, hx: c.x, hz: c.z, yaw: i * 2, hop: 0, tx: c.x, tz: c.z, wait: i, joy: 0, awake: 0 }; });

// орби та спогади
const orbG = new THREE.BufferGeometry(); orbG.setAttribute('position', new THREE.Float32BufferAttribute(W.ORBS.flatMap((o) => [o.x, o.y, o.z]), 3)); const orbA = new THREE.Float32BufferAttribute(W.ORBS.map(() => 1), 1); orbG.setAttribute('a', orbA);
const orbs = new THREE.Points(orbG, shader({ blending: THREE.AdditiveBlending, uniforms: { uM: { value: haloTex } }, vertexShader: 'uniform float uTime;attribute float a;varying float v;void main(){vec3 p=position;p.y+=sin(uTime*1.6+p.x)*.18;vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;v=a*(.85+.15*sin(uTime*3.+p.z));gl_PointSize=a*min(180.,1500./-m.z);}', fragmentShader: 'uniform sampler2D uM;varying float v;void main(){float d=length(gl_PointCoord-.5);float h=texture2D(uM,gl_PointCoord).a;gl_FragColor=vec4(mix(vec3(1.,.62,.2),vec3(1.,.95,.75),smoothstep(.16,.03,d))*(h*.8+smoothstep(.12,.05,d)),1.)*v;}' })); orbs.frustumCulled = false; scene.add(orbs);
const crystals = W.MEMORIES.map((m) => { const g = new THREE.Group(), c = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0).scale(0.8, 1.35, 0.8), mat({ alive: true, vc: false, color: '#d9c4ff', glow: '#4a3f8a', rim: 0.8 })); g.add(c, halo('#c9b0ff', 3.6, 0.7)); g.position.set(m.x, m.y, m.z); scene.add(g); return g; });
// дороговкази: стовп світла над Деревом і промінь над найближчим світлячком
const treeBeam = createBeam(3, 150, '#ffd98a', 0.55), orbBeam = createBeam(0.55, 70, '#ffc766', 0.8); treeBeam.m.position.set(W.TREE.x, W.TREE.y, W.TREE.z); scene.add(treeBeam.m, orbBeam.m);
const guide = { orb: -1, left: 0, gaze: 0, text: '', textT: 0 };
// іскри
const PN = 500, pp = new Float32Array(PN * 3), pc = new Float32Array(PN * 4), pv = Array.from({ length: PN }, () => ({ x: 0, y: 0, z: 0, l: 0, m: 1, g: 0 })); let pi = 0; const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('c', new THREE.BufferAttribute(pc, 4));
const pts = new THREE.Points(pg, shader({ blending: THREE.AdditiveBlending, uniforms: { uM: { value: haloTex } }, vertexShader: 'attribute vec4 c;varying vec4 v;void main(){v=c;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(70.,260.*c.a/-m.z);}', fragmentShader: 'uniform sampler2D uM;varying vec4 v;void main(){gl_FragColor=vec4(v.rgb*texture2D(uM,gl_PointCoord).a*v.a,1.);}' })); pts.frustumCulled = false; scene.add(pts); const tc = new THREE.Color();
function burst(x, y, z, n, color, sp = 3, g = -1, life = 1.2) { tc.set(color); for (let i = 0; i < n; i++) { const k = pi++ % PN, a = Math.random() * 6.28, u = Math.random() * 2 - 1, q = Math.sqrt(1 - u * u), s = sp * (0.4 + Math.random() * 0.6); pp.set([x, y, z], k * 3); pc.set([tc.r, tc.g, tc.b, 1], k * 4); Object.assign(pv[k], { x: Math.cos(a) * q * s, y: u * s, z: Math.sin(a) * q * s, l: life * (0.6 + Math.random() * 0.6), m: life, g }); } }
// квіти на стежках гравця
const BL = ['#ffd0e4', '#fff0a8', '#cfc2ff', '#b7f0ff', '#ffb0a0'], bm = new THREE.InstancedMesh(flowerGeo(), mat({ side: THREE.DoubleSide, wind: 0.16, bend: true, alive: true, flat: true }), MEMORY.maxBlossoms), dm = new THREE.Object3D(); bm.frustumCulled = false; bm.count = 0; scene.add(bm); const born = [];
function putBlossom(i, s = 1) { const [x, y, z] = S.blossoms[i]; dm.position.set(x, y, z); dm.rotation.set(0, x * 9, 0); dm.scale.setScalar(Math.max(0.001, s * (0.85 + ((x * 13.7) % 1 + 1) % 1 * 0.5))); dm.updateMatrix(); bm.setMatrixAt(i, dm.matrix); bm.setColorAt(i, tc.set(BL[Math.abs(Math.round(x * 7 + z * 3)) % 5])); }
function drawBlossoms() { bm.count = S.blossoms.length; for (let i = 0; i < bm.count; i++) putBlossom(i, 1 + Math.min(S.visits, 6) * 0.05); bm.instanceMatrix.needsUpdate = true; if (bm.instanceColor) bm.instanceColor.needsUpdate = true; }
function plantStep() {
  if (!P.grounded || P.swimming || Math.hypot(P.vx, P.vz) < 2 || S.blossoms.length >= MEMORY.maxBlossoms || lifeAt(P.x, P.z) < 0.9) return; const g = W.groundAt(P.x, P.z, P.y + 0.3); if (g.kind !== 'grass') return;
  if (S.blossoms.some((b) => (b[0] - P.x) ** 2 + (b[2] - P.z) ** 2 < MEMORY.spacing ** 2)) return; const o = (Math.random() - 0.5) * 0.9, x = +(P.x + Math.cos(P.yaw) * o).toFixed(2), z = +(P.z - Math.sin(P.yaw) * o).toFixed(2), y = W.groundAt(x, z, P.y + 0.5).h; if (!Number.isFinite(y)) return;
  S.blossoms.push([x, +y.toFixed(2), z]); const i = S.blossoms.length - 1; bm.count = i + 1; putBlossom(i, 0.001); bm.instanceColor.needsUpdate = true; born.push({ i, a: 0 }); burst(x, y + 0.4, z, 3, '#ffe7a8', 0.7, 0.4, 0.8);
}
function lifeAt(x, z) { let l = 0; for (const r of U.uRest.value) if (r.w > 0.1) l = Math.max(l, 1 - smooth(r.w - 6, r.w, Math.hypot(x - r.x, z - r.y))); return l; }

function maxBeats() { return awakened() === 0 ? 0 : LIGHT.firstBeats + (awakened() - 1) * LIGHT.beatsPerStone + Math.floor(S.orbs.length / LIGHT.orbsPerBeat); }
function applyState() { // миттєво відтворити збережений світ
  Object.assign(guide, { orb: -1, left: 0, gaze: 0, text: '', textT: 0 }); treeBeam.on.value = orbBeam.on.value = 0;
  W.STONES.forEach((s, i) => { const on = S.stones.includes(i); Object.assign(rest[i], { r: on ? RESTORE.stoneRadius : 0, to: on ? RESTORE.stoneRadius : 0, wave: 0 }); U.uRest.value[i].set(s.x, s.z, 0, 0); });
  Object.assign(rest[3], { r: S.finale ? RESTORE.treeRadius : 0, to: S.finale ? RESTORE.treeRadius : 0, wave: 0 }); U.uRest.value[3].set(W.TREE.x, W.TREE.z, 0, 0); dawn = dawnGoal();
  W.ORBS.forEach((_, i) => orbA.setX(i, S.orbs.includes(i) ? 0 : 1)); orbA.needsUpdate = true; crystals.forEach((c, i) => { c.visible = !S.memories.includes(i); });
  W.POND.now = S.stones.includes(0) ? W.POND.level : -4; P.maxBeats = P.beats = maxBeats(); drawBlossoms(); puffs.forEach((q) => { q.awake = 0; }); H.counts(S.orbs.length, W.ORBS.length, S.memories.length);
}
const dawnGoal = () => (S.finale ? 1 : awakened() * 0.17);
function persist() { S.pos = [P.safe.x, P.safe.y, P.safe.z].map((v) => +v.toFixed(2)); const ok = Save.store(S); if (!ok && savedOk) H.say('Світ не зможе запам\'ятати', 'Браузер не дозволяє зберігати дані, тож прогрес зникне після закриття.', 6); savedOk = ok; }

// ---------- сценарій ----------
const target = () => { if (S.finale) { const i = S.memories.length < 3 ? [0, 1, 2].find((k) => !S.memories.includes(k)) : -1; return i >= 0 ? W.MEMORIES[i] : W.ORBS[guide.orb] || null; } if (awakened() === 3) return { x: W.TREE.x, z: W.TREE.z + 5, y: W.TREE.y + 1 }; if (awakened() === 0 && !S.memories.includes(0)) return W.MEMORIES[0]; return W.STONES[[0, 1, 2].find((i) => !S.stones.includes(i))]; };
function goalText() { if (S.finale) return S.memories.length < 3 ? 'Світ прокинувся. Знайди останні спогади' : guide.orb >= 0 ? guide.text : 'Світ прокинувся. Гуляй, де ходиш — розквітає'; if (awakened() === 3) return Math.hypot(W.TREE.x - P.x, W.TREE.z - P.z) < 14 ? 'Заспівай із Великим Деревом' : 'Повернись до Великого Дерева в центрі долини — воно поверне колір усьому світу'; if (awakened() === 0) return S.memories.includes(0) ? 'Знайди Камінь Води біля сухого озера' : 'Іди за Іскрою'; return awakened() === 1 && !S.stones.includes(1) ? 'Камінь Вітру чекає на скелі, на сході' : !S.stones.includes(2) ? 'Камінь Зорі — на острівці за північним краєм' : 'Розбуди останній камінь'; }
const T1 = H.touch ? { move: 'Веди лівим пальцем, правим оглядайся.', glide: 'Тримай кнопку крил у повітрі, щоб ширяти.', flap: 'Торкнися крил у повітрі, щоб змахнути ними.' } : { move: 'WASD — рух, миша з натиснутою кнопкою — огляд, пробіл — стрибок.', glide: 'Тримай пробіл у повітрі, щоб ширяти.', flap: 'Натисни пробіл у повітрі, щоб змахнути крилами. На землі сили повертаються.' };
const once = (id, title, text, s) => { if (!hints.has(id)) { hints.add(id); H.say(title, text, s); } };
function startDuet(i) { duet = { d: new Duet(i === 3 ? 'tree' : W.STONES[i].id, t), i, end: 0, st: 'Слухай Іскру…' }; mode = 'duet'; P.vx = P.vz = 0; const s = i === 3 ? W.TREE : W.STONES[i]; P.yaw = Math.atan2(s.x - P.x, s.z - P.z); H.duetOpen(true); H.action(''); H.say('', '', 0, true); }
function stopDuet() { duet = null; mode = 'play'; H.duetOpen(false); }
function guideStep(dt) {
  // світлячки: лише після фіналу, коли їх лишилося кілька
  const left = missing(W.ORBS, S.orbs), i = S.finale && mode === 'play' ? nextOrb(W.ORBS, left, P, guide.orb) : -1; guide.left = left.length; guide.textT -= dt;
  if (i !== guide.orb) { guide.orb = i; guide.textT = 0; orbBeam.on.value = 0; if (i >= 0) { const o = W.ORBS[i]; orbBeam.m.position.set(o.x, o.y, o.z); once('orbs', 'Останні світлячки', 'Тонкий промінь світла стоїть над найближчим.', 6); } }
  if (i >= 0 && guide.textT <= 0) { guide.textT = GUIDE.textEvery; guide.text = orbGoal(left.length, W.ORBS[i], P); }
  for (const [b, on] of [[orbBeam, i >= 0], [treeBeam, awakened() === 3 && !S.finale]]) { b.on.value = damp(b.on.value, on ? 1 : 0, 1.2, dt); b.m.visible = b.on.value > 0.01; }
  // після третього каменя камера показує Дерево; рух або огляд одразу повертають керування
  if (guide.gaze > 0) {
    guide.gaze -= dt; if (duet || input.drag > 0 || Math.hypot(P.vx, P.vz) > 1) guide.gaze = 0;
    else if (guide.gaze < GUIDE.gaze) { const y = Math.atan2(W.TREE.x - P.x, W.TREE.z - P.z) - camYaw, k = calm ? 1 : 1 - Math.exp(-2 * dt); camYaw += Math.atan2(Math.sin(y), Math.cos(y)) * k; camPitch += (0.02 - camPitch) * k; }
  }
}
function awaken(i) {
  const notes = SONGS[i === 3 ? 'tree' : W.STONES[i].id].notes; A.sfx.bloom(notes); const s = i === 3 ? { ...W.TREE, y: W.TREE.y + 4 } : W.STONES[i]; burst(s.x, s.y + 2, s.z, 120, world.stones[i].color, 9, -2, 2.4);
  if (i === 3) { S.finale = true; Object.assign(rest[3], { r: 0, to: RESTORE.treeRadius, wave: 1, sec: RESTORE.treeSeconds }); finaleT = 0; mode = 'finale'; }
  else { S.stones.push(i); Object.assign(rest[i], { r: 0, to: RESTORE.stoneRadius, wave: 1, sec: RESTORE.seconds }); P.maxBeats = P.beats = maxBeats(); const all = awakened() === 3; if (all) guide.gaze = GUIDE.gazeDelay + GUIDE.gaze; H.say(W.STONES[i].name + ' прокинувся', all ? 'Усі три голоси зібрані. Повертайся до Великого Дерева, до стовпа світла: воно поверне колір усьому світу.' : [`Озеро згадало воду, а ти — крила. ${T1.flap}`, 'Вітер згадав дорогу вгору: шукай світлі потоки на півночі.', 'Зоря згадала свою пісню. Тепер Велике Дерево почує тебе.'][i], all ? 10 : 8); }
  persist();
}
function act() {
  if (mode !== 'play' || !near.kind) return; if (near.kind === 'stone') return startDuet(near.i); if (near.kind === 'tree') return startDuet(3);
  if (near.kind === 'puff') { const q = near.q; q.joy = 2.6; S.bonds[q.name] = (S.bonds[q.name] || 0) + 1; const n = S.bonds[q.name]; A.sfx.chirp(); burst(q.m.position.x, q.m.position.y + 1, q.m.position.z, 16, '#ff9fc4', 1.8, 1, 1.2); H.say(q.name, n === 1 ? 'обнюхує твою лапку. Ви тепер знайомі.' : n < 4 ? 'пам\'ятає тебе й підстрибує від радощів.' : 'притуляється, наче ви дружите ціле життя.', 3.5, true); persist(); }
}
function note(n) {
  if (mode === 'duet' && !duet.end) { const midi = duet.d.song.notes[n], r = duet.d.hit(n, t); H.noteFlash(n, r.ok); if (r.ok) { A.bell(midi, 0.26); A.bell(midi + 12, 0.08, 0.02); flash[r.i] = 1; world.stones[duet.i].pulse = 1; burst(P.x, P.y + 1.2, P.z, 8, H.NOTE[n], 2.4, 0.5); if (r.done) { duet.end = t + 0.9; duet.st = 'Резонанс!'; } else duet.st = duet.d.left === 1 ? 'Ще одна нота…' : 'Так! Далі…'; } else { A.miss(midi); duet.st = { listen: 'Слухай Іскру…', time: 'Лови мить, коли вогник торкнеться кола', note: 'Тут інша нота' }[r.why]; } }
  else if (mode === 'play') { A.bell([62, 66, 69][n], 0.2); burst(P.x, P.y + 1.3, P.z, 6, H.NOTE[n], 1.6, 0.6); for (const q of puffs) if (q.awake > 0.5 && Math.hypot(q.m.position.x - P.x, q.m.position.z - P.z) < 9) q.joy = Math.max(q.joy, 1); }
}
const menu = (on) => { $('menu').className = on ? 'on' : ''; $('wipeQ').hidden = true; A.pause(on); if (on) { input.clear(); $('resume').focus(); } };
const paused = () => $('menu').className === 'on';
const setMute = () => { S.mute = !S.mute; A.mute(S.mute); $('mute').textContent = S.mute ? 'Увімкнути звук' : 'Вимкнути звук'; if (mode !== 'title') persist(); };
const input = H.createInput(canvas, { playing: () => mode !== 'title', act, note, mute: setMute, escape: () => { if (mode === 'title') return; if (paused()) menu(false); else if (mode === 'duet') stopDuet(); else menu(true); } });
$('menuB').onclick = () => menu(!paused()); $('resume').onclick = () => menu(false); $('mute').onclick = setMute; $('leave').onclick = () => { if (mode === 'duet') stopDuet(); }; $('wipe').onclick = () => { $('wipeQ').hidden = false; }; $('wipeN').onclick = () => { $('wipeQ').hidden = true; };
$('wipeY').onclick = () => { const m = S.mute; S = Save.wipe(); S.mute = m; P = createPlayer(); hints.clear(); duet = null; H.duetOpen(false); born.length = 0; applyState(); menu(false); begin(); };
function begin() {
  const back = S.visits > 0; S.visits++; A.start(S.mute); mode = 'play'; document.body.className = 'playing'; wake = back ? 0 : 1; camYaw = P.yaw; camPitch = 0.24;
  if (back) { const n = S.blossoms.length; H.say('Світ пам\'ятає тебе', n ? `На твоїх стежках цвіте квітів: ${n}. За цей час вони підросли.` : 'Іскра чекала на тебе.', 6); hints.add('move'); }
  else { H.say('Долина Пробудження', 'Колись тут співали зорі. Тепер усе спить, а ти чомусь — ні.', 6); H.say('', T1.move, 7); hints.add('move'); }
  persist(); canvas.focus?.();
}
$('start').onclick = begin;

// ---------- кроки світу ----------
function sim(dt) {
  t += dt; U.uTime.value = t;
  const I = input.read(); if (sim.fake) Object.assign(I, sim.fake); const free = mode === 'play' && wake < 0.6;
  const sy = Math.sin(camYaw), cy = Math.cos(camYaw), fw = -I.my, rt = I.mx; const ev = stepPlayer(P, free ? { x: sy * fw - cy * rt, z: cy * fw + sy * rt, jump: I.jump, hold: I.hold, sprint: I.sprint } : { x: 0, z: 0, jump: false, hold: !P.grounded, sprint: false }, dt, awakened());
  for (const e of ev) { A.sfx[e]?.(); if (e === 'flap') burst(P.x, P.y + 0.5, P.z, 22, '#ffe2a0', 3.4, -2); if (e === 'land') burst(P.x, P.y + 0.1, P.z, 7, '#c9d9a0', 1.6, -3, 0.5); if (e === 'splash') burst(P.x, P.y + 0.6, P.z, 24, '#b9f0ff', 3.6, -7, 0.9); if (e === 'bounce') { burst(P.x, P.y + 0.2, P.z, 26, '#e8b8ff', 4, -3); const m = W.MUSHROOMS.reduce((a, b) => (Math.hypot(a.x - P.x, a.z - P.z) < Math.hypot(b.x - P.x, b.z - P.z) ? a : b)); m.sq = 1; } if (e === 'caught') { once('fall', 'Хмари підхопили тебе', 'Тут неможливо загубитися назавжди.', 4); camYaw = P.yaw; } }
  if (wake > 0) wake = Math.max(0, wake - dt / 3.4);
  // пам'ять розходиться хвилею
  rest.forEach((r, i) => { if (r.r < r.to) { r.r = Math.min(r.to, r.r + (r.to / r.sec) * dt * (0.55 + 0.9 * (1 - r.r / r.to))); } r.wave = damp(r.wave, r.r < r.to ? 1 : 0, 1.4, dt); U.uRest.value[i].z = r.wave; U.uRest.value[i].w = r.r; });
  dawn = damp(dawn, dawnGoal(), 0.35, dt); U.uDawn.value = dawn; W.POND.now = S.stones.includes(0) ? Math.min(W.POND.level, W.POND.now + dt * 0.6) : -4; world.water.m.position.y = W.POND.now; world.water.pads.position.y = W.POND.now;
  world.updrafts.forEach((u) => { u.on.value = damp(u.on.value, awakened() >= u.u.after ? 1 : 0, 1, dt); }); world.tree.lights.material.uniforms.uOn.value = damp(world.tree.lights.material.uniforms.uOn.value, S.finale ? 1 : awakened() * 0.12, 0.5, dt);
  world.stones.forEach((s, i) => { const on = i === 3 ? S.finale : S.stones.includes(i), ready = i === 3 ? awakened() === 3 : true; s.on = damp(s.on, on ? 1 : 0, 1.5, dt); s.pulse = damp(s.pulse, 0, 3, dt); s.light.material.opacity = (ready ? 0.22 + 0.1 * Math.sin(t * 1.8) : 0) + s.on * 0.3 + s.pulse * 0.5; s.light.scale.setScalar((i === 3 ? 16 : 6) * (1 + s.pulse * 0.4)); if (s.glyphs) s.glyphs.material.opacity = 0.4 + s.on * 0.5 + s.pulse * 0.4; s.orbit.forEach((m, k) => { const a = t * (0.5 + s.on * 0.4) + k * 2.09, R = 1.5; m.position.set(Math.cos(a) * R, lerp(0.15, 1.6 + Math.sin(t * 1.3 + k * 2) * 0.35, 0.25 + s.on * 0.75), Math.sin(a) * R); m.rotation.set(t * 0.6 + k, t * 0.8, 0); }); });
  for (const m of W.MUSHROOMS) if (m.sq > 0) { m.sq = Math.max(0, m.sq - dt * 1.6); const q = Math.sin(m.sq * 14) * m.sq * 0.22; m.mesh.scale.set(1 + q * 0.6, 1 - q, 1 + q * 0.6); }
  if (mode === 'title') return;
  // дует
  if (duet) { const d = duet.d; for (const e of d.update(t)) { flash[e.i] = 1; world.stones[duet.i].pulse = 0.8; if (e.who === 's') A.spirit(e.midi); else A.bell(e.midi, 0.13); burst(spark.position.x, spark.position.y, spark.position.z, 4, H.NOTE[e.note], 1.6, 0.6); } if (!duet.end) { const l = d.loop(t); if (l >= 1 && duet.st === 'Слухай Іскру…') duet.st = H.touch ? 'Тепер ти: торкайся своїх нот у такт' : 'Тепер ти: клавіші 1, 2, 3 у такт'; if (d.assist(t)) duet.st = 'Іскра допомагає: підійде будь-яка нота в такт'; } for (const k in flash) flash[k] = Math.max(0, flash[k] - dt * 2.4); H.duetDraw(d, t, flash, duet.st); if (duet.end && t > duet.end) { const i = duet.i; stopDuet(); awaken(i); } }
  // фінал
  if (finaleT >= 0) { finaleT += dt; if (finaleT > 6.5 && !finale.shown) { finale.shown = true; H.finale(true); } if (finaleT > 14) { H.finale(false); finaleT = -1; finale.shown = false; mode = 'play'; camYaw = P.yaw + Math.PI; P.yaw = camYaw; H.say('Світ більше не спить', 'Там, де ти ходиш, відтепер ростуть квіти. Вони чекатимуть, коли повернешся.', 8); } }
  // збирання
  W.ORBS.forEach((o, i) => { if (orbA.getX(i) && (o.x - P.x) ** 2 + (o.y - P.y - 0.7) ** 2 + (o.z - P.z) ** 2 < 2.4) { orbA.setX(i, 0); orbA.needsUpdate = true; S.orbs.push(i); const b = P.maxBeats; P.maxBeats = maxBeats(); P.beats = P.maxBeats; A.sfx.orb(S.orbs.length); burst(o.x, o.y, o.z, 18, '#ffd98a', 3); H.counts(S.orbs.length, W.ORBS.length, S.memories.length); if (P.maxBeats > b) H.say('Більше світла — вище політ', 'У тебе з\'явився ще один помах.', 4); persist(); } });
  W.MEMORIES.forEach((m, i) => { const c = crystals[i]; c.children[0].rotation.y = t; c.position.y = m.y + Math.sin(t * 1.4 + i) * 0.15; if (c.visible && Math.hypot(m.x - P.x, m.y - P.y - 0.8, m.z - P.z) < 1.9) { c.visible = false; S.memories.push(i); A.sfx.memory(); burst(m.x, m.y, m.z, 60, '#cdb4ff', 5, -0.5, 2); H.say(m.title, m.text, 9.5); H.counts(S.orbs.length, W.ORBS.length, S.memories.length); persist(); } });
  plantStep(); for (let k = born.length - 1; k >= 0; k--) { const b = born[k]; b.a += dt * 1.6; const q = Math.min(1, b.a); putBlossom(b.i, 1 - (1 - q) ** 3 + Math.sin(q * 3.14) * 0.25); if (q >= 1) born.splice(k, 1); bm.instanceMatrix.needsUpdate = true; }
  // що поруч
  near.kind = null; let label = '';
  if (mode === 'play' && P.grounded) {
    W.STONES.forEach((s, i) => { if (!S.stones.includes(i) && Math.hypot(s.x - P.x, s.z - P.z) < 3.4 && Math.abs(s.y - P.y) < 3) { near.kind = 'stone'; near.i = i; label = 'Заспівати з каменем'; } });
    if (awakened() === 3 && !S.finale && Math.hypot(W.TREE.x - P.x, W.TREE.z - P.z) < 8.5) { near.kind = 'tree'; label = 'Заспівати з Деревом'; }
    if (!near.kind) for (const q of puffs) if (q.awake > 0.8 && q.joy <= 0 && Math.hypot(q.m.position.x - P.x, q.m.position.z - P.z) < 1.9 && Math.abs(q.m.position.y - P.y) < 1.5) { near.kind = 'puff'; near.q = q; label = `Погладити: ${q.name}`; }
  }
  H.action(label);
  // мешканці
  for (const q of puffs) {
    q.awake = damp(q.awake, lifeAt(q.hx, q.hz) > 0.8 ? 1 : 0, 1.2, dt); q.joy = Math.max(0, q.joy - dt); const m = q.m, d = Math.hypot(P.x - m.position.x, P.z - m.position.z); if (!q.set) { m.position.set(q.x, W.groundAt(q.x, q.z).h, q.z); q.set = true; }
    if (q.awake > 0.7) { q.wait -= dt; if (d < 7 && d > 2.2 && Math.abs(P.y - m.position.y) < 2 && Math.hypot(P.x - q.hx, P.z - q.hz) < 16) { q.tx = P.x; q.tz = P.z; q.wait = 1.5; } else if (q.wait < 0) { const a = Math.random() * 6.28, r = Math.random() * 4; q.tx = q.hx + Math.cos(a) * r; q.tz = q.hz + Math.sin(a) * r; q.wait = 2 + Math.random() * 4; }
      const dx = q.tx - m.position.x, dz = q.tz - m.position.z, l = Math.hypot(dx, dz), go = l > (d < 7 ? 1.9 : 0.4) && q.joy <= 0; if (go) q.yaw += Math.atan2(Math.sin(Math.atan2(dx, dz) - q.yaw), Math.cos(Math.atan2(dx, dz) - q.yaw)) * Math.min(1, dt * 6); else if (d < 5) q.yaw += Math.atan2(Math.sin(Math.atan2(P.x - m.position.x, P.z - m.position.z) - q.yaw), Math.cos(Math.atan2(P.x - m.position.x, P.z - m.position.z) - q.yaw)) * Math.min(1, dt * 4);
      if (go || q.joy > 0 || q.hop % 1 > 0.05) q.hop += dt * (q.joy > 0 ? 2.6 : 1.9); const j = Math.abs(Math.sin((q.hop % 1) * Math.PI)); if (go) { const nx = m.position.x + Math.sin(q.yaw) * dt * 2.6 * j, nz = m.position.z + Math.cos(q.yaw) * dt * 2.6 * j, g = W.groundAt(nx, nz, m.position.y + 1).h; if (Number.isFinite(g) && !W.SOLIDS.some((s) => Math.hypot(s.x - nx, s.z - nz) < s.r + 0.4 && g < s.top) && Math.hypot(nx - W.POND.x, nz - W.POND.z) > W.POND.r) { m.position.x = nx; m.position.z = nz; } else q.wait = -1; }
      const g = W.groundAt(m.position.x, m.position.z, m.position.y + 1).h; m.position.y = g + j * (q.joy > 0 ? 0.8 : 0.42); m.scale.set(1 + 0.1 * (0.5 - j), 1 - 0.12 * (0.5 - j) * 2, 1 + 0.1 * (0.5 - j)).multiplyScalar(0.95); m.rotation.set(0, q.yaw + (q.joy > 0 ? Math.sin(t * 9) * 0.4 : 0), 0);
    } else { m.scale.set(1.12, 0.74 + Math.sin(t * 1.5 + q.i) * 0.025, 1.12); m.rotation.set(0.12, q.yaw, 0); }
  }
  // Іскра вказує дорогу
  guideStep(dt);
  const g = target(), a = g ? Math.atan2(g.x - P.x, g.z - P.z) : P.yaw + 0.8, sr = duet ? 1.5 : 1.9 + Math.sin(t * 0.9) * 0.4, sx = P.x + Math.sin(a) * sr + (duet ? Math.cos(a) * 1.3 : 0), sz = P.z + Math.cos(a) * sr - (duet ? Math.sin(a) * 1.3 : 0), k = calm ? 3 : 4; if (Math.hypot(spark.position.x - P.x, spark.position.y - P.y, spark.position.z - P.z) > 30) spark.position.set(sx, P.y + 2, sz);
  spark.position.x = damp(spark.position.x, sx, k, dt); spark.position.z = damp(spark.position.z, sz, k, dt); spark.position.y = damp(spark.position.y, P.y + 1.7 + Math.sin(t * 2.2) * 0.18, k + 2, dt); spark.rotation.y = a; if (Math.random() < dt * 9) burst(spark.position.x, spark.position.y - 0.1, spark.position.z, 1, '#ffdc96', 0.4, -0.4, 1);
  // підказки в потрібну мить
  if (P.airT > 0.7 && !P.gliding && P.vy < -6) once('glide', 'Крила', T1.glide, 5); if (awakened() >= 1 && !S.stones.includes(1) && Math.hypot(P.x - 24.5, P.z + 13) < 14) once('draft', 'Потік', 'Стань у стовп світла й тримай крила розкритими: він піднесе тебе.', 6);
  H.goal(goalText()); H.wings(P.beats, P.maxBeats); H.tick(dt); saveT += dt; if (saveT > 8) { saveT = 0; persist(); }
}
const finale = { shown: false }, look = new THREE.Vector3(), cp = new THREE.Vector3(0, 20, 80); let first = true;
function view(dt) {
  const I = input; if (mode === 'title') { const a = 0.35 + Math.sin(t * 0.06) * 0.35; cp.set(Math.sin(a) * 52, 15 + Math.sin(t * 0.1) * 2, Math.cos(a) * 56); look.set(0, 13, -8); I.yaw = I.pitch = 0; U.uPlayer.value.set(cp.x * 0.7, 2, cp.z * 0.7); }
  else if (mode === 'finale') { const q = smooth(0, 13, finaleT), a = 0.5 + q * 1.5; cp.lerp(new THREE.Vector3(Math.sin(a) * (22 + q * 44), 7 + q * 24, W.TREE.z + Math.cos(a) * (22 + q * 44)), 1 - Math.exp(-1.6 * dt)); look.lerp(new THREE.Vector3(0, 15, W.TREE.z), 1 - Math.exp(-2.5 * dt)); U.uPlayer.value.set(P.x, P.y, P.z); }
  else {
    camYaw += I.yaw; camPitch = clamp(camPitch + I.pitch, -0.45, 1.25); camDist = clamp(camDist + I.zoom, 3.2, 13); I.yaw = I.pitch = I.zoom = 0; I.drag -= dt; const sp = Math.hypot(P.vx, P.vz);
    if (I.drag <= 0 && sp > 2 && !duet) { const d = Math.atan2(Math.sin(P.yaw - camYaw), Math.cos(P.yaw - camYaw)); if (Math.abs(d) < 2.5) camYaw += d * (1 - Math.exp(-dt * (P.gliding ? 1.5 : 0.75))); camPitch = damp(camPitch, P.gliding ? 0.3 : 0.24, 0.5, dt); }
    let y = camYaw, pt = camPitch, ds = camDist * (P.gliding ? 1.3 : 1), side = 0; if (duet) { const s = duet.i === 3 ? W.TREE : W.STONES[duet.i]; y = Math.atan2(s.x - P.x, s.z - P.z) + 0.5; camYaw += Math.atan2(Math.sin(y - camYaw), Math.cos(y - camYaw)) * (1 - Math.exp(-2 * dt)); y = camYaw; pt = duet.i === 3 ? -0.12 : 0.12; ds = duet.i === 3 ? 9 : 6.2; side = 0.7; }
    if (wake > 0) { ds = lerp(ds, 3.2, wake); pt = lerp(pt, 0.05, wake); }
    const tx = P.x, ty = P.y + 1.35 + side * 0.3, tz = P.z; look.set(first ? tx : damp(look.x, tx, 14, dt), first ? ty : damp(look.y, ty, 9, dt), first ? tz : damp(look.z, tz, 14, dt)); let k = ds; const q = (d) => [look.x - Math.sin(y) * Math.cos(pt) * d, look.y + Math.sin(pt) * d, look.z - Math.cos(y) * Math.cos(pt) * d];
    for (let d = 1; d <= ds; d += 0.4) { const [x, yy, z] = q(d), g = W.groundAt(x, z, yy + 1.5).h; if (yy < g + 0.35 || W.SOLIDS.some((s) => yy < s.top && yy > s.y0 && Math.hypot(x - s.x, z - s.z) < s.r + 0.25 && s.r > 0.8)) { k = Math.max(1.4, d - 0.4); break; } }
    view.d = first ? k : k < view.d ? damp(view.d, k, 16, dt) : damp(view.d, k, 3, dt); cp.set(...q(view.d)); const g = W.groundAt(cp.x, cp.z, cp.y + 1.5).h; if (cp.y < g + 0.35) cp.y = g + 0.35; first = false; U.uPlayer.value.set(P.x, P.y, P.z);
  }
  view.up = damp(view.up || 0, duet && cam.aspect < 1 ? 0.2 : 0, 5, dt); if (view.up > 0.002) cam.setViewOffset(innerWidth, innerHeight, 0, innerHeight * view.up, innerWidth, innerHeight); else if (cam.view?.enabled) cam.clearViewOffset();
  spark.scale.setScalar(0.15 + 0.85 * smooth(0.8, 3.2, spark.position.distanceTo(cp))); cam.position.copy(cp); cam.lookAt(look); if (P.gliding && !calm) cam.rotateZ(P.bank * -0.12);
  bunny.root.visible = mode !== 'title'; spark.visible = mode !== 'title'; bunny.update(P, dt, { play: !!duet || mode === 'finale', sleep: smooth(0.35, 0.8, wake) });
  for (let i = 0; i < PN; i++) { const v = pv[i]; if (v.l <= 0) { pc[i * 4 + 3] = 0; continue; } v.l -= dt; v.y += v.g * dt; const f = Math.exp(-1.5 * dt); v.x *= f; v.z *= f; pp[i * 3] += v.x * dt; pp[i * 3 + 1] += v.y * dt; pp[i * 3 + 2] += v.z * dt; pc[i * 4 + 3] = clamp(v.l / v.m * 1.5); } pg.attributes.position.needsUpdate = pg.attributes.c.needsUpdate = true;
  const e = dawn; hemi.color.lerpColors(N.sky, Dy.sky, e); hemi.groundColor.lerpColors(N.gnd, Dy.gnd, e); hemi.intensity = lerp(1.9, 1.75, e); sun.color.lerpColors(N.sun, Dy.sun, e); sun.intensity = lerp(1.7, 2.9, e); scene.fog.color.lerpColors(N.fog, Dy.fog, e); scene.fog.density = lerp(0.0085, 0.0042, e);
  const c = mode === 'title' || mode === 'finale' ? { x: 0, y: 2, z: 5 } : P, sc = mode === 'title' || mode === 'finale' ? 62 : 34; if (sun.shadow.camera.right !== sc) { Object.assign(sun.shadow.camera, { left: -sc, right: sc, top: sc, bottom: -sc }); sun.shadow.camera.updateProjectionMatrix(); } const sn = sc / 512; sun.target.position.set(Math.round(c.x / sn) * sn, Math.round(c.y / sn) * sn, Math.round(c.z / sn) * sn); sun.position.copy(sun.target.position).add(new THREE.Vector3(38, 56, 16));
  A.tick((count()) / 4, P.gliding ? 1 : clamp(Math.hypot(P.vx, P.vz) / 30), !!duet); cullSectors(cp.x, cp.z, mode === 'title' || mode === 'finale' ? 2 : grassK); if (!view.skip) gl.render(scene, cam);
}
// ---------- цикл ----------
let last = 0, acc = 0, slow = 0, good = 0, ups = 0; const STEP = 1 / 60;
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000, dt = Math.min(raw, 0.1); last = now; if (paused() || frame.hold) return; acc += dt; while (acc >= STEP) { sim(STEP); acc -= STEP; } view(Math.max(dt, 0.001)); frame.n = (frame.n || 0) + 1; frame.ms = damp(frame.ms || 16, raw * 1000, 2, dt);
  if (raw < 0.25) { slow = raw > 0.027 ? slow + raw : Math.max(0, slow - raw * 0.5); good = raw < 0.0185 ? good + raw : Math.max(0, good - raw * 4); if (good > 12 && ups < 3) { good = 0; ups++; if (!sun.castShadow) sun.castShadow = true; else if (grassK < 1) grassK = 1; else if (dpr < Math.min(devicePixelRatio || 1, 1.6)) { dpr = Math.min(dpr + 0.25, devicePixelRatio || 1, 1.6); resize(); } }
    if (slow > 1.5) { slow = good = 0; if (dpr > 1) { dpr = Math.max(1, dpr - 0.25); resize(); } else if (grassK > 0.6) grassK = 0.55; else if (dpr > 0.75) { dpr = 0.75; resize(); } else if (sun.castShadow && raw > 0.045) sun.castShadow = false; } }
}
if (S.pos && S.visits) { const h = W.groundAt(S.pos[0], S.pos[2], S.pos[1] + 1).h; if (Number.isFinite(h)) { Object.assign(P, { x: S.pos[0], y: h, z: S.pos[2], safe: { x: S.pos[0], y: h, z: S.pos[2] } }); P.yaw = Math.atan2(-P.x, W.TREE.z - P.z); } }
const dbg = gl.getContext().getExtension('WEBGL_debug_renderer_info'), gpu = dbg ? String(gl.getContext().getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
if (/swiftshader|llvmpipe|software/i.test(gpu)) { dpr = 0.6; grassK = 0.4; sun.castShadow = false; resize(); $('note').textContent = 'Цей браузер малює гру без відеокарти, тому вона буде повільною. Спробуй відкрити її у Firefox.'; }
applyState(); $('mute').textContent = S.mute ? 'Увімкнути звук' : 'Вимкнути звук'; $('start').textContent = S.visits ? 'Повернутися' : 'Прокинутися'; $('start').disabled = false; document.body.className = 'ready';
addEventListener('visibilitychange', () => { if (document.hidden) { if (mode !== 'title') persist(); A.pause(true); } else if (!paused()) A.pause(false); }); addEventListener('pagehide', () => { if (mode !== 'title') persist(); });
requestAnimationFrame((n) => { last = n; frame(n); });
// Для автоматичних перевірок: покроковий світ без очікування реального часу.
window.__lumi = { get s() { return { mode, S, P, t, near: near.kind, duet, dawn, rest, dpr, ms: frame.ms, camYaw, guide, beams: [treeBeam.on.value, orbBeam.on.value] }; }, W, act, note, begin, hold: (v) => { frame.hold = v; }, run: (sec, inp) => { sim.fake = inp; for (let i = 0; i < sec * 60; i++) sim(STEP); sim.fake = null; }, draw: () => { view.skip = true; for (let i = 0; i < 90; i++) view(0.05); view.skip = false; view(0.016); }, tp: (x, z, y) => { const h = W.groundAt(x, z, y).h; Object.assign(P, { x, y: h, z, vx: 0, vy: 0, vz: 0, grounded: true }); first = true; }, cam: (y, p, d) => { camYaw = y; if (p !== undefined) camPitch = p; if (d) camDist = d; input.drag = 99; }, info: () => gl.info.render, gpu };
