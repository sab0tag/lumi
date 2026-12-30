import * as THREE from 'three';
import * as W from './world.js';
import * as Txt from './texts.js';
import { RESTORE, LIGHT, MEMORY, MOVE, GUIDE, WALK, ATMO } from './config.js';
import { createPlayer, stepPlayer } from './player.js';
import { Duet, SONGS } from './resonance.js';
import * as Save from './save.js';
import { U, LOOK, mat, halo, haloTex, shader } from './gfx.js';
import { missing, nextOrb, orbGoal, pointer, beamWidth, route } from './guide.js';
import * as Ch from './chapter.js';
import * as Mission from './mission.js';
import * as Road from './road.js';
import { createVoice } from './voice.js';
import { createGate } from './gate.js';
import { createMood, stepMood, say as speak } from './friends.js';
import { setPose } from './rig.js';
import { createChapter } from './chapter-view.js';
import { stepToys, stepFriends, resetToys, BELLS, PUDDLES, DANDELIONS, LOTUSES, OWLS } from './toys.js';
import { createFactory } from './factory.js';
import { createToys } from './toys-view.js';
import { buildScenery, createBeam } from './scenery.js';
import { loadModels, flowerGeo, flowerMat, cullSectors, lodScale, refreshSets, foliageQuality } from './nature.js';
import { Trail, Butterflies, Bushes, contactShadow } from './environment.js';
import { Post } from './post.js';
import { Lighting, VALE } from './lighting.js';
import { atmoFlag, resolveAtmosphere } from './atmosphere.js';
import { stepPlaces } from './places.js';
import { CameraRig } from './camera.js';
import { PROFILES, readChoice, saveChoice, guess } from './quality.js';
import { createBunny, createPuff, createSpark } from './bunny.js';
import { soundUi } from './sound-ui.js';
import * as A from './audio.js';
import * as H from './hud.js';
import { createInput, MoveLog } from './input.js';
import * as Load from './loader.js';
const { damp, clamp, smooth, lerp } = W, $ = (id) => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- сцена ----------
const LAND = ['oak', 'trees', 'cliff'], models = await loadModels((k) => Load.progress(0.04 + k * 0.4), ['bunny', 'nature', 'tree', 'house', ...LAND.flatMap((n) => (H.touch ? [`proto-${n}-lo`] : [`proto-${n}`, `proto-${n}-lo`]))], 'bunny', (f) => (f.endsWith('-lo') ? '_lo' : '')); await Load.breathe();
const canvas = $('view'), gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.info.autoReset = false;
const dbg = gl.getContext().getExtension('WEBGL_debug_renderer_info'), gpu = dbg ? String(gl.getContext().getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, 0.12, 900), post = new Post(gl), light = new Lighting(scene, post, VALE), rig = new CameraRig(cam, calm);
Load.progress(0.46); await Load.breathe(); performance.mark('build'); const world = buildScenery(scene, models.geo), bunny = createBunny(models.bunny), spark = createSpark(), contact = contactShadow(), trail = new Trail(), flies = new Butterflies(), bushes = new Bushes(); scene.add(bunny.root, bunny.cape, spark, contact, flies.m);
// якість: обрана людиною або автоматична; res — запас роздільності, яким автоматика користується першим
let choice = readChoice(), level = choice === 'auto' ? guess(gpu, H.touch) : choice, res = 1, baseFov = 50; const LEVELS = ['low', 'medium', 'high'];
const resize = () => { const q = PROFILES[level], w = innerWidth, h = innerHeight, d = Math.max(0.5, Math.min(q.dpr, (devicePixelRatio || 1) * Math.min(1, q.dpr)) * res); gl.setPixelRatio(d); gl.setSize(w, h, false); post.configure(q, gl.domElement.width, gl.domElement.height); cam.aspect = w / h; baseFov = w < h ? 66 : 50; cam.updateProjectionMatrix(); };
function setQuality(l) { level = l; const q = PROFILES[l]; if (LOOK.lite !== !!q.lite) { LOOK.lite = !!q.lite; scene.traverse((o) => { if (o.isMesh) o.material.needsUpdate = true; }); } light.size(q.shadow); lodScale(q.detail); refreshSets(); foliageQuality(q); world.grass.setDensity(q.grass); bunny.furLayers = q.fur; world.puffs?.forEach((p) => p.m.userData.fur(q.fur)); world.dust.geometry.setDrawRange(0, Math.round(420 * q.motes)); resize(); showQuality(); }
function showQuality() { for (const b of document.querySelectorAll('#gfx button')) b.setAttribute('aria-pressed', b.dataset.q === choice); $('gfxN').textContent = choice === 'auto' ? `Зараз: ${PROFILES[level].label.toLowerCase()}` : ''; }
for (const b of document.querySelectorAll('#gfx button')) b.onclick = () => { choice = b.dataset.q; saveChoice(choice); res = 1; ups = 0; setQuality(choice === 'auto' ? guess(gpu, H.touch) : choice); };

// ---------- стан ----------
// Прапорець гостя — властивість сеансу, що переживає перезавантаження. Відновлює його лише повернення з атласа
// (нижче, за ?from); будь-яке інше свіже завантаження показує титул зі walking=false, тож і прапорець тут
// приводимо до того самого — інакше він лишається «1» без жодної активної прогулянки.
const atmoTree = atmoFlag(location.search);
const fromWorld = Road.internalEntry(location.search);
if (!fromWorld && Save.isGuest()) Save.setGuest(false);
/** Гостьова прогулянка з сайту: index.html уже поставив клас walkentry синхронно, до першого малювання
 * (там титул і ховається по-справжньому); тут лише та сама умова, щоб вести далі власне мод. */
const guestFromSite = fromWorld && Save.isGuest();
let S = Save.load(), P = createPlayer(), t = 0, mode = 'title', duet = null, finaleT = -1, wake = 0, saveT = 0, hintT = 0, savedOk = true, dawn = 0, walking = false, eveT = -1;
const flash = {}, near = { kind: null }, rest = [0, 1, 2, 3].map(() => ({ r: 0, to: 0, wave: 0, sec: 6 })), hints = new Set();
const awakened = () => S.stones.length, count = () => awakened() + (S.finale ? 1 : 0);
const puffs = W.CREATURES.map((c, i) => { const m = createPuff(i, PROFILES[level].fur); scene.add(m); return { ...c, i, m, mood: createMood(c.name, i + 1), py: 0, hx: c.x, hz: c.z, yaw: i * 2, hop: 0, tx: c.x, tz: c.z, wait: i, joy: 0, awake: 0 }; }); world.puffs = puffs;

// орби та спогади
const orbG = new THREE.BufferGeometry(); orbG.setAttribute('position', new THREE.Float32BufferAttribute(W.ORBS.flatMap((o) => [o.x, o.y, o.z]), 3)); const orbA = new THREE.Float32BufferAttribute(W.ORBS.map(() => 1), 1); orbG.setAttribute('a', orbA);
const orbs = new THREE.Points(orbG, shader({ blending: THREE.AdditiveBlending, uniforms: { uM: { value: haloTex } }, vertexShader: 'uniform float uTime;attribute float a;varying float v;void main(){vec3 p=position;p.y+=sin(uTime*1.6+p.x)*.18;vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;v=a*(.85+.15*sin(uTime*3.+p.z));gl_PointSize=a*min(180.,1500./-m.z);}', fragmentShader: 'uniform sampler2D uM;varying float v;void main(){float d=length(gl_PointCoord-.5);float h=texture2D(uM,gl_PointCoord).a;gl_FragColor=vec4(mix(vec3(1.,.62,.2),vec3(1.,.95,.75),smoothstep(.16,.03,d))*(h*.8+smoothstep(.12,.05,d)),1.)*v;}' })); orbs.frustumCulled = false; scene.add(orbs);
const crystals = W.MEMORIES.map((m) => { const g = new THREE.Group(), c = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0).scale(0.8, 1.35, 0.8), mat({ alive: true, vc: false, color: '#d9c4ff', glow: '#4a3f8a', rim: 0.8 })); g.add(c, halo('#c9b0ff', 3.6, 0.7)); g.position.set(m.x, m.y, m.z); scene.add(g); return g; });
// дороговкази: стовп світла над Деревом і промінь над найближчим світлячком
const treeBeam = createBeam(3, 150, '#ffd98a', 0.55), orbBeam = createBeam(0.55, 70, '#ffc766', 0.8); treeBeam.m.position.set(W.TREE.x, W.TREE.y, W.TREE.z); scene.add(treeBeam.m, orbBeam.m);
const toys = createToys(), factory = await createFactory(scene), story = createChapter(scene, factory.owlGeo); scene.add(toys.root); // іграшки є лише на прогулянці
// світлячки, які всі повернулися: кружляють у кроні Великого Дерева
const crownG = new THREE.BufferGeometry(), crown = new THREE.Points(crownG, orbs.material); crownG.setAttribute('position', new THREE.Float32BufferAttribute(W.ORBS.flatMap((_, i) => { const a = i * 2.4, r = 6 + (i % 5) * 1.5; return [Math.cos(a) * r, 11 + (i * 7 % 13) * 0.9, Math.sin(a) * r]; }), 3)); crownG.setAttribute('a', new THREE.Float32BufferAttribute(W.ORBS.map(() => 0.8), 1)); crown.position.set(W.TREE.x, W.TREE.y, W.TREE.z); scene.add(crown);
const gate = createGate(W.GATE); scene.add(gate.root);
const guide = { key: '', item: -1, orb: -1, left: 0, gaze: 0, text: '', textT: 0, turn: null, near: false, how: 'go', to: null };
// іскри
const PN = 500, pp = new Float32Array(PN * 3), pc = new Float32Array(PN * 4), pv = Array.from({ length: PN }, () => ({ x: 0, y: 0, z: 0, l: 0, m: 1, g: 0, k: 1 })); let pi = 0; const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('c', new THREE.BufferAttribute(pc, 4));
const pts = new THREE.Points(pg, shader({ blending: THREE.AdditiveBlending, uniforms: { uM: { value: haloTex } }, vertexShader: 'attribute vec4 c;varying vec4 v;void main(){v=c;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(70.,260.*c.a/-m.z);}', fragmentShader: 'uniform sampler2D uM;varying vec4 v;void main(){gl_FragColor=vec4(v.rgb*texture2D(uM,gl_PointCoord).a*v.a,1.);}' })); pts.frustumCulled = false; scene.add(pts); const tc = new THREE.Color();
function burst(x, y, z, n, color, sp = 3, g = -1, life = 1.2, size = 1) { tc.set(color); for (let i = 0; i < n; i++) { const k = pi++ % PN, a = Math.random() * 6.28, u = Math.random() * 2 - 1, q = Math.sqrt(1 - u * u), s = sp * (0.4 + Math.random() * 0.6); pp.set([x, y, z], k * 3); pc.set([tc.r, tc.g, tc.b, 1], k * 4); Object.assign(pv[k], { x: Math.cos(a) * q * s, y: u * s, z: Math.sin(a) * q * s, l: life * (0.6 + Math.random() * 0.6), m: life, g, k: size }); } }
// квіти на стежках гравця
const BL = ['#ffd0e4', '#fff0a8', '#cfc2ff', '#b7f0ff', '#ffb0a0'], bm = new THREE.InstancedMesh(flowerGeo(), flowerMat({ alive: true }), MEMORY.maxBlossoms), dm = new THREE.Object3D(); bm.frustumCulled = false; bm.count = 0; scene.add(bm); const born = [];
function putBlossom(i, s = 1) { const [x, y, z] = S.blossoms[i]; dm.position.set(x, y, z); dm.rotation.set(0, x * 9, 0); dm.scale.setScalar(Math.max(0.001, s * (0.85 + ((x * 13.7) % 1 + 1) % 1 * 0.5))); dm.updateMatrix(); bm.setMatrixAt(i, dm.matrix); bm.setColorAt(i, tc.set(BL[Math.abs(Math.round(x * 7 + z * 3)) % 5])); }
function drawBlossoms() { bm.count = S.blossoms.length; for (let i = 0; i < bm.count; i++) putBlossom(i, 1 + Math.min(S.visits, 6) * 0.05); bm.instanceMatrix.needsUpdate = true; if (bm.instanceColor) bm.instanceColor.needsUpdate = true; }
function plantStep() {
  if (!P.grounded || P.swimming || Math.hypot(P.vx, P.vz) < 2 || S.blossoms.length >= MEMORY.maxBlossoms || lifeAt(P.x, P.z) < 0.9) return; const g = W.groundAt(P.x, P.z, P.y + 0.3); if (g.kind !== 'grass') return;
  if (S.blossoms.some((b) => (b[0] - P.x) ** 2 + (b[2] - P.z) ** 2 < MEMORY.spacing ** 2)) return; const o = (Math.random() - 0.5) * 0.9, x = +(P.x + Math.cos(P.yaw) * o).toFixed(2), z = +(P.z - Math.sin(P.yaw) * o).toFixed(2), y = W.groundAt(x, z, P.y + 0.5).h; if (!Number.isFinite(y)) return;
  S.blossoms.push([x, +y.toFixed(2), z]); const i = S.blossoms.length - 1; bm.count = i + 1; putBlossom(i, 0.001); bm.instanceColor.needsUpdate = true; born.push({ i, a: 0 }); burst(x, y + 0.4, z, 3, '#ffe7a8', 0.7, 0.4, 0.8);
}
function lifeAt(x, z) { let l = 0; for (const r of U.uRest.value) if (r.w > 0.1) l = Math.max(l, 1 - smooth(r.w - 6, r.w, Math.hypot(x - r.x, z - r.y))); return l; }

function maxBeats() { return walking ? WALK.wings : awakened() === 0 ? 0 : LIGHT.firstBeats + (awakened() - 1) * LIGHT.beatsPerStone + Math.floor(S.orbs.length / LIGHT.orbsPerBeat); }
function applyState() { // миттєво відтворити збережений світ
  fest.t = -1; fest.chat = 0; story.place(null); for (const q of puffs) { q.hx = q.x; q.hz = q.z; q.set = false; } Object.assign(guide, { key: '', item: -1, orb: -1, left: 0, gaze: 0, text: '', textT: 0 }); treeBeam.on.value = orbBeam.on.value = 0;
  W.STONES.forEach((s, i) => { const on = S.stones.includes(i); Object.assign(rest[i], { r: on ? RESTORE.stoneRadius : 0, to: on ? RESTORE.stoneRadius : 0, wave: 0 }); U.uRest.value[i].set(s.x, s.z, 0, 0); });
  Object.assign(rest[3], { r: S.finale ? RESTORE.treeRadius : 0, to: S.finale ? RESTORE.treeRadius : 0, wave: 0 }); U.uRest.value[3].set(W.TREE.x, W.TREE.z, 0, 0); dawn = dawnGoal();
  W.ORBS.forEach((_, i) => orbA.setX(i, S.orbs.includes(i) ? 0 : 1)); orbA.needsUpdate = true; crystals.forEach((c, i) => { c.visible = !S.memories.includes(i); });
  W.POND.now = S.stones.includes(0) ? W.POND.level : -4; P.maxBeats = P.beats = maxBeats(); drawBlossoms(); puffs.forEach((q) => { q.awake = 0; }); H.counts(S.orbs.length, W.ORBS.length, S.memories.length);
}
// світло змінюється останнім: коли хвиля вже повернула колір, траву, воду й мешканців
const done = (i) => rest[i].to > 0 && rest[i].r > rest[i].to * (i === 3 ? 0.28 : 0.8), dawnGoal = () => (eveT >= 0 ? 0.1 : done(3) ? 1 : [0, 1, 2].filter(done).length * 0.17);
async function persist(exit = false) {
  const at = mode === 'leave' ? W.GATE.front : P.safe;
  S.pos = [at.x, mode === 'leave' ? W.GATE.y : at.y, at.z].map(v => +v.toFixed(2));
  if (exit === true) return Save.saveExit(S);
  const source = S;
  const ok = await Save.store(source, walking ? 'walk' : 'story');
  if (source !== S) return false;
  if (!ok && !Save.stale(source) && savedOk) H.say('Не вдалося зберегти гру', 'Спробуй ще раз перед виходом.', 6);
  savedOk = ok;
  return ok;
}

// ---------- сценарій ----------
/** Брама відчиняється, коли історію долини завершено; doorway — вона ще й мета, доки там, куди вона веде, ще не були; пошук останніх світлячків важливіший. */
const gateOpen = () => !walking && fest.t < 0 && Mission.storyDone(S), doorway = () => { if (!gateOpen() || guide.orb >= 0) return false; const r = Road.ahead(way); return !(r.id === 'forest' ? S.forest : r.seen); };
let way = Road.road(); // стан інших мап змінюється лише на їхніх сторінках, тож читаємо раз
const quest = () => (walking ? -1 : Ch.active(S)), friendAt = (i) => (i === 1 ? story.owl.position : puffs[Ch.FRIENDS[i].puff].m.position);
const target = () => { const c = quest(); if (c >= 0) return S.chapter.q[c] === 1 && guide.item >= 0 ? Ch.FRIENDS[c].items[guide.item] : friendAt(c); if (doorway()) return W.GATE; if (S.finale) { const i = S.memories.length < 3 ? [0, 1, 2].find((k) => !S.memories.includes(k)) : -1; return i >= 0 ? W.MEMORIES[i] : (guide.orb >= 0 && guide.to) || null; } if (awakened() === 3) return { x: W.TREE.x, z: W.TREE.z + 5, y: W.TREE.y + 1 }; if (awakened() === 0 && !S.memories.includes(0)) return W.MEMORIES[0]; return W.STONES[[0, 1, 2].find((i) => !S.stones.includes(i))]; };
function goalText() { if (fest.t >= 0) return 'Свято біля хатинок'; const c = quest(); if (c >= 0) return Ch.goal(S, c); if (doorway()) return Txt.GATE_GOAL; if (S.finale) return S.memories.length < 3 ? 'Світ прокинувся. Знайди останні спогади' : guide.orb >= 0 ? guide.text : 'Світ прокинувся. Гуляй, де ходиш — розквітає'; if (awakened() === 3) return Math.hypot(W.TREE.x - P.x, W.TREE.z - P.z) < 14 ? 'Заспівай із Великим Деревом' : 'Повернись до Великого Дерева в центрі долини — воно поверне колір усьому світу'; if (awakened() === 0) return S.memories.includes(0) ? Txt.STONE_GOAL[0] : 'Іди за Іскрою'; return awakened() === 1 && !S.stones.includes(1) ? Txt.STONE_GOAL[1] : !S.stones.includes(2) ? Txt.STONE_GOAL[2] : 'Розбуди останній камінь'; }
const T1 = H.touch ? { move: 'Веди лівим пальцем, правим оглядайся.', glide: 'Тримай кнопку крил у повітрі, щоб ширяти. Потягни її вниз — піке.', lift: 'Стань у світлий стовп, стрибни й тримай крила. Нагорі лети до золотого променя, а щоб піднятися вище, торкнися крил ще раз.', flap: Txt.FLAP.touch } : { move: 'WASD — рух, миша з натиснутою кнопкою — огляд, пробіл — стрибок.', glide: 'Тримай пробіл у повітрі, щоб ширяти.', lift: 'Стань у світлий стовп, стрибни й тримай пробіл. Нагорі лети до золотого променя, а щоб піднятися вище, відпусти пробіл і натисни ще раз.', flap: Txt.FLAP.keys };
const once = (id, title, text, s) => { if (!hints.has(id)) { hints.add(id); H.say(title, text, s); } };
function startDuet(i) { duet = { d: new Duet(i === 3 ? 'tree' : W.STONES[i].id, t), i, end: 0, st: 'Слухай Іскру…' }; mode = 'duet'; P.vx = P.vz = 0; const s = i === 3 ? W.TREE : W.STONES[i]; P.yaw = Math.atan2(s.x - P.x, s.z - P.z); H.duetOpen(true); H.action(''); H.say('', '', 0, true); }
function stopDuet() { duet = null; mode = 'play'; H.duetOpen(false); }
function guideStep(dt) {
  // спершу речі, про які просять мешканці, а після розділу — останні світлячки
  const c = quest(), it = guide.item = c >= 0 && S.chapter.q[c] === 1 ? Ch.nearest(S, c, P, guide.item) : -1;
  const left = missing(W.ORBS, S.orbs), i = S.finale && !walking && mode === 'play' && c < 0 ? (['rise', 'fly'].includes(guide.how) && left.includes(guide.orb) ? guide.orb : nextOrb(W.ORBS, left, P, guide.orb)) : -1; guide.left = left.length; guide.textT -= dt; const key = it >= 0 ? `${c}:${it}` : i >= 0 ? 'o' + i : doorway() ? 'gate' : ''; if (key !== guide.key) { guide.key = key; orbBeam.on.value = 0; if (it >= 0) { const o = Ch.FRIENDS[c].items[it]; orbBeam.m.position.set(o.x, o.y, o.z); } if (key === 'gate') orbBeam.m.position.set(W.GATE.x, W.GATE.y, W.GATE.z); }
  if (i !== guide.orb) { guide.orb = i; guide.textT = 0; if (i >= 0) { const o = W.ORBS[i]; orbBeam.m.position.set(o.x, o.y, o.z); once('orbs', 'Останні світлячки', 'Іди, куди показує стрілка. Над світлячком стоїть золотий промінь.', 6); } }
  // до острівців — через потік вітру: спершу стрілка веде до нього, а вгорі вже до світлячка
  if (i >= 0) { const r = route(i, W.ORBS, W.UPDRAFTS, P, guide.how); if (r.how !== guide.how) { guide.how = r.how; guide.textT = 0; } guide.to = r.at; if (r.how === 'draft' && Math.hypot(r.at.x - P.x, r.at.z - P.z) < 14) once('lift', 'Світлий потік', T1.lift, 9); } else { guide.how = 'go'; guide.to = null; }
  if (i >= 0 && guide.textT <= 0) { guide.textT = GUIDE.textEvery; guide.text = orbGoal(left.length, W.ORBS[i], P, guide.how, H.touch); }
  for (const [b, on] of [[orbBeam, i >= 0 || it >= 0 || doorway()], [treeBeam, awakened() === 3 && !S.finale]]) { b.on.value = damp(b.on.value, on ? 1 : 0, 1.2, dt); b.m.visible = b.on.value > 0.01; }
  { const q = orbBeam.m.position, w = beamWidth(Math.hypot(q.x - P.x, q.z - P.z)); orbBeam.m.scale.set(w, 1, w); }
  // після третього каменя камера показує Дерево; рух або огляд одразу повертають керування
  if (guide.gaze > 0) {
    guide.gaze -= dt; if (duet || input.drag > 0 || Math.hypot(P.vx, P.vz) > 1) guide.gaze = 0;
    else if (guide.gaze < GUIDE.gaze) { const y = Math.atan2(W.TREE.x - P.x, W.TREE.z - P.z) - rig.yaw, k = calm ? 1 : 1 - Math.exp(-2 * dt); rig.yaw += Math.atan2(Math.sin(y), Math.cos(y)) * k; rig.pitch += (0.02 - rig.pitch) * k; }
  }
}
/** Стрілка в підказці крутиться разом із камерою: угору — це «вперед». Рахуємо щокадру, щоб вона не смикалась. */
function wayStep(dt) {
  const o = mode === 'play' && !walking && fest.t < 0 ? target() : null; if (!o) { guide.turn = null; guide.near = false; H.way(null); return; }
  const w = pointer(o, P, rig.yaw, guide.near), d = guide.turn === null ? 0 : w.a - guide.turn; guide.near = w.near;
  guide.turn = guide.turn === null ? w.a : guide.turn + Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-12 * dt)); H.way(guide.turn, w.near, w.lift);
}
function awaken(i) {
  const notes = SONGS[i === 3 ? 'tree' : W.STONES[i].id].notes; A.sfx.bloom(notes); const s = i === 3 ? { ...W.TREE, y: W.TREE.y + 4 } : W.STONES[i]; burst(s.x, s.y + 2, s.z, 120, world.stones[i].color, 9, -2, 2.4);
  if (i === 3) { S.finale = true; Object.assign(rest[3], { r: 0, to: RESTORE.treeRadius, wave: 1, sec: RESTORE.treeSeconds }); finaleT = 0; mode = 'finale'; }
  else { S.stones.push(i); Object.assign(rest[i], { r: 0, to: RESTORE.stoneRadius, wave: 1, sec: RESTORE.seconds }); P.maxBeats = P.beats = maxBeats(); const all = awakened() === 3; if (all) guide.gaze = GUIDE.gazeDelay + GUIDE.gaze; H.say(...Txt.stoneWoke(i, all, H.touch), all ? 10 : 8); }
  persist();
}
/** Прогулянка: світ відгукується сам, без кнопок і написів. */
const quiet = new Map();
function walkTouch(dt) {
  if (P.y < WALK.ceiling) P.beats = P.maxBeats; for (const [k, v] of quiet) if (v > dt) quiet.set(k, v - dt); else quiet.delete(k); if (mode !== 'play') return;
  for (const q of puffs) if (!quiet.has(q) && q.awake > 0.8 && Math.hypot(q.m.position.x - P.x, q.m.position.z - P.z) < 2.6 && Math.abs(q.m.position.y - P.y) < 2) { quiet.set(q, WALK.rest); q.joy = 2.6; S.bonds[q.name] = (S.bonds[q.name] || 0) + 1; A.sfx.chirp(); burst(q.m.position.x, q.m.position.y + 1, q.m.position.z, 16, '#ff9fc4', 1.8, 1, 1.2); }
  [...W.STONES, W.TREE].forEach((s, i) => { if (quiet.has(s) || Math.hypot(s.x - P.x, s.z - P.z) > WALK.touch + (i === 3 ? 4 : 0) || Math.abs(s.y - P.y) > 5) return; quiet.set(s, WALK.rest); world.stones[i].pulse = 1; SONGS[i === 3 ? 'tree' : s.id].notes.forEach((m, k) => { A.bell(m, 0.2, k * 0.22, 3); A.bell(m + 12, 0.06, k * 0.22 + 0.05); }); burst(s.x, s.y + 2, s.z, 40, world.stones[i].color, 5, -1.2, 1.8); });
}
/** Іграшки: дзвоник дзвенить своєю нотою, кульбаба розлітається, калюжа хлюпає. */
function playToys(dt) {
  if (mode === 'play') for (const e of stepToys(P, dt)) {
    if (e.kind === 'bell') { A.bell(e.o.note, 0.2, 0, 2.4); A.bell(e.o.note + 12, 0.06, 0.02); burst(e.o.x, e.o.y + 0.9, e.o.z, 5, '#ffe7a8', 1, 0.5, 0.9, 0.7); }
    if (e.kind === 'fluff') { toys.blow(e.o, e.dx, e.dz, e.sp); A.rustle(0.5); A.bell(86 + (Math.random() * 3 | 0) * 2, 0.025, 0.03, 0.8); }
    if (e.kind === 'splash') { toys.drop(P.x, P.z, e.k, t); burst(P.x, P.y + 0.12, P.z, Math.round(6 + e.k * 20), '#cfeeff', 1.4 + e.k * 2, -9, 0.6, 0.55); if (e.k > 0.4) A.sfx.splash(); else A.step('water', 1); }
    greet(e);
  }
  toys.step(dt, t);
}
function greet(e) {
    if (e.kind === 'lotus') { [69, 74, 78, 81].forEach((m, k) => A.bell(m, 0.09, k * 0.14, 2.6)); burst(e.o.x, e.o.y + 0.9, e.o.z, 14, '#ffd0dc', 1.2, 0.8, 1.6, 0.8); }
    if (e.kind === 'owl') { A.sfx.hoot(); S.bonds['Совеня'] = (S.bonds['Совеня'] || 0) + 1; burst(e.o.x, e.o.y + 1, e.o.z, 16, '#ff9fc4', 1.8, 1, 1.2); }
}
// ---------- перший розділ: прохання мешканців ----------
const fest = { t: -1, chat: 0, who: 0 };
const chatting = () => !walking && mode === 'play' && fest.chat > 0 && fest.t < 0;
function chat(i) {
  const F = Ch.FRIENDS[i], r = Ch.talk(S, i); if (!r) return; const p = friendAt(i); if (i === 1) { story.st.joy = 1.8; A.sfx.hoot(); } else { puffs[F.puff].joy = 1.6; A.sfx.chirp(); }
  speak(i === 1 ? story.mood : puffs[F.puff].mood, r.text); H.say(F.name, r.text, r.what === 'remind' ? 5 : 9, true, F.name); if (r.what === 'thanks') { S.bonds[F.name] = (S.bonds[F.name] || 0) + 1; A.sfx.memory(); burst(p.x, p.y + 1, p.z, 60, '#ffd98a', 4, -0.6, 2); if (r.end) fest.t = 0; } fest.chat = r.what === 'remind' ? 4.5 : 8; fest.who = i; persist();
}
function sing(i, k) { const o = Ch.FRIENDS[i].items[k]; Ch.take(S, i, k); [62, 66, 69, 74].forEach((m, j) => A.bell(m + k * 2, 0.16, j * 0.14, 2.6)); burst(o.x, o.y + 1.5, o.z, 40, '#ffd98a', 3, -0.5, 1.8); persist(); }
function chapterStep(dt) {
  if (!(voice.busy && voice.who && fest.chat < 0.6)) fest.chat -= dt; if (fest.chat > 0) { const p = friendAt(fest.who); if (Math.hypot(p.x - P.x, p.z - P.z) > 5) fest.chat = 0; } // після розмови кнопка не затуляє репліку
  const w = Ch.within(S, P, false); if (w) { const [i, k] = w, o = Ch.FRIENDS[i].items[k], n = Ch.take(S, i, k); A.sfx.orb(n + 2); burst(o.x, o.y, o.z, 30, i ? '#d3b8ff' : '#a8e0ff', 3.2); if (n === 3) H.say('', Ch.goal(S, i) + '.', 4); persist(); }
  for (const e of stepFriends(P, dt, S.chapter.q[0] === 2, S.chapter.q[1] === 2)) greet(e);
  // свято: друзі збираються біля хатинок, над ліхтариками злітають іскри
  if (fest.t < 0) return; const was = fest.t, at = (s) => was < s && fest.t >= s; fest.t += dt;
  if (at(2.2)) $('veil').className = 'on';
  if (at(3.4)) { const O = Ch.PLAZA, put = (a, r) => { const x = O.x + Math.cos(a) * r, z = O.z + Math.sin(a) * r; return { x, z, y: W.groundAt(x, z).h }; }; puffs.forEach((q, i) => { const p = put(i * 1.05 + 0.4, 3); q.m.position.set(p.x, p.y, p.z); q.hx = q.tx = p.x; q.hz = q.tz = p.z; q.joy = 11; q.awake = 1; }); const s = put(5 * 1.05 + 0.4, 3); story.place(s); story.st.joy = 11; Object.assign(P, { ...put(0, 0), vx: 0, vy: 0, vz: 0, grounded: true, gliding: false, swimming: false }); P.yaw = rig.yaw = 1.35; rig.pitch = 0.2; rig.cut = true; }
  if (at(4.4)) { $('veil').className = ''; [62, 69, 74, 78, 81, 86].forEach((m, k) => A.bell(m, 0.16, 0.4 + k * 0.2, 3.5)); }
  if (fest.t > 4 && fest.t < 16 && Math.random() < dt * 5) { const o = Ch.FRIENDS[2].items[(Math.random() * 3) | 0]; burst(o.x, o.y + 3 + Math.random() * 3, o.z, 26, ['#ffd98a', '#ff9fc4', '#a8e0ff', '#d3b8ff'][(Math.random() * 4) | 0], 4, -1.6, 1.8); }
  if (at(6.5)) H.finale(true, 'Долина прокинулась', 'Кінець першого розділу. Твоя доброта лишилася тут назавжди'); if (at(13)) H.finale(false);
  if (at(15)) { H.say(...Txt.GATE_OPEN, 8); fest.t = -1; }
}
/** Мапу зібрано повністю: світлячки оселяються в кроні Дерева. Святкуємо один раз, гра триває. */
let fullT = -1;
function fullStep(dt) {
  if (fullT < 0) { if (S.full || !Mission.allFound(S) || fest.t >= 0 || finaleT >= 0 || voice.busy || !P.grounded) return; S.full = true; fullT = 0; persist(); [62, 69, 74, 78, 81, 86, 90].forEach((m, k) => A.bell(m, 0.15, k * 0.22, 3.5)); burst(P.x, P.y + 1.4, P.z, 90, '#ffd98a', 5, 0.6, 2.4); H.finale(true, 'Долина згадала все', 'Світлячки оселилися в кроні Великого Дерева. Дякую, що нікого не забуто'); return; }
  fullT += dt; if (fullT > 7 && !voice.busy) { H.finale(false); fullT = -1; }
}
/** Перехід до іншої мапи: світло застеляє екран, прогрес уже збережено, після повернення Лумі стоїть перед брамою. */
function gateStep() { if (gateOpen() && W.inGate(W.GATE, P)) leave(Road.ahead(way)); }
async function leave(to) {
  mode = 'leave'; input.clear(); voice.stop(); H.action(''); S.forest = true; P.vx = P.vz = 0; if (!await persist() && !Save.leaveAnyway()) { mode = 'play'; menu(true); return; } [62, 69, 74, 81].forEach((m, k) => A.bell(m, 0.16, k * 0.16, 3)); $('veil').className = 'on'; setTimeout(() => travel(Road.link(to, 'valley')), 1200);
}
const travel = (url) => { travel.to = url; if (!travel.hold) location.href = url; };
addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); }); // «назад» у браузері: зібрана сторінка застигла посеред переходу
/** Вечір: світ темнішає, Лумі вже вдома, вкладається спати, а гра повертається на заставку. */
function evening() { if (!walking || mode !== 'play') return; menu(false); mode = 'evening'; eveT = 0; input.clear(); $('veil').className = 'on'; }
function eveningStep(dt) {
  const was = eveT, E = WALK.evening, at = (s) => was < s && eveT >= s; eveT += dt;
  if (at(E.home)) { const h = W.HOUSES[0], a = Math.atan2(W.SPAWN.x - h.x, W.SPAWN.z - h.z), x = h.x + Math.sin(a) * (h.r + 3.2), z = h.z + Math.cos(a) * (h.r + 3.2); Object.assign(P, { x, y: W.groundAt(x, z).h, z, vx: 0, vy: 0, vz: 0, grounded: true, gliding: false, swimming: false, yaw: a }); dawn = 0.35; rig.yaw = a + Math.PI - 0.5; rig.pitch = 0.16; rig.cut = true; $('veil').className = ''; WALK.lullaby.forEach((m, k) => A.bell(m, 0.13, 1 + k * 0.85, 3.5)); }
  if (eveT > E.lie) wake = Math.min(1, wake + dt / 4); if (at(E.dark)) $('veil').className = 'on'; if (eveT > E.end) toTitle();
}
function act() {
  if (mode !== 'play' || !near.kind) return; if (near.kind === 'stone') return startDuet(near.i); if (near.kind === 'tree') return startDuet(3); if (near.kind === 'friend') return chat(near.i); if (near.kind === 'lamp') return sing(2, near.i);
  if (near.kind === 'puff') { const q = near.q; q.joy = 2.6; S.bonds[q.name] = (S.bonds[q.name] || 0) + 1; const n = S.bonds[q.name]; A.sfx.chirp(); burst(q.m.position.x, q.m.position.y + 1, q.m.position.z, 16, '#ff9fc4', 1.8, 1, 1.2); H.say(q.name, n === 1 ? 'обнюхує твою лапку. Ви тепер знайомі.' : n < 4 ? 'пам\'ятає тебе й підстрибує від радощів.' : 'притуляється, наче ви дружите ціле життя.', 3.5, true); persist(); }
}
function note(n) {
  if (mode === 'duet' && !duet.end) { const midi = duet.d.song.notes[n], r = duet.d.hit(n, t); H.noteFlash(n, r.ok); if (r.ok) { A.bell(midi, 0.26); A.bell(midi + 12, 0.08, 0.02); flash[r.i] = 1; world.stones[duet.i].pulse = 1; burst(P.x, P.y + 1.2, P.z, 8, H.NOTE[n], 2.4, 0.5); if (r.done) { duet.end = t + 0.9; duet.st = 'Резонанс!'; } else duet.st = duet.d.left === 1 ? 'Ще одна нота…' : 'Так! Далі…'; } else { A.miss(midi); duet.st = { listen: 'Слухай Іскру…', time: 'Лови мить, коли вогник торкнеться кола', note: 'Тут інша нота' }[r.why]; } }
  else if (mode === 'play') { A.bell([62, 66, 69][n], 0.2); burst(P.x, P.y + 1.3, P.z, 6, H.NOTE[n], 1.6, 0.6); for (const q of puffs) if (q.awake > 0.5 && Math.hypot(q.m.position.x - P.x, q.m.position.z - P.z) < 9) q.joy = Math.max(q.joy, 1); }
}
const menu = (on) => { $('menu').className = on ? 'on' : ''; $('wipeQ').hidden = true; A.pause(on); if (on) { voice.stop(); H.progress([[Mission.VALLEY, S], ...(gateOpen() ? way.filter((r) => r.open && (r.id !== 'forest' || S.forest)).map((r) => [r.M, r.S]) : [])].map(([M, s]) => ({ name: M.name, go: M === Mission.VALLEY ? '' : M.id, rows: [['Історія', Mission.rows(s, M.story)], ['Знахідки', Mission.rows(s, M.extra)]] }))); input.clear(); $('resume').focus(); } };
const paused = () => $('menu').className === 'on';
const setMute = () => { S.mute = !S.mute; A.mute(S.mute); voice.mute(S.mute); $('mute').textContent = S.mute ? 'Увімкнути звук' : 'Вимкнути звук'; if (mode !== 'title') persist(); };
// голос пристрою читає репліки; там, де українського голосу немає, лишаються щебет і картинки
const voice = createVoice({ play: A.clip, change: (v) => { A.duck(v.busy); $('voice').hidden = !v.can; $('voice').textContent = v.on ? 'Вимкнути голос пристрою' : 'Читати голосом пристрою'; } });
fetch('./assets/voice/lines.json').then((r) => r.json()).then((m) => voice.use(m)).catch(() => {});
H.useVoice({ read: (...a) => !walking && voice.read(...a), stop: () => voice.stop(), get busy() { return voice.busy; } });
$('voice').onclick = () => { voice.toggle(); if (voice.on) voice.read('', 'Тепер я читатиму вголос.'); }; $('hear').onclick = (e) => { e.currentTarget.blur(); if (mode === 'play') voice.read('', goalText()); };
const moves = new MoveLog(), input = createInput(canvas, { playing: () => mode !== 'title', act, note, mute: setMute, escape: () => { if (mode === 'title') return; if (paused()) menu(false); else if (mode === 'duet') stopDuet(); else menu(true); } });
$('sleep').onclick = evening; $('menuB').onclick = () => menu(!paused()); $('resume').onclick = () => menu(false); $('mute').onclick = setMute; $('leave').onclick = () => { if (mode === 'duet') stopDuet(); }; $('wipe').onclick = () => { $('wipeQ').hidden = false; }; $('wipeN').onclick = () => { $('wipeQ').hidden = true; };
$('prog').onclick = (e) => { const r = way.find((q) => q.id === e.target.dataset?.go); if (r && mode === 'play') { menu(false); leave(r); } };
$('wipeY').onclick = async () => { const m = S.mute, fresh = await Save.wipe(S); if (!fresh) return alert('Не вдалося скинути гру. Спробуй ще раз.'); S = fresh; checkSave(); way = Road.road(); S.mute = m; P = createPlayer(); hints.clear(); duet = null; voice.stop(); fullT = finaleT = -1; H.finale(false); $('veil').className = ''; H.duetOpen(false); born.length = 0; applyState(); menu(false); begin(); };
/** Вибір режиму до початку гри: кожен має власне збереження, звук спільний. */
/** Явний вхід у режим: лише тут змінюється walking, і лише тут прапорець гостя записується в сховище. */
function enter(walk) { const m = S.mute; walking = walk; Save.setGuest(walk); S = Save.load(walk ? 'walk' : 'story'); S.mute = m; checkSave(); P = createPlayer(); voice.stop(); fullT = -1; if (!walk) place(); hints.clear(); quiet.clear(); born.length = 0; resetToys(); toys.clear(); toys.root.visible = walk; factory.show.lotus = factory.show.owl = walk ? 1 : 0; wake = 0; eveT = -1; H.say('', '', 0, true); applyState(); }
function toTitle() { persist(); enter(false); input.clear(); mode = 'title'; document.body.className = 'ready'; $('veil').className = ''; A.pause(true); $('start').textContent = S.visits ? 'Повернутися' : 'Прокинутися'; $('walk').focus(); }
function begin() {
  voice.mute(S.mute); voice.prime();
  if (walking) { S.visits++; A.start(S.mute); mode = 'play'; document.body.className = 'playing walk'; wake = 1; rig.yaw = P.yaw; rig.pitch = 0.2; rig.cut = true; persist(); canvas.focus?.(); return; }
  const back = S.visits > 0; S.visits++; A.start(S.mute); mode = 'play'; document.body.className = 'playing'; wake = back ? 0 : 1; rig.yaw = P.yaw; rig.pitch = 0.2; rig.cut = true;
  if (back) { const n = S.blossoms.length; H.say('Світ пам\'ятає тебе', n ? `На твоїх стежках цвіте квітів: ${n}. За цей час вони підросли.` : 'Іскра чекала на тебе.', 6); hints.add('move'); }
  else { H.say(W.INTRO.title, W.INTRO.text, 6); H.say('', T1.move, 7); hints.add('move'); }
  persist(); canvas.focus?.();
}
$('world').onclick = $('worldM').onclick = async () => { if (mode === 'leave') return; if (mode !== 'title' && !await persist() && !Save.leaveAnyway()) return; travel('atlas.html?at=valley'); }; $('start').onclick = begin; $('walk').onclick = () => { enter(true); begin(); };
$('siteT').onclick = $('siteM').onclick = async () => { if (mode === 'leave') return; if (mode !== 'title' && !await persist() && !Save.leaveAnyway()) return; travel('site.html'); };

// ---------- кроки світу ----------
function sim(dt) {
  t += dt; U.uTime.value = t;
  const I = input.read(); if (sim.fake) Object.assign(I, sim.fake); const free = mode === 'play' && wake < 0.6;
  const sy = Math.sin(rig.yaw), cy = Math.cos(rig.yaw), fw = -I.my, rt = I.mx; const ev = stepPlayer(P, free ? { x: sy * fw - cy * rt, z: cy * fw + sy * rt, jump: I.jump, hold: I.hold, sprint: I.sprint, dive: I.dive } : { x: 0, z: 0, jump: false, hold: !P.grounded, sprint: false }, dt, awakened());
  moves.step(P, ev, dt); for (const e of ev) react(e); touchWorld(dt);
  if (wake > 0 && eveT < 0) wake = Math.max(0, wake - dt / 3.4);
  // пам'ять розходиться хвилею
  rest.forEach((r, i) => { if (r.r < r.to) { r.r = Math.min(r.to, r.r + (r.to / r.sec) * dt * (0.55 + 0.9 * (1 - r.r / r.to))); } r.wave = damp(r.wave, r.r < r.to ? 1 : 0, 1.4, dt); U.uRest.value[i].z = r.wave; U.uRest.value[i].w = r.r; });
  dawn = damp(dawn, dawnGoal(), 0.35, dt); U.uDawn.value = dawn; if (!S.stones.includes(0)) W.POND.now = -4; else if (rest[0].r > rest[0].to * 0.5) W.POND.now = Math.min(W.POND.level, W.POND.now + dt * 0.75); world.water.setLevel(W.POND.now); world.pads.position.y = W.POND.now;
  world.updrafts.forEach((u) => { u.on.value = damp(u.on.value, awakened() >= u.u.after ? 1 : 0, 1, dt); }); world.tree.lights.material.uniforms.uOn.value = damp(world.tree.lights.material.uniforms.uOn.value, S.finale ? 1 : awakened() * 0.12, 0.5, dt);
  world.stones.forEach((s, i) => { const on = i === 3 ? S.finale : S.stones.includes(i), ready = i === 3 ? awakened() === 3 : true; s.on = damp(s.on, on ? 1 : 0, 1.5, dt); s.pulse = damp(s.pulse, 0, 3, dt); s.light.material.opacity = (ready ? 0.22 + 0.1 * Math.sin(t * 1.8) : 0) + s.on * 0.3 + s.pulse * 0.5; s.light.scale.setScalar((i === 3 ? 16 : 6) * (1 + s.pulse * 0.4)); if (s.glyphs) s.glyphs.material.opacity = 0.4 + s.on * 0.5 + s.pulse * 0.4; s.orbit.forEach((m, k) => { const a = t * (0.5 + s.on * 0.4) + k * 2.09, R = 1.5; m.position.set(Math.cos(a) * R, lerp(0.15, 1.6 + Math.sin(t * 1.3 + k * 2) * 0.35, 0.25 + s.on * 0.75), Math.sin(a) * R); m.rotation.set(t * 0.6 + k, t * 0.8, 0); }); });
  for (const m of W.MUSHROOMS) if (m.sq > 0) { m.sq = Math.max(0, m.sq - dt * 0.95); const q = Math.sin(m.sq * 17) * m.sq * m.sq * 0.34; m.mesh.scale.set(m.r * (1 + q * 0.5), m.r * (1 - q), m.r * (1 + q * 0.5)); }
  if (mode === 'title') return;
  if (!walking && mode === 'play') { chapterStep(dt); fullStep(dt); if (mode === 'play') gateStep(); }
  if (walking) { walkTouch(dt); playToys(dt); if (eveT >= 0) { eveningStep(dt); if (mode === 'title') return; } }
  // дует
  if (duet) { const d = duet.d; for (const e of d.update(t)) { flash[e.i] = 1; world.stones[duet.i].pulse = 0.8; if (e.who === 's') A.spirit(e.midi); else A.bell(e.midi, 0.13); burst(spark.position.x, spark.position.y, spark.position.z, 4, H.NOTE[e.note], 1.6, 0.6); } if (!duet.end) { const l = d.loop(t); if (l >= 1 && duet.st === 'Слухай Іскру…') duet.st = H.touch ? 'Тепер ти: торкайся своїх нот у такт' : 'Тепер ти: клавіші 1, 2, 3 у такт'; if (d.assist(t)) duet.st = 'Іскра допомагає: підійде будь-яка нота в такт'; } for (const k in flash) flash[k] = Math.max(0, flash[k] - dt * 2.4); H.duetDraw(d, t, flash, duet.st); if (duet.end && t > duet.end) { const i = duet.i; stopDuet(); awaken(i); } }
  // фінал
  if (finaleT >= 0) { finaleT += dt; if (finaleT > 6.5 && !finale.shown) { finale.shown = true; H.finale(true, 'Світ пам\'ятає', 'Зорі почули твою пісню'); } if (finaleT > 14) { H.finale(false); finaleT = -1; finale.shown = false; mode = 'play'; rig.yaw = P.yaw + Math.PI; P.yaw = rig.yaw; rig.cut = false; H.say('Світ більше не спить', 'Там, де ти ходиш, відтепер ростуть квіти. Вони чекатимуть, коли повернешся.', 8); } }
  // збирання
  W.ORBS.forEach((o, i) => { if (orbA.getX(i) && (o.x - P.x) ** 2 + (o.y - P.y - 0.7) ** 2 + (o.z - P.z) ** 2 < 2.4) { orbA.setX(i, 0); orbA.needsUpdate = true; S.orbs.push(i); const b = P.maxBeats; P.maxBeats = maxBeats(); P.beats = P.maxBeats; A.sfx.orb(S.orbs.length); burst(o.x, o.y, o.z, 18, '#ffd98a', 3); H.counts(S.orbs.length, W.ORBS.length, S.memories.length); if (P.maxBeats > b) H.say('Більше світла — вище політ', 'У тебе з\'явився ще один помах.', 4); persist(); } });
  W.MEMORIES.forEach((m, i) => { const c = crystals[i]; c.children[0].rotation.y = t; c.position.y = m.y + Math.sin(t * 1.4 + i) * 0.15; if (c.visible && Math.hypot(m.x - P.x, m.y - P.y - 0.8, m.z - P.z) < 1.9) { c.visible = false; S.memories.push(i); A.sfx.memory(); burst(m.x, m.y, m.z, 60, '#cdb4ff', 5, -0.5, 2); H.say(m.title, m.text, 9.5); H.counts(S.orbs.length, W.ORBS.length, S.memories.length); persist(); } });
  plantStep(); for (let k = born.length - 1; k >= 0; k--) { const b = born[k]; b.a += dt * 1.6; const q = Math.min(1, b.a); putBlossom(b.i, 1 - (1 - q) ** 3 + Math.sin(q * 3.14) * 0.25); if (q >= 1) born.splice(k, 1); bm.instanceMatrix.needsUpdate = true; }
  // що поруч
  near.kind = null; let label = '';
  if (mode === 'play' && P.grounded && !walking) {
    W.STONES.forEach((s, i) => { if (!S.stones.includes(i) && Math.hypot(s.x - P.x, s.z - P.z) < 3.4 && Math.abs(s.y - P.y) < 3) { near.kind = 'stone'; near.i = i; label = 'Заспівати з каменем'; } });
    if (awakened() === 3 && !S.finale && Math.hypot(W.TREE.x - P.x, W.TREE.z - P.z) < 8.5) { near.kind = 'tree'; label = 'Заспівати з Деревом'; }
    if (!near.kind) { const l = Ch.within(S, P, true); if (l) { near.kind = 'lamp'; near.i = l[1]; label = 'Заспівати ліхтарику'; } }
    if (!near.kind && fest.t < 0 && fest.chat <= 0) [0, 1, 2].forEach((i) => { const p = friendAt(i); if (!near.kind && Ch.awake(S, i) && S.chapter.q[i] < 2 && (i === 1 || puffs[Ch.FRIENDS[i].puff].awake > 0.8) && Math.hypot(p.x - P.x, p.z - P.z) < 2.6 && Math.abs(p.y - P.y) < 2) { near.kind = 'friend'; near.i = i; label = `Поговорити: ${Ch.FRIENDS[i].name}`; } });
    if (!near.kind && fest.chat <= 0) for (const q of puffs) if (q.awake > 0.8 && q.joy <= 0 && Math.hypot(q.m.position.x - P.x, q.m.position.z - P.z) < 1.9 && Math.abs(q.m.position.y - P.y) < 1.5) { near.kind = 'puff'; near.q = q; label = `Погладити: ${q.name}`; }
  }
  H.action(label);
  // мешканці
  for (const q of puffs) {
    q.awake = damp(q.awake, lifeAt(q.hx, q.hz) > 0.8 && rest.some((r, i) => r.r > r.to * 0.72 && r.to > 0) ? 1 : 0, 1.2, dt); q.joy = Math.max(0, q.joy - dt); const m = q.m, d = Math.hypot(P.x - m.position.x, P.z - m.position.z); if (!q.set) { m.position.set(q.x, W.groundAt(q.x, q.z).h, q.z); q.set = true; }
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
  { const c = quest(); H.hint(c >= 0 && fest.t < 0 && S.chapter.q[c] === 1 ? Ch.FRIENDS[c].kind : '', c >= 0 ? S.chapter.got[c] : []); } const g0 = goalText(); $('hear').hidden = S.mute || !(voice.ready || voice.has('', g0)); H.goal(g0); H.wings(P.beats, P.maxBeats); H.tick(dt); saveT += dt; if (saveT > 8) { saveT = 0; persist(); }
}
const finale = { shown: false };
/** Події руху → звук, іскри, сліди, камера. */
const DUST = { grass: ['#b9cf86', 5], path: ['#d8b98a', 9], sand: ['#ead9a8', 10], rock: ['#cfc9d6', 5], water: ['#c9f1ff', 6], cap: ['#e8b8ff', 6] };
function react(e) {
  A.sfx[e]?.(); if (e === 'flap') { burst(P.x, P.y + 0.5, P.z, 22, '#ffe2a0', 3.4, -2); if (P.above < 4) trail.stamp(P.x, P.z, 2.2, 0.8); }
  if (e === 'jump') { const [c, n] = DUST[P.surf]; burst(P.x, P.y + 0.1, P.z, n, c, 1.5, -3, 0.45, 0.6); trail.stamp(P.x, P.z, 0.8, 1); }
  if (e === 'land') { const [c, n] = DUST[P.surf], k = clamp(P.landV / 12, 0.4, 1.7); A.landing(P.surf, P.landV); burst(P.x, P.y + 0.08, P.z, Math.round(n * 2.2 * k), c, 2.2 * k, -3.5, 0.6, 0.7); trail.stamp(P.x, P.z, 0.7 + 0.75 * k, 1); rig.land(P.landV); }
  if (e === 'splash') { burst(P.x, P.y + 0.6, P.z, 34, '#c9f1ff', 4.2, -8, 0.9); world.water.ripple(P.x, P.z, 1.3, t); rig.land(P.landV * 0.6); }
  if (e === 'bump') { A.landing(P.surf, 4); rig.land(5); }
  if (e === 'bounce') { burst(P.x, P.y + 0.2, P.z, 30, '#e8b8ff', 4, -3); const m = W.MUSHROOMS.reduce((a, b) => (Math.hypot(a.x - P.x, a.z - P.z) < Math.hypot(b.x - P.x, b.z - P.z) ? a : b)); m.sq = 1; rig.land(9); }
  if (e === 'caught') { once('fall', 'Хмари підхопили тебе', 'Тут неможливо загубитися назавжди.', 4); rig.yaw = P.yaw; rig.cut = true; }
}
/** Те, чого персонаж торкається щомиті: трава, кущі, вода, метелики. */
let wetT = 0, rusT = 0; const places = { still: 0, gold: 0, quiet: false };
/** Тихі місця: співочі плити в саду й мис, де сонце сідає, доки просто стоїш. */
function visit(dt) {
  for (const c of stepPlaces(places, P, dt, mode === 'play' && dawn > 0.9)) { A.bell(c.note, 0.17, 0, 4); A.bell(c.note + 12, 0.05, 0.02, 3); burst(c.x, c.y + c.h * 0.8, c.z, 12, '#aeeaff', 1.1, 0.7, 1.5, 0.8); }
  document.documentElement.classList.toggle('still', places.quiet);
}
function touchWorld(dt) {
  const sp = Math.hypot(P.vx, P.vz); if (P.grounded && !P.swimming) trail.stamp(P.x, P.z, 0.62, sp > 1 ? 0.95 : 0.8, P.vx, P.vz); else if (P.gliding && P.above < 3) trail.stamp(P.x, P.z, 1.7, 0.6 * (1 - P.above / 3), P.vx, P.vz); trail.update(dt);
  const r = bushes.update(dt, P); rusT -= dt; if (r > 0.15 && rusT < 0) { rusT = 0.24; A.rustle(clamp(r, 0.2, 1.2)); burst(P.x, P.y + 0.8, P.z, 3, '#a9c96a', 1.6, -2.5, 0.8, 0.6); }
  wetT -= dt; const skim = P.gliding && P.y - W.POND.now < 1.7 && P.y > W.POND.now, inW = Math.hypot(P.x - W.POND.x, P.z - W.POND.z) < W.POND.r + 1; if (inW && wetT < 0 && (P.swimming || skim)) { wetT = sp > 1 ? 0.24 : 0.9; world.water.ripple(P.x, P.z, skim ? 0.5 : sp > 1 ? 0.62 : 0.3, t); if (skim) burst(P.x, W.POND.now + 0.1, P.z, 3, '#d9f6ff', 1.6, -4, 0.5, 0.5); }
  flies.update(dt, P, lifeAt); visit(dt);
}
/** Міміка мешканців та Іскри: рахується щокадру лише для тих, кого видно зблизька. */
const calls = (i) => !walking && mode === 'play' && fest.t < 0 && Ch.awake(S, i) && S.chapter.q[i] === 0, sparkMood = createMood('Іскра', 9);
function faces(dt) {
  const said = voice.busy, whose = said && voice.who ? Ch.FRIENDS.findIndex((F) => F.name === voice.who) : -1; if (whose >= 0) { const m = whose === 1 ? story.mood : puffs[Ch.FRIENDS[whose].puff].mood; m.talk = Math.max(m.talk, 0.2); } // рот рухається, доки лунає голос
  if (story.draw(S, R, t, dt, walking, calls(1)) && !said) A.sfx.babble(story.mood.T.voice);
  for (const q of puffs) {
    const p = q.m.position, d = Math.hypot(R.x - p.x, R.z - p.z), vy = clamp((p.y - q.py) / Math.max(dt, 0.004), -6, 6); q.py = p.y; if (d > 45 && mode !== 'title') continue; const a = Math.atan2(R.x - p.x, R.z - p.z) - q.yaw, friend = Ch.FRIENDS.findIndex((F) => F.puff === q.i);
    if (stepMood(q.mood, { awake: q.awake, joy: q.joy, dist: mode === 'title' ? 99 : d, yaw: Math.atan2(Math.sin(a), Math.cos(a)), up: R.y - p.y, vy, air: Math.abs(Math.sin((q.hop % 1) * Math.PI)), go: q.hop % 1 > 0.05, calls: friend >= 0 && calls(friend) }, dt) && !said) A.sfx.babble(q.mood.T.voice); setPose(q.m.userData.rig, q.mood.pose);
  }
  const s = spark.position, a = Math.atan2(R.x - s.x, R.z - s.z) - spark.rotation.y; stepMood(sparkMood, { awake: 1, joy: duet?.end || finaleT >= 0 ? 1 : 0, dist: 3, yaw: Math.atan2(Math.sin(a), Math.cos(a)), up: 0, vy: Math.cos(t * 2.2) * 0.9, air: 0.4, go: false, calls: false }, dt); setPose(spark.userData.m.userData.rig, sparkMood.pose);
}
/** Хмаринку з картинками видно, коли мешканець кличе або Лумі поруч під час пошуків. */
const thinks = (i) => !walking && mode === 'play' && fest.t < 0 && Ch.awake(S, i) && S.chapter.q[i] < 2 && (S.chapter.q[i] === 0 || Math.hypot(friendAt(i).x - P.x, friendAt(i).z - P.z) < 12);
const R = { ...P }, prevP = { x: P.x, y: P.y, z: P.z }, fr = new THREE.Frustum(), fm = new THREE.Matrix4(), ps = new THREE.Sphere(new THREE.Vector3(W.POND.x, W.POND.level, W.POND.z), W.POND.r + 4), hide = [...world.dry, world.grass, world.dust, contact, spark, pts, flies.m, toys.root, factory.root, story.root];
function view(dt, k = 1) {
  Object.assign(R, P); if (Math.hypot(P.x - prevP.x, P.y - prevP.y, P.z - prevP.z) < 3) { R.x = lerp(prevP.x, P.x, k); R.y = lerp(prevP.y, P.y, k); R.z = lerp(prevP.z, P.z, k); } // малюємо між кроками фізики, тож рух плавний за будь-якої частоти екрана
  const far = mode === 'title' || mode === 'finale', q0 = PROFILES[level];
  if (mode === 'title') { rig.title(t); input.yaw = input.pitch = 0; U.uPlayer.value.set(rig.pos.x * 0.7, 2, rig.pos.z * 0.7); } else { if (mode === 'finale') rig.finale(dt, finaleT); else { const n = near.kind === 'stone' ? W.STONES[near.i] : near.kind === 'puff' ? near.q.m.position : null; rig.follow(dt, R, { talk: chatting() ? friendAt(fest.who) : null, input, duet: duet ? duet.i : null, wake, focus: n }); } U.uPlayer.value.set(R.x, R.y, R.z); }
  wayStep(dt); rig.apply(dt, baseFov, !!duet && cam.aspect < 1, chatting()); U.uCam.value.copy(cam.position);
  spark.scale.setScalar(0.15 + 0.85 * smooth(0.8, 3.2, spark.position.distanceTo(cam.position))); bunny.root.visible = bunny.cape.visible = contact.visible = mode !== 'title'; spark.visible = mode !== 'title';
  const steps = bunny.update(R, dt, { play: !!duet || mode === 'finale', sleep: smooth(0.35, 0.8, wake), look: mode === 'play' ? spark.position : null }); if (mode !== 'title') contact.userData.update(R, bunny.st.wing);
  if (steps && P.grounded && mode === 'play') { A.step(P.surf, clamp(Math.hypot(P.vx, P.vz) / 8, 0.3, 1.2)); const [c, n] = DUST[P.surf]; if (Math.hypot(P.vx, P.vz) > 4 && P.surf !== 'grass') burst(P.x, P.y + 0.06, P.z, n >> 2, c, 0.8, -1.5, 0.5, 0.6); }
  for (let i = 0; i < PN; i++) { const v = pv[i]; if (v.l <= 0) { pc[i * 4 + 3] = 0; continue; } v.l -= dt; v.y += v.g * dt; const f = Math.exp(-1.5 * dt); v.x *= f; v.z *= f; pp[i * 3] += v.x * dt; pp[i * 3 + 1] += v.y * dt; pp[i * 3 + 2] += v.z * dt; pc[i * 4 + 3] = clamp(v.l / v.m * 1.5) * v.k; } pg.attributes.position.needsUpdate = pg.attributes.c.needsUpdate = true;
  let atmo = null;
  if (atmoTree && S.finale && !walking && (mode === 'play' || mode === 'finale')) {
    const dTree = Math.hypot(W.TREE.x - R.x, W.TREE.z - R.z);
    if (dawn >= ATMO.tree.dawnMin && dTree <= ATMO.tree.radius) atmo = resolveAtmosphere({ flag: true, finale: true, dawn, distance: dTree, quality: level, calm, play: true, walking: false });
  }
  light.update(dawn, t, far ? { x: 0, y: 2, z: 5 } : R, far, mode === 'play' && S.finale && !calm ? 1 : 0, places.gold, atmo); world.land.draw(t, dt);
  if (walking) toys.draw(R, t); factory.draw(t, dt, { lotus: walking || S.chapter.q[0] === 2, owl: walking || S.chapter.q[1] === 2 }, R); faces(dt); story.think(S, cam, friendAt, thinks, dt); crown.visible = walking || S.full; crown.rotation.y = t * 0.05; gate.draw(t, dt, gateOpen() || mode === 'leave');
  const sp = Math.hypot(P.vx, P.vz); A.tick(count() / 4, P.gliding ? clamp(P.air / 18) : clamp(sp / 30), !!duet, P.gliding ? clamp((P.air - 5) / 14) : 0, W.POND.now > -1.5 ? smooth(24, 9, Math.hypot(P.x - W.POND.x, P.z - W.POND.z)) : 0);
  cullSectors(cam.position.x, cam.position.z, far ? 2 : q0.view, q0.detail, Math.atan2(rig.look.x - rig.pos.x, rig.look.z - rig.pos.z), far); if (view.skip) return; gl.info.reset(); view.n = (view.n || 0) + 1; gl.shadowMap.autoUpdate = q0.shadowEvery === 1 || far || rig.cut || view.n % q0.shadowEvery === 0; if (dt < 0.001) gl.shadowMap.autoUpdate = true; cam.updateMatrixWorld(); const q = PROFILES[level];
  if (q.reflect) { fr.setFromProjectionMatrix(fm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); if (fr.intersectsSphere(ps)) world.water.reflect(gl, scene, cam, q, hide); } post.render(scene, cam); view.info = { ...gl.info.render };
}
// ---------- цикл ----------
let last = 0, acc = 0, slow = 0, good = 0, ups = 0; const STEP = 1 / 60;
function tickSim() { prevP.x = P.x; prevP.y = P.y; prevP.z = P.z; sim(STEP); }
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000, dt = Math.min(raw, 0.1); last = now; if (paused() || frame.hold) return; acc += dt; while (acc >= STEP) { tickSim(); acc -= STEP; } view(Math.max(dt, 0.001), acc / STEP); frame.n = (frame.n || 0) + 1; frame.ms = damp(frame.ms || 16, raw * 1000, 2, dt);
  if (choice === 'auto' && raw < 0.25) adapt(raw);
}
/** Автоматична якість: спершу зменшує роздільність, тоді профіль; угору піднімається обережно. */
function adapt(raw) {
  slow = raw > 0.021 ? slow + raw : Math.max(0, slow - raw * 0.6); good = raw < 0.0178 ? good + raw : Math.max(0, good - raw * 3); const i = LEVELS.indexOf(level);
  if (slow > 1.6) { slow = good = 0; if (res > 0.8) { res = Math.max(0.75, res - 0.13); resize(); } else if (i > 0) { res = 1; setQuality(LEVELS[i - 1]); } else if (res > 0.62) { res = 0.62; resize(); } }
  if (good > 14 && ups < 3 && res < 1) { good = 0; ups++; res = Math.min(1, res + 0.13); resize(); }
}
function place() { if (!S.pos || !S.visits) return; const h = W.groundAt(S.pos[0], S.pos[2], S.pos[1] + 1).h; if (Number.isFinite(h)) { Object.assign(P, { x: S.pos[0], y: h, z: S.pos[2], safe: { x: S.pos[0], y: h, z: S.pos[2] } }); P.yaw = Math.atan2(-P.x, W.TREE.z - P.z); } }
place(); if (/swiftshader|llvmpipe|software/i.test(gpu)) $('note').textContent = 'Цей браузер малює гру без відеокарти, тому вона буде повільною. Спробуй відкрити її у Firefox.';
setQuality(level); addEventListener('resize', resize); performance.measure('світ', 'build');
if (fromWorld) history.replaceState(null, '', location.pathname);
soundUi(() => ({ ...moves.report(input), ...Load.stats })); applyState(); Load.progress(0.55); await Load.breathe(); bunny.root.visible = bunny.cape.visible = contact.visible = spark.visible = treeBeam.m.visible = orbBeam.m.visible = true; gate.open.value = 1; await Load.warm(gl, scene, () => { cam.updateMatrixWorld(); gl.setRenderTarget(post.main); gl.render(scene, cam); }, (k) => Load.progress(0.55 + k * 0.43)); treeBeam.m.visible = orbBeam.m.visible = toys.root.visible = false; gate.open.value = 0; view(0.001); Load.progress(1); await Load.breathe(); Load.done(); $('mute').textContent = S.mute ? 'Увімкнути звук' : 'Вимкнути звук'; $('start').textContent = S.visits ? 'Повернутися' : 'Прокинутися'; $('start').disabled = $('walk').disabled = false;
const checkSave = Save.watchSave(() => S, () => {
  if (!walking) return location.reload();
  menu(false); enter(true); begin();
});
if (guestFromSite) { enter(true); begin(); P.yaw = rig.yaw = W.GATE.yaw; requestAnimationFrame(() => document.documentElement.classList.remove('walkentry')); }
else { document.body.className = 'ready'; if (fromWorld && S.visits) { begin(); P.yaw = rig.yaw = W.GATE.yaw; } }
addEventListener('visibilitychange', () => { if (document.hidden) { voice.stop(); if (mode !== 'title') persist(); A.pause(true); } else if (!paused()) A.pause(false); }); addEventListener('pagehide', () => { if (mode !== 'title') persist(true); });
requestAnimationFrame((n) => { last = n; frame(n); });
// Для автоматичних перевірок: покроковий світ без очікування реального часу.
window.__lumi = { gate, travel, voice, Mission, crown, warmed: Load.stats, toys: { BELLS, PUDDLES, DANDELIONS, LOTUSES, OWLS, root: toys.root }, chapter: { ...Ch, story, fest, factory, puffs }, get s() { return { mode, walking, eveT, wake, S, P, t, near: near.kind, duet, dawn, rest, level, res, ms: frame.ms, n: frame.n, camYaw: rig.yaw, guide, beams: [treeBeam.on.value, orbBeam.on.value] }; }, W, rig, bunny, world, post, act, note, begin, evening, contact, setQuality: (l) => { choice = l; setQuality(l); }, hold: (v) => { frame.hold = v; }, run: (sec, inp) => { sim.fake = inp; for (let i = 0; i < Math.round(sec * 60); i++) { tickSim(); if (run2.view && i % 2) { view.skip = true; view(1 / 30); view.skip = false; } } sim.fake = null; }, live: (v) => { run2.view = v; }, draw: (n = 90) => { view.skip = true; for (let i = 0; i < n; i++) view(0.05); view.skip = false; view(0.0009); }, shot: () => view(0.0001), tp: (x, z, y) => { const h = W.groundAt(x, z, y).h; Object.assign(P, { x, y: h, z, vx: 0, vy: 0, vz: 0, grounded: true, gliding: false, prep: 0 }); rig.cut = true; }, cam: (y, p, d) => { rig.yaw = y; if (p !== undefined) rig.pitch = p; if (d) rig.dist = d; input.drag = 99; }, info: () => view.info, gpu };
const run2 = { view: false };
if (new URLSearchParams(location.search).has('bench')) import('./bench.js');
