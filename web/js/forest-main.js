// Макет другої мапи: рух, камера, Лумі й звук ті самі, що в грі; ліс і пісні — у forest*.js. Збережень немає.
import * as THREE from 'three';
import * as W from './forest-world.js';
import { createForest, hear } from './forest.js';
import { buildForest, NOTE } from './forest-view.js';
import { U, LOOK } from './gfx.js';
import { loadModels } from './nature.js';
import { createBunny, createSpark } from './bunny.js';
import { contactShadow } from './environment.js';
import { createPlayer, stepPlayer } from './player.js';
import { CameraRig } from './camera.js';
import { createInput } from './input.js';
import { Post } from './post.js';
import { Lighting } from './lighting.js';
import * as Save from './save.js';
import { createGate } from './gate.js';
import { PROFILES, readChoice, guess } from './quality.js';
import * as A from './audio.js';
import { soundUi } from './sound-ui.js';
const $ = (id) => document.getElementById(id), { clamp, lerp } = W, STEP = 1 / 60, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
const models = await loadModels(() => {}, ['bunny']), canvas = $('view'), gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, 0.12, 600), post = new Post(gl), light = new Lighting(scene, post), rig = new CameraRig(cam, calm, W); scene.background = scene.fog.color;
const bunny = createBunny(models.bunny), spark = createSpark(), contact = contactShadow(W), view = buildForest(scene), gate = createGate(W.GATE, '#ffd98a'); scene.add(gate.root, bunny.root, bunny.cape, spark, contact);
const dbg = gl.getContext().getExtension('WEBGL_debug_renderer_info'), choice = readChoice(), level = choice === 'auto' ? guess(dbg ? String(gl.getContext().getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '', touch) : choice, Q = PROFILES[level]; LOOK.lite = !!Q.lite; light.size(Q.shadow); bunny.furLayers = Q.fur; let fov = 50;
const resize = () => { const w = innerWidth, h = innerHeight; gl.setPixelRatio(Math.min(Q.dpr, (devicePixelRatio || 1) * Math.min(1, Q.dpr))); gl.setSize(w, h, false); post.configure(Q, gl.domElement.width, gl.domElement.height); cam.aspect = w / h; fov = w < h ? 66 : 50; cam.updateProjectionMatrix(); }; resize(); addEventListener('resize', resize);

const from = new URLSearchParams(location.search).get('from') === 'valley'; let leaving = false, saveT = 0;
let P, F, t = 0, on = false, acc = 0, dawn = 0.76, sayT = 0, muted = Save.load().mute, told = new Set(), prev = { x: 0, y: 0, z: 0 }, aim = null, ended = -1, ring = -1; const rest = [0, 1, 2, 3].map(() => ({ r: 0, to: 0, wave: 0 })), later = [];
const after = (s, f) => later.push({ t: t + s, f }), say = (text, s = 6) => { $('say').textContent = text; $('say').className = 'on'; sayT = s; }, once = (k, text, s) => { if (!told.has(k)) { told.add(k); say(text, s); } };
const HELLO = ['Пташка загубила пісню. Послухай і пострибай по пеньках так само.', 'Їжачок забув, що за чим іде. Допоможи йому.', 'Пеньки більше не підказують. Слухай, як співає олень.', 'Усі голоси повернулися. Заграй із Деревом велику пісню.'], THANKS = ['Пташка знову співає!', 'Їжачок усе згадав!', 'Олень почув себе знову!', 'Ліс співає хором.'];
const goal = () => { const n = F.next; if (n < 0) return 'Ліс співає. Біжи між деревами й слухай'; if (F.E.some((e) => e.state === 'sing' || e.state === 'wait')) return 'Послухай і повтори лапками'; if (n === 3) return 'Усі голоси вдома. Іди до великого Дерева'; return `Прислухайся: хто кличе? Голосів удома: ${F.voices} з 3`; };
const persist = () => Save.storeForest(F.state(P.safe));
/** saved — збережений ліс; atGate — щойно прийшли з долини, тож стаємо біля брами. */
function reset(saved = null, atGate = true) {
  P = createPlayer(W); const at = !atGate && saved?.pos, h = at ? W.groundAt(at[0], at[1]).h : NaN; if (Number.isFinite(h)) { Object.assign(P, { x: at[0], y: h, z: at[1], safe: { x: at[0], y: h, z: at[1] } }); P.yaw = Math.atan2(-P.x, -P.z); } P.maxBeats = P.beats = 1; F = createForest(saved); told = new Set(); later.length = 0; aim = null; ended = -1; dawn = 0.76; rest.forEach((r, i) => { r.r = r.to = F.E[i].state === 'done' ? (i === 3 ? 90 : 26) : 0; r.wave = 0; U.uRest.value[i].set(W.GLADES[i].x, W.GLADES[i].z, 0, r.r); }); if (F.next < 0) dawn = 1; prev = { x: P.x, y: P.y, z: P.z }; rig.yaw = P.yaw; rig.pitch = 0.2; rig.cut = true; }
const stump = (g, k) => view.stumps.find((s) => s.g === g && s.k === k), bell = (note, g = 0.2, d = 2.2) => { A.bell(note, g, 0, d); A.bell(note + 12, g * 0.3, 0.02, d); };
const VOICE = [(m, g) => { A.bell(m + 12, g, 0, 0.7); A.bell(m + 24, g * 0.35, 0.05, 0.4); }, (m, g) => { A.bell(m, g, 0, 1.2); A.bell(m - 12, g * 0.6, 0, 0.3); }, (m, g) => { A.spirit(m); A.bell(m, g * 0.6, 0, 2.4); }, (m, g) => { A.bell(m - 12, g, 0, 3); A.bell(m, g * 0.8, 0.02, 3); }];
/** Подія лісу → звук і видимий знак: усе, що чути, також видно. */
function react(e) {
  const G = W.GLADES[e.g], s = W.SINGERS[e.g], h = hear(P, rig.yaw, s);
  if (e.kind === 'call') { A.from(h.pan, () => VOICE[e.g](G.notes[G.song[0]], h.gain)); after(0.45, () => A.from(h.pan, () => VOICE[e.g](G.notes[G.song[1]], h.gain * 0.85))); view.ring(s.x, s.y, s.z, '#fff3c4', 14); view.hop(e.g); }
  if (e.kind === 'sing') { const n = G.notes[e.note]; once('g' + e.g, HELLO[e.g], 7); A.from(h.pan * 0.6, () => VOICE[e.g](n, 0.2)); view.hop(e.g); view.ring(s.x, s.y, s.z, e.lit ? NOTE[n] : '#fff3c4', 5); if (e.lit) { const q = stump(e.g, e.note); view.flash(q, 0.75); aim = { x: q.x, y: q.y + 1.1, z: q.z, t: 0.7 }; } }
  if (e.how === 'ok' || e.how === 'done' || e.kind === 'miss') persist();
  if (e.kind === 'miss') { A.miss(view.stumps[e.at].note); once('miss', 'Це інша нота. Послухай ще раз, поспішати нікуди.', 4); }
  if (e.kind === 'press') {
    const q = view.stumps[e.at]; view.flash(q, 1); view.ring(q.x, q.y + 0.4, q.z, NOTE[q.note], 2.6); bell(q.note, e.how === 'free' ? 0.12 : 0.24); if (e.how === 'ok' || e.how === 'done') view.hop(e.g);
    if (e.how === 'done') { rest[e.g].to = e.g === 3 ? 90 : 26; rest[e.g].wave = 1; A.sfx.bloom(G.notes); say(THANKS[e.g], 5); G.song.forEach((k, i) => after(1.2 + i * 0.3, () => { const u = stump(e.g, k); view.flash(u, 1); bell(u.note, 0.14); })); if (e.g === 3) ended = 9; }
  }
}
/** Ожилі дерева відгукуються, коли повз них пробігають. */
const rung = new Map();
function chime(dt) { for (const [k, v] of rung) if (v > dt) rung.set(k, v - dt); else rung.delete(k); if (Math.hypot(P.vx, P.vz) < 2) return; for (const q of W.TREES) { if (rung.has(q) || F.E[q.g].state !== 'done' || Math.hypot(q.x - P.x, q.z - P.z) > 2.6 || P.y > q.y + 4) continue; rung.set(q, 3); view.shake(q); const N = W.GLADES[q.g].notes; A.from(hear(P, rig.yaw, q).pan, () => VOICE[q.g](N[(q.k + W.TREES.indexOf(q)) % N.length], 0.1)); } }
const I = createInput(canvas, { playing: () => on, escape: () => (on ? pause(true) : pause(false)), act() {}, note() {}, mute: () => mute() });
function sim() {
  t += STEP; I.read(); if (sim.fake) Object.assign(I, sim.fake); const fw = -I.my, rt = I.mx, sy = Math.sin(rig.yaw), cy = Math.cos(rig.yaw), drive = sim.drive?.(P);
  for (const e of stepPlayer(P, drive ?? { x: sy * fw - cy * rt, z: cy * fw + sy * rt, jump: I.jump, hold: I.hold, sprint: I.sprint, dive: I.dive }, STEP, 0, W)) { A.sfx[e]?.(); if (e === 'land') { A.landing(P.surf, P.landV); rig.land(P.landV); } if (e === 'caught') { rig.yaw = P.yaw; rig.cut = true; } }
  for (const e of F.step(P, STEP, W.STUMPS)) react(e); chime(STEP); for (let i = later.length - 1; i >= 0; i--) if (later[i].t <= t) later.splice(i, 1)[0].f();
  rest.forEach((r, i) => { if (r.r < r.to) r.r = Math.min(r.to, r.r + r.to / (i === 3 ? 8 : 4) * STEP); r.wave = W.lerp(r.wave, r.r < r.to ? 1 : 0, 0.03); U.uRest.value[i].z = r.wave; U.uRest.value[i].w = r.r; }); dawn = lerp(dawn, F.next < 0 ? 1 : 0.76 + F.voices * 0.06, 0.006);
  saveT += STEP; if (saveT > 8) { saveT = 0; persist(); } if (!leaving && W.inGate(W.GATE, P)) home();
  sayT -= STEP; if (sayT <= 0) $('say').className = ''; const g = goal(); if ($('goal').textContent !== g) $('goal').textContent = g; if (ended > 0) { ended -= STEP; if (ended <= 0) pause(true, true); }
  if (aim) { aim.t -= STEP; if (aim.t <= 0) aim = null; } const k = aim ? 9 : 4, near = F.next >= 0 ? W.SINGERS[F.next] : null, a = near ? Math.atan2(near.x - P.x, near.z - P.z) : P.yaw + 0.8, T = aim ?? { x: P.x + Math.sin(rig.yaw + 0.9) * 1.6, y: P.y + 1.7 + Math.sin(t * 2.2) * 0.15, z: P.z + Math.cos(rig.yaw + 0.9) * 1.6 };
  for (const c of ['x', 'y', 'z']) spark.position[c] = Math.abs(T[c] - spark.position[c]) > 25 ? T[c] : W.lerp(spark.position[c], T[c], 1 - Math.exp(-k * STEP)); spark.rotation.y = a;
}
const R = {};
function draw(dt, k = 1) {
  Object.assign(R, P); if (Math.hypot(P.x - prev.x, P.z - prev.z) < 3) for (const c of ['x', 'y', 'z']) R[c] = lerp(prev[c], P[c], k); U.uTime.value = t; U.uDawn.value = dawn; U.uPlayer.value.set(R.x, R.y, R.z);
  rig.follow(dt, R, { input: I, duet: null, wake: 0, focus: null }); rig.apply(dt, fov, false); U.uCam.value.copy(cam.position); const n = bunny.update(R, dt, { play: false, sleep: 0, look: spark.position }); contact.userData.update(R, bunny.st.wing); gate.draw(t, dt, true); if (n && P.grounded && on) A.step(P.surf, clamp(Math.hypot(P.vx, P.vz) / 8, 0.3, 1.2));
  view.draw(F, cam, t, dt); light.update(dawn, t, R, false, 0); const sp = Math.hypot(P.vx, P.vz), listening = F.E.some((e) => e.state === 'sing' || e.state === 'wait'); if (on) A.tick(F.voices / 4 + (F.next < 0 ? 0.25 : 0), clamp(sp / 30), listening, P.gliding ? 0.4 : 0, 0);
  gl.shadowMap.autoUpdate = Q.shadowEvery === 1 || rig.cut || (draw.n = (draw.n || 0) + 1) % Q.shadowEvery === 0; cam.updateMatrixWorld(); post.render(scene, cam);
}
/** Додому крізь браму. */
function home() { if (leaving) return; leaving = true; persist(); $('veil').className = 'on'; [81, 74, 69, 62].forEach((m, k) => A.bell(m, 0.14, k * 0.16, 3)); setTimeout(() => { home.to = 'index.html?from=forest'; if (!home.hold) location.href = home.to; }, 1100); }
addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); }); addEventListener('pagehide', () => { if (started) persist(); });
let started = false, sure = false;
function pause(v, end = false) { if (v && started) persist(); sure = false; $('again').textContent = 'Почати знову'; on = !v; I.clear(); A.pause(v); $('pause').hidden = !v; $('goal').hidden = $('menu').hidden = $('jump').hidden = v; if (!v) { canvas.focus(); return; } $('pT').textContent = end ? 'Ліс співає' : 'Перепочинок'; $('pP').textContent = end ? 'Усі голоси вдома. Нижче — для дорослого, який спостерігав.' : ''; $('rep').innerHTML = F.report().map((r) => `<tr><td>${r.name}${r.done ? ' ✓' : ''}</td><td>${r.sec}</td><td>${r.misses}</td><td>${r.plays}</td></tr>`).join(''); $('back').focus(); }
const label = () => { $('mute').textContent = muted ? 'Увімкнути звук' : 'Вимкнути звук'; }; label();
function mute() { muted = !muted; A.mute(muted); label(); const s = Save.load(); s.mute = muted; Save.store(s); }
$('go').onclick = () => { $('intro').hidden = true; started = true; A.start(muted); pause(false); $('veil').className = ''; if (F.next < 0) say('Ліс пам\'ятає твою пісню.', 5); else if (F.E.some((e) => e.k)) say('Ліс пам\'ятає тебе. Знайдені ноти нікуди не поділися.', 6); else once('go', 'Тихо… Хтось кличе. Йди туди, звідки чути голос.', 7); }; $('menu').onclick = () => pause(true); $('back').onclick = () => pause(false); $('again').onclick = () => { if (!sure) { sure = true; $('again').textContent = 'Справді забути ліс?'; return; } reset(Save.wipeForest()); persist(); pause(false); }; $('home').onclick = () => { pause(false); home(); }; $('mute').onclick = mute; addEventListener('visibilitychange', () => { if (document.hidden && on) pause(true); });
{ const s = Save.loadForest(); s.visits++; reset(s, from || !s.visits); } if (from) history.replaceState(null, '', location.pathname); gate.open.value = 1; view.beam.visible = true; for (const s of view.stumps) s.h.visible = true; draw(0.001); await new Promise((r) => setTimeout(r)); $('go').disabled = false; $('go').textContent = F.E.some((e) => e.k) ? 'Повернутися' : 'Почати'; soundUi(); if (from) $('go').click();
let last = performance.now(); function frame(now) { requestAnimationFrame(frame); const dt = Math.min((now - last) / 1000, 0.1); last = now; frame.ms = lerp(frame.ms ?? 16, dt * 1000, 0.05); if (frame.hold || (!on && $('intro').hidden)) return; if (on) { acc += dt; while (acc >= STEP) { prev = { x: P.x, y: P.y, z: P.z }; sim(); acc -= STEP; } } draw(Math.max(dt, 0.001), acc / STEP); } requestAnimationFrame(frame);
window.__lumi = { W, view, home, gate, rig, get P() { return P; }, get F() { return F; }, get on() { return on; }, get ms() { return frame.ms; }, level, hold: (v) => { frame.hold = v; }, drive: (f) => { sim.drive = f; }, run: (s, live = false) => { for (let i = 0; i < s * 60 && on; i++) { prev = { x: P.x, y: P.y, z: P.z }; sim(); if (live && i % 6 === 0) draw(0.1); } }, draw: (n = 30) => { for (let i = 0; i < n; i++) draw(0.05); }, gl };
