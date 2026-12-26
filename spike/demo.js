// Ізольована демосцена: та сама графіка й рух, що в грі, та перемикачі технологій. Гра цього файлу не бачить.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as W from '../web/js/world.js';
import { createPlayer, stepPlayer } from '../web/js/player.js';
import { U, LOOK, mat, halo, shader } from '../web/js/gfx.js';
import { buildScenery } from '../web/js/scenery.js';
import { cullSectors, lodScale, refreshSets, foliageQuality } from '../web/js/nature.js';
import { Trail, Bushes, contactShadow } from '../web/js/environment.js';
import { Post } from '../web/js/post.js';
import { Lighting } from '../web/js/lighting.js';
import { CameraRig } from '../web/js/camera.js';
import { PROFILES, guess } from '../web/js/quality.js';
import { createBunny } from '../web/js/bunny.js';
import { SHROOM, C, props, hull } from './world.mjs';
import * as PH from './physics.mjs';
const { damp, clamp, lerp } = W, $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search), now = () => performance.now(), touch = matchMedia('(pointer:coarse)').matches;
const opt = { models: Q.get('models') === 'raw' ? 'raw' : 'packed', phys: Q.get('phys') ?? 'jolt', fx: Q.get('fx') ?? 'own', n: +(Q.get('n') ?? 30), q: Q.get('q'), auto: Q.has('auto') || touch };
const T = {}; // виміряні тривалості, мс

// ---------- моделі: як у грі або стиснуті gltfpack ----------
async function models(packed) {
  const L = new GLTFLoader(), out = { geo: {} }, t0 = now(); let net = 0, bytes = 0; if (packed) { const { MeshoptDecoder } = await import('./node_modules/meshoptimizer/meshopt_decoder.mjs'); await MeshoptDecoder.ready; L.setMeshoptDecoder(MeshoptDecoder); }
  const files = await Promise.all(['bunny', 'nature', 'tree', 'house'].map(async (f) => { const r = await fetch(packed ? `out/${f}-cc.glb` : `../assets-src/${f}.glb`); if (!r.ok) throw new Error(`Немає моделі ${f}: спершу запусти npm run assets`); const b = await r.arrayBuffer(); bytes += b.byteLength; return [f, b]; })); net = now() - t0; const t1 = now();
  for (const [f, b] of files) { const g = await L.parseAsync(b, ''); if (f === 'bunny') { g.scene.traverse((o) => { const a = o.geometry?.attributes; if (a && !a.color) o.geometry.setAttribute('color', a._c); }); out.bunny = g; continue; } g.scene.updateMatrixWorld(true);
    g.scene.traverse((o) => { if (!o.isMesh) return; const a = o.geometry.attributes, c = a.color ?? a._c, n = a.position.count, p = new Float32Array(n * 3), v = new THREE.Vector3(), k = new Uint8Array(n * 4), m = new THREE.Matrix4(); if (packed) m.copy(o.matrixWorld); else m.makeScale(o.scale.x, o.scale.x, o.scale.x);
      for (let i = 0; i < n; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(m).toArray(p, i * 3); for (let j = 0; j < 3; j++) k[i * 4 + j] = c.getComponent(i, j) * 255; } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(p, 3)); q.setAttribute('normal', a.normal); q.setAttribute('color', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(k, 4), 3, 0, true)); q.setIndex(o.geometry.index); out.geo[packed && o.parent.name ? o.parent.name : o.name] = q; }); }
  T.net = net; T.parse = now() - t1; T.bytes = bytes; return out;
}
W.MUSHROOMS.push(SHROOM); W.SOLIDS.push({ x: SHROOM.x, z: SHROOM.z, r: SHROOM.r * 0.24, y0: -9, top: SHROOM.y - 0.6 });
const M = await models(opt.models === 'packed'), canvas = $('view'), gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.info.autoReset = false;
const ctx = gl.getContext(), dbg = ctx.getExtension('WEBGL_debug_renderer_info'), gpu = dbg ? String(ctx.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, 0.12, 900), post = new Post(gl), light = new Lighting(scene, post), rig = new CameraRig(cam, matchMedia('(prefers-reduced-motion: reduce)').matches);
let t1 = now(); const world = buildScenery(scene, M.geo), bunny = createBunny(M.bunny), contact = contactShadow(), trail = new Trail(), bushes = new Bushes(); scene.add(bunny.root, bunny.cape, contact); T.scene = now() - t1;
let level = PROFILES[opt.q] ? opt.q : guess(gpu, touch);
function resize() { const q = PROFILES[level], w = innerWidth, h = innerHeight; gl.setPixelRatio(q.dpr * (Q.has('auto') ? 1 : Math.min(devicePixelRatio || 1, 1.5) > 1 ? 1 : 1)); gl.setSize(w, h, false); post.configure(q, gl.domElement.width, gl.domElement.height); cam.aspect = w / h; cam.updateProjectionMatrix(); }
function quality(l) { level = l; const q = PROFILES[l]; if (LOOK.lite !== !!q.lite) { LOOK.lite = !!q.lite; scene.traverse((o) => { if (o.isMesh) o.material.needsUpdate = true; }); } light.size(q.shadow); lodScale(q.detail); refreshSets(); foliageQuality(q); world.grass.setDensity(q.grass); bunny.furLayers = q.fur; world.dust.geometry.setDrawRange(0, Math.round(420 * q.motes)); resize(); }

// ---------- рухомі предмети: горіхи, скриньки, камінці ----------
const MAX = 500, dummy = new THREE.Object3D(), body = {}; const shape = (g, color, rough) => { const m = new THREE.InstancedMesh(g, mat({ std: true, vc: false, color, rough, detail: 'rock' }), MAX); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; scene.add(m); return m; };
const { ConvexGeometry } = await import('three/addons/geometries/ConvexGeometry.js'), hp = hull(1, 0.8, 1), KIND = { ball: shape(new THREE.IcosahedronGeometry(1, 3), '#b87a3e', 0.5), box: shape(new THREE.BoxGeometry(2, 2, 2), '#a5794c', 0.85), hull: shape(new ConvexGeometry(Array.from({ length: 26 }, (_, i) => new THREE.Vector3(hp[i * 3], hp[i * 3 + 1], hp[i * 3 + 2]))), '#8f8aa3', 0.9) };
let list = [], phys = null, busy = false, epoch = 0;
async function setPhys(name, n = opt.n) {
  const id = ++epoch; busy = true; opt.phys = name; opt.n = n; const L = props(n, n > 200 ? 30 : 18, 1).map((p) => ({ ...p, seed: 1, ccd: true })), s = now(); let e;
  if (name === 'own') e = PH.own(L, W); else if (name === 'rapier') e = await PH.rapier(L, async () => (await import('rapier')).default); else e = await PH.jolt(L, async () => (await import('jolt')).default, { locateFile: () => new URL('node_modules/jolt-physics/dist/jolt-physics.wasm.wasm', location.href).href });
  if (id !== epoch) return; T.engine = now() - s; list = L; phys = e; busy = false; ui();
}
function drawProps() { for (const k in KIND) KIND[k].count = 0; if (!phys) return; list.forEach((p, i) => { phys.get(i, body); const m = KIND[p.kind]; dummy.position.set(body.x, body.y, body.z); dummy.quaternion.set(body.qx, body.qy, body.qz, body.qw); dummy.scale.setScalar(p.r); dummy.updateMatrix(); m.setMatrixAt(m.count++, dummy.matrix); }); for (const k in KIND) KIND[k].instanceMatrix.needsUpdate = true; }

// ---------- магія каменя: своя на шейдерах або Effekseer ----------
const S0 = W.STONES[0], stone = world.stones[0], uK = { value: 9 }, own = new THREE.Group(); own.position.set(S0.x, S0.y, S0.z); scene.add(own); own.visible = false;
{ const add = (g, vs, fs, P = THREE.Mesh) => { const m = new P(g, shader({ side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uK }, vertexShader: vs, fragmentShader: fs })); m.frustumCulled = false; own.add(m); };
  const g = new THREE.PlaneGeometry(26, 26, 40, 40).rotateX(-Math.PI / 2), a = g.attributes.position; for (let i = 0; i < a.count; i++) a.setY(i, W.groundAt(S0.x + a.getX(i), S0.z + a.getZ(i), 6).h - S0.y + 0.14); // кола лягають на рельєф
  add(g, 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', `uniform float uK;varying vec3 p;void main(){float r=length(p.xz),a=atan(p.z,p.x),v=0.;for(int i=0;i<3;i++){float k=uK-float(i)*.42,R=13.*(1.-exp(-k*1.25)),w=.16+.05*R;if(k>0.)v+=smoothstep(w,0.,abs(r-R))*exp(-k*1.1)*(.75+.25*sin(a*12.+R*2.));}float s=smoothstep(.09,.0,abs(r-2.4))+smoothstep(.06,0.,abs(r-2.9))+smoothstep(.12,.0,abs(r-2.65))*step(.55,sin(a*18.+uK*2.));v+=s*smoothstep(0.,.5,uK)*smoothstep(3.4,2.2,uK)*.8;gl_FragColor=vec4(vec3(.3,.85,1.4)*v*1.3,1.);}`);
  add(new THREE.CylinderGeometry(1.35, 1.7, 9, 40, 1, true).translate(0, 4.4, 0), 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', `uniform float uK;varying vec2 u;float h(float n){return fract(sin(n*91.7)*4375.5);}void main(){float x=u.x*26.,c=floor(x),f=abs(fract(x)-.5)*2.,s=fract(u.y*.8-uK*(.7+h(c)*.6)+h(c+3.));float v=smoothstep(1.,0.,f)*smoothstep(0.,.4,s)*smoothstep(1.,.6,s)*step(.3,h(c+9.))+.16;gl_FragColor=vec4(vec3(.35,.9,1.35)*v*smoothstep(1.,.25,u.y)*smoothstep(0.,.35,uK)*smoothstep(3.2,1.6,uK),1.);}`);
  const n = 260, q = new THREE.BufferGeometry(), s = new Float32Array(n * 3); for (let i = 0; i < n; i++) s.set([Math.random(), Math.random(), Math.random()], i * 3); q.setAttribute('position', new THREE.BufferAttribute(s, 3));
  add(q, 'uniform float uK;varying float a;void main(){vec3 s=position;float k=uK-s.x*.9,l=1.3+s.y*1.3,t=clamp(k/l,0.,1.),A=s.z*6.283+k*(1.2+s.y),R=mix(.9,2.4+s.x*4.5,sqrt(t));vec4 m=modelViewMatrix*vec4(cos(A)*R,.4+t*(2.+s.y*5.)-t*t*1.5,sin(A)*R,1.);a=k>0.&&k<l?sin(t*3.14):0.;gl_Position=projectionMatrix*m;gl_PointSize=a*(90.+110.*s.y)/-m.z;}', 'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(mix(vec3(.3,.8,1.5),vec3(1.6,1.6,1.3),smoothstep(.2,.0,d))*smoothstep(.5,.0,d)*a,1.);}', THREE.Points); }
let fx = null, showFx = true; const FX = { heal: ['Cure1', 0.55, 0.1], blast: ['Light', 0.5, 1] };
async function setFx(name) {
  opt.fx = name; ui(); if (name !== 'effekseer' || fx) return; const s = now(); await new Promise((ok, no) => { const e = document.createElement('script'); e.src = 'vendor/eff/effekseer.min.js'; e.onload = ok; e.onerror = () => no(new Error('Немає Effekseer: спершу запусти npm run setup')); document.head.append(e); });
  await new Promise((ok, no) => effekseer.initRuntime('vendor/eff/effekseer.wasm', ok, no)); const c = effekseer.createContext(); c.init(ctx, { instanceMaxCount: 4000, squareMaxCount: 8000 }); const E = {}; await Promise.all(Object.entries(FX).map(([k, [f, z]]) => new Promise((ok, no) => { E[k] = c.loadEffect(`vendor/fx/${f}.efkefc`, z, ok, (m, u) => no(new Error(m + ' ' + u))); })));
  gl.resetState(); T.effekseer = now() - s; fx = { c, E, ms: 0, on: 0, fast: true };
}
// Effekseer малює просто в наш HDR-кадр (з тією ж глибиною та згладжуванням) одразу після останнього об'єкта сцени.
const hook = new THREE.Mesh(new THREE.PlaneGeometry(0, 0), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })); hook.frustumCulled = false; hook.renderOrder = 999; scene.add(hook);
hook.onAfterRender = (r, s, c) => { if (!fx || !showFx || fx.on <= 0 || c !== cam || r.getRenderTarget() !== post.main) return; const a = now(); fx.c.setProjectionMatrix(c.projectionMatrix.elements); fx.c.setCameraMatrix(c.matrixWorldInverse.elements); 
  if (fx.fast) { const fb = ctx.getParameter(ctx.FRAMEBUFFER_BINDING), va = ctx.getParameter(ctx.VERTEX_ARRAY_BINDING); fx.c.setRestorationOfStatesFlag(false); ctx.bindVertexArray(null); fx.c.draw(); r.state.reset(); r.state.bindFramebuffer(ctx.FRAMEBUFFER, fb); ctx.viewport(0, 0, post.main.width, post.main.height); ctx.bindVertexArray(va); } // без перепитування стану WebGL: набагато дешевше
  else { fx.c.setRestorationOfStatesFlag(true); fx.c.draw(); } fx.ms = now() - a; };
let sung = -9; const glow = halo(stone.color, 9, 0); glow.position.set(S0.x, S0.y + 1.7, S0.z); scene.add(glow);
/** Камінь співає: світло, ефект і справжній поштовх предметам довкола. */
function sing() {
  sung = t; stone.on = 1; stone.pulse = 1; if (opt.fx === 'effekseer' && fx) { for (const k in FX) fx.c.play(fx.E[k], S0.x, S0.y + FX[k][2], S0.z); fx.on = 6; }
  if (phys) list.forEach((p, i) => { phys.get(i, body); const dx = body.x - S0.x, dz = body.z - S0.z, d = Math.hypot(dx, dz) || 1; if (d < 11) { const k = (1 - d / 11) * 9 + 2; phys.push(i, dx / d * k, k * 0.8, dz / d * k); } });
}

// ---------- керування ----------
const key = {}, inp = { yaw: 0, pitch: 0, zoom: 0, drag: 0 }; let press = false, drag = null;
addEventListener('keydown', (e) => { if (e.target.tagName === 'BUTTON' && (e.code === 'Space' || e.code === 'Enter')) return; if (e.code === 'Space' && !key.Space) press = true; if (!e.repeat) { if (e.code === 'KeyF') sing(); if (e.code === 'KeyR') setPhys(opt.phys); } key[e.code] = true; if (/^(Space|Arrow)/.test(e.code)) e.preventDefault(); if (/^(Key[WASD]|Arrow|Space)/.test(e.code)) opt.auto = false; });
addEventListener('keyup', (e) => { key[e.code] = false; }); addEventListener('blur', () => { for (const k in key) key[k] = false; });
canvas.onpointerdown = (e) => { canvas.focus(); drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); }; canvas.onpointermove = (e) => { if (!drag) return; inp.yaw -= (e.clientX - drag[0]) * 0.005; inp.pitch += (e.clientY - drag[1]) * 0.004; inp.drag = 1.5; drag = [e.clientX, e.clientY]; }; canvas.onpointerup = canvas.onpointercancel = () => { drag = null; }; canvas.addEventListener('wheel', (e) => { inp.zoom += e.deltaY * 0.005; }, { passive: true });
/** Маршрут для вимірів: коло крізь предмети, стрибки на гриб, пісня каменя. */
const WAY = [[-2, 34], [-8, 38], [SHROOM.x + 1, SHROOM.z - 0.5], [-10, 40], [-13, 26], [-7, 29]]; let way = 0, wt = 0;
function pilot(dt) { const [x, z] = WAY[way], dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz); wt += dt; if ((d < 1.1 && P.grounded) || wt > 7) { if (way === 4) sing(); way = (way + 1) % WAY.length; wt = 0; } const jump = P.grounded && ((way === 2 && d < 4.2) || (way === 5 && Math.abs(d - 4) < 0.1)); return { x: dx / (d || 1), z: dz / (d || 1), jump, hold: jump || (P.vy > 0 && way === 2), sprint: false }; }

// ---------- цикл ----------
const P = createPlayer(), R = { ...P }, prev = { x: 0, y: 0, z: 0 }, STEP = 1 / 60; let t = 0, dawn = 0.75, acc = 0, last = 0, pms = 0, cms = 0, fms = 16, frames = 0, rec = null, hold = false, n = 0;
{ const g = W.groundAt(-2, 40).h; Object.assign(P, { x: -2, y: g, z: 40, vx: 0, vy: 0, vz: 0, grounded: true, yaw: Math.PI }); rig.yaw = Math.PI + 0.35; }
for (let i = 0; i < 4; i++) U.uRest.value[i].set([S0.x, W.STONES[1].x, W.STONES[2].x, W.TREE.x][i], [S0.z, W.STONES[1].z, W.STONES[2].z, W.TREE.z][i], 0, i === 3 ? 200 : 0); W.POND.now = W.POND.level; world.water.setLevel(W.POND.now); world.pads.position.y = W.POND.now; SHROOM.sq = 0;
function sim(dt) {
  t += dt; U.uTime.value = t; prev.x = P.x; prev.y = P.y; prev.z = P.z; let I; if (opt.auto) I = pilot(dt); else { const f = (key.KeyW || key.ArrowUp ? 1 : 0) - (key.KeyS || key.ArrowDown ? 1 : 0), r = (key.KeyD || key.ArrowRight ? 1 : 0) - (key.KeyA || key.ArrowLeft ? 1 : 0), s = Math.sin(rig.yaw), c = Math.cos(rig.yaw), l = Math.hypot(f, r) || 1; I = { x: (s * f - c * r) / l, z: (c * f + s * r) / l, jump: press, hold: !!key.Space, sprint: !!key.ShiftLeft }; press = false; }
  for (const e of stepPlayer(P, I, dt, 0)) { if (e === 'bounce') { SHROOM.sq = 1; rig.land(9); } if (e === 'land') { rig.land(P.landV); trail.stamp(P.x, P.z, 1.2, 1); } }
  const a = now(); if (phys) { phys.player(P.x, P.y, P.z, dt); phys.step(dt); } pms = pms * 0.95 + (now() - a) * 0.05; if (rec) rec.p.push(now() - a);
  if (SHROOM.sq > 0) { SHROOM.sq = Math.max(0, SHROOM.sq - dt * 0.95); const m = SHROOM, q = Math.sin(m.sq * 17) * m.sq * m.sq * 0.34; m.mesh.scale.set(m.r * (1 + q * 0.5), m.r * (1 - q), m.r * (1 + q * 0.5)); }
  if (P.grounded) trail.stamp(P.x, P.z, 0.62, 0.9, P.vx, P.vz); trail.update(dt); bushes.update(dt, P);
  const k = t - sung; uK.value = k; own.visible = opt.fx === 'own' && k < 3.8; glow.material.opacity = Math.exp(-k * 1.1) * 0.8; stone.pulse = damp(stone.pulse, 0, 3, dt); stone.light.material.opacity = 0.3 + stone.pulse * 0.5; if (fx?.on > 0) { fx.on -= dt; fx.c.update(dt * 60); }
  stone.orbit.forEach((m, i) => { const q = t * 0.9 + i * 2.09; m.position.set(Math.cos(q) * 1.5, 1.6 + Math.sin(t * 1.3 + i * 2) * 0.35, Math.sin(q) * 1.5); m.rotation.set(t * 0.6 + i, t * 0.8, 0); });
}
const fr = new THREE.Frustum(), fm = new THREE.Matrix4(), pond = new THREE.Sphere(new THREE.Vector3(W.POND.x, W.POND.level, W.POND.z), W.POND.r + 4), hide = [world.grass, world.dust, contact, own, hook, glow];
function view(dt, k = 1) {
  Object.assign(R, P); R.x = lerp(prev.x, P.x, k); R.y = lerp(prev.y, P.y, k); R.z = lerp(prev.z, P.z, k); U.uPlayer.value.set(R.x, R.y, R.z); rig.follow(dt, R, { input: inp, duet: null, wake: 0, focus: null }); rig.apply(dt, innerWidth < innerHeight ? 66 : 50, false); U.uCam.value.copy(cam.position);
  bunny.update(R, dt, { play: false, sleep: 0, look: null }); contact.userData.update(R, bunny.st.wing); drawProps(); light.update(dawn, t, R, false, 0); U.uDawn.value = dawn; const q = PROFILES[level];
  cullSectors(cam.position.x, cam.position.z, q.view, q.detail, Math.atan2(rig.look.x - rig.pos.x, rig.look.z - rig.pos.z), false); gl.info.reset(); n++; gl.shadowMap.autoUpdate = q.shadowEvery === 1 || rig.cut || n % q.shadowEvery === 0; cam.updateMatrixWorld();
  if (q.reflect) { fr.setFromProjectionMatrix(fm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); if (fr.intersectsSphere(pond)) world.water.reflect(gl, scene, cam, q, hide); } if (!showFx) own.visible = false; else if (opt.fx === 'own') own.visible = uK.value < 3.8; post.render(scene, cam);
}
function frame(at) { requestAnimationFrame(frame); const raw = at - last; last = at; if (hold) return; const a = now(), dt = Math.min(raw / 1000, 0.1); acc += dt; while (acc >= STEP) { sim(STEP); acc -= STEP; } view(Math.max(dt, 0.001), acc / STEP); const c = now() - a; cms = cms * 0.93 + c * 0.07; fms = fms * 0.93 + Math.min(raw, 500) * 0.07; if (rec) { rec.f.push(raw); rec.c.push(c); rec.d.push(gl.info.render.calls); rec.t.push(gl.info.render.triangles); if (fx?.on > 0) rec.e.push(fx.ms); } if (++frames % 20 === 0) stats(); }

// ---------- панель ----------
const N = { phys: { own: 'Без рушія', rapier: 'Rapier', jolt: 'Jolt' }, fx: { own: 'Свої шейдери', effekseer: 'Effekseer' }, models: { raw: 'Як у грі', packed: 'gltfpack' }, q: { low: 'Низька', medium: 'Середня', high: 'Висока' }, n: { 30: '30', 150: '150', 500: '500' } }, TITLE = { phys: 'Фізика предметів', n: 'Кількість предметів', fx: 'Магія каменя', models: 'Моделі (перезавантажить сторінку)', q: 'Якість графіки' };
const act = { phys: (v) => setPhys(v), n: (v) => setPhys(opt.phys, +v), fx: (v) => setFx(v), q: (v) => { quality(v); ui(); }, models: (v) => { if (v === opt.models) return; const u = new URLSearchParams({ models: v, phys: opt.phys, fx: opt.fx, n: opt.n, q: level }); location.search = u; } }, fail = (e) => { $('h').textContent = 'Не вдалося: ' + e.message; busy = false; ui(); };
for (const k in N) { const f = document.createElement('fieldset'), l = document.createElement('legend'); l.textContent = TITLE[k]; f.append(l); for (const v in N[k]) { const b = document.createElement('button'); b.textContent = N[k][v]; b.dataset.k = k; b.dataset.v = v; b.onclick = () => Promise.resolve(act[k](v)).catch(fail); f.append(b); } $('sw').append(f); }
{ const f = document.createElement('fieldset'); for (const [s, fn] of [['Пісня каменя', sing], ['Прогулянка сама', () => { opt.auto = !opt.auto; ui(); }]]) { const b = document.createElement('button'); b.textContent = s; b.onclick = fn; if (s[0] === 'П' && s[1] === 'р') b.id = 'auto'; f.append(b); } $('sw').append(f); }
function ui() { const cur = { phys: opt.phys, fx: opt.fx, models: opt.models, q: level, n: opt.n }; for (const b of document.querySelectorAll('#sw button[data-k]')) b.setAttribute('aria-pressed', String(cur[b.dataset.k]) === b.dataset.v); $('auto').setAttribute('aria-pressed', opt.auto); }
function stats() { const i = gl.info.render, r = { 'Кадр': `${fms.toFixed(1)} мс · ${(1000 / fms).toFixed(0)} к/с`, 'Робота процесора за кадр': cms.toFixed(1) + ' мс', 'Крок фізики': pms.toFixed(2) + ' мс', 'Виклики малювання': i.calls, 'Трикутники': (i.triangles / 1000 | 0) + ' тис.', 'Моделі': (T.bytes / 1024 | 0) + ' КБ, розбір ' + T.parse.toFixed(0) + ' мс', 'Старт фізики': busy ? '…' : T.engine?.toFixed(0) + ' мс', ...(T.effekseer ? { 'Старт Effekseer': T.effekseer.toFixed(0) + ' мс' } : {}) }; $('m').replaceChildren(...Object.entries(r).flatMap(([k, v]) => { const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; return [a, b]; })); }
if (innerWidth < 700) $('p').open = false; addEventListener('resize', resize); quality(level); ui(); await setPhys(opt.phys).catch(fail); await setFx(opt.fx).catch(fail); $('load').remove();
requestAnimationFrame((a) => { last = a; frame(a); });
const st = (a) => { const s = a.slice().sort((x, y) => x - y); return s.length ? { avg: +(s.reduce((x, y) => x + y, 0) / s.length).toFixed(2), p50: +s[s.length >> 1].toFixed(2), p95: +s[s.length * 0.95 | 0].toFixed(2) } : null; };
window.__spike = { models, get fx() { return fx; }, ctx, post, cam, gl, S0, T, opt, P, gpu, quality, setPhys, setFx, sing, get body() { return list.map((_, i) => ({ ...phys.get(i, {}) })); }, get level() { return level; },
  async bench(sec) { rec = { f: [], c: [], p: [], d: [], t: [], e: [] }; await new Promise((r) => setTimeout(r, sec * 1000)); const r = rec; rec = null; r.f.shift(); return { frame: st(r.f), cpu: st(r.c), phys: st(r.p), fx: st(r.e), calls: st(r.d)?.p50, tris: st(r.t)?.p50, n: r.f.length }; },
  hold: (v) => { hold = v; }, run: (s) => { for (let i = 0; i < s * 60; i++) { sim(STEP); if (i % 2) bunny.update(P, 1 / 30, { play: false, sleep: 0, look: null }); } }, show: (v) => { showFx = v; }, stepPhys: () => phys.step(STEP), shot: (yaw, pitch, dist, k = 3) => { if (yaw !== undefined) { rig.yaw = yaw; rig.pitch = pitch; rig.dist = dist; } rig.cut = true; for (let i = 0; i < k; i++) view(0.02); }, tp: (x, z) => { Object.assign(P, { x, z, y: W.groundAt(x, z).h, vx: 0, vy: 0, vz: 0, grounded: true }); prev.x = x; prev.y = P.y; prev.z = z; } };
if (Q.has('bench')) import('./bench.js');
