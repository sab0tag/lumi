// Гра на контрольній ділянці: керування, камера, реакції світу на героя. Рух, політ і камера — ті самі модулі, що й у грі.
import * as THREE from 'three';
import { U, shader, haloTex } from './gfx.js';
import * as W from './slice-world.js';
import { createPlayer, stepPlayer } from './player.js';
import { CameraRig } from './camera.js';
import { Trail, Butterflies, Bushes, contactShadow } from './environment.js';
import { createInput, MoveLog } from './input.js';
import * as A from './audio.js';
const { clamp, lerp, smooth } = W, STEP = 1 / 60, DUST = { grass: ['#b9cf86', 5], path: ['#d8b98a', 9], sand: ['#ead9a8', 10], rock: ['#cfc9d6', 5], water: ['#d9f6ff', 6] };

/** Іскри, пил, бризки, пелюстки: один набір точок, найстаріші замінюються новими. */
class Sparks {
  constructor(scene, n = 260) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3).fill(-999); this.c = new Float32Array(n * 4); this.v = Array.from({ length: n }, () => ({ l: 0 })); this.live = 0;
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('c', new THREE.BufferAttribute(this.c, 4));
    const m = this.m = new THREE.Points(g, shader({ uniforms: { uM: { value: haloTex } }, vertexShader: 'attribute vec4 c;varying vec4 k;void main(){k=c;vec4 m=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(48.,(60.+90.*c.a)/max(-m.z,.4));}', fragmentShader: 'uniform sampler2D uM;varying vec4 k;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(k.rgb,k.a*(smoothstep(.5,.3,d)*.55+texture2D(uM,gl_PointCoord).a*.5));}' })); m.frustumCulled = false; scene.add(m);
  }
  burst(x, y, z, n, color, sp = 2, g = -1, life = 1, wide = 0) { const q = new THREE.Color(color); for (let j = 0; j < n; j++) { const k = this.i++ % this.n, a = Math.random() * 6.283, u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u), s = sp * (0.4 + Math.random() * 0.6); this.p.set([x + Math.cos(a) * wide * Math.random(), y, z + Math.sin(a) * wide * Math.random()], k * 3); this.c.set([q.r, q.g, q.b, 1], k * 4); this.v[k] = { x: Math.cos(a) * r * s, y: Math.abs(u) * s, z: Math.sin(a) * r * s, g, l: life * (0.6 + Math.random() * 0.6), m: life }; } this.live = 3; }
  update(dt) { if (this.live <= 0) return; this.live -= dt; for (let k = 0; k < this.n; k++) { const v = this.v[k]; if (v.l <= 0) continue; v.l -= dt; if (v.l <= 0) { this.p[k * 3 + 1] = -999; continue; } v.y += v.g * dt; this.p[k * 3] += v.x * dt; this.p[k * 3 + 1] += v.y * dt; this.p[k * 3 + 2] += v.z * dt; this.c[k * 4 + 3] = clamp(v.l / v.m * 1.4); this.live = Math.max(this.live, 0.1); } this.g.attributes.position.needsUpdate = this.g.attributes.c.needsUpdate = true; }
}
/** Висхідний потік видно здалеку: стовп пелюсток, що кружляють угору. */
function drafts(scene) {
  const n = 70, o = [], b = []; for (const u of W.UPDRAFTS) for (let i = 0; i < n; i++) { o.push(Math.random(), Math.random() * 6.283, 0.35 + Math.random() * 0.6, Math.random()); b.push(u.x, u.y0, u.z, u.top - u.y0, u.r); }
  const g = new THREE.BufferGeometry(), ib = new THREE.InterleavedBuffer(new Float32Array(b), 5); g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0)); g.setAttribute('hr', new THREE.InterleavedBufferAttribute(ib, 2, 3)); g.setAttribute('o', new THREE.Float32BufferAttribute(o, 4));
  const m = new THREE.Points(g, shader({ vertexShader: 'attribute vec2 hr;attribute vec4 o;uniform float uTime;varying float k,a;void main(){k=o.w;float h=fract(o.x+uTime*(.05+.05*o.w));float t=o.y+uTime*(.7+o.z)+h*5.;vec3 p=position+vec3(cos(t)*hr.y*o.z,h*hr.x,sin(t)*hr.y*o.z);a=smoothstep(0.,.08,h)*smoothstep(1.,.75,h);vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=clamp(95./-m.z*(.7+k*.6),2.,30.);}', fragmentShader: 'varying float k,a;void main(){vec2 q=gl_PointCoord-.5;float c=cos(k*9.),s=sin(k*9.);q=mat2(c,s,-s,c)*q;gl_FragColor=vec4(mix(vec3(1.,.66,.82),vec3(1.,.93,.72),step(.6,k)),a*.8*smoothstep(.5,.4,length(q*vec2(1.,2.))));}' })); m.frustumCulled = false; scene.add(m); return m;
}

export function createPlay({ scene, cam, bunny, pool, canvas, calm }) {
  const P = createPlayer(W); P.maxBeats = P.beats = 2; const trail = new Trail(), bushes = new Bushes(W), flies = new Butterflies(14, W), contact = contactShadow(W), sparks = new Sparks(scene), column = drafts(scene), rig = new CameraRig(cam, calm, W), R = { ...P }, tree = W.TREES[0];
  scene.add(flies.m, contact); let on = false, acc = 0, wet = 0, t = 0, mood = 'calm', moodT = 0, atTree = false, rustled = 0, prev = { x: P.x, y: P.y, z: P.z };
  const moves = new MoveLog(), I = createInput(canvas, { playing: () => on, escape: () => api.escape?.(), act() {}, note: (n) => { if (on) { A.bell([62, 66, 69][n], 0.2); sparks.burst(P.x, P.y + 1.4, P.z, 6, '#ffe2a0', 1.4, 0.6); } }, mute() {} });
  const feel = (m, s) => { mood = m; moodT = s; };
  function event(e) {
    A.sfx[e]?.(); const [c, n] = DUST[P.surf] ?? DUST.grass;
    if (e === 'flap') { sparks.burst(P.x, P.y + 0.6, P.z, 18, '#ffe2a0', 3, -2); feel('joy', 1.2); }
    if (e === 'jump') { sparks.burst(P.x, P.y + 0.1, P.z, n, c, 1.5, -3, 0.5); trail.stamp(P.x, P.z, 0.8, 1); }
    if (e === 'land') { const k = clamp(P.landV / 12, 0.4, 1.7); A.landing(P.surf, P.landV); sparks.burst(P.x, P.y + 0.08, P.z, Math.round(n * 2 * k), c, 2 * k, -3.5, 0.7); trail.stamp(P.x, P.z, 0.7 + 0.75 * k, 1); rig.land(P.landV); feel('joy', 1.6); }
    if (e === 'splash') { sparks.burst(P.x, P.y + 0.6, P.z, 30, '#d9f6ff', 4, -8, 0.9); pool.ripple(P.x, P.z, 1.3); rig.land(P.landV * 0.6); feel('wonder', 1.2); }
  }
  /** Реакції світу; працюють і тоді, коли герой лише позує для знімка. */
  function react(dt, p) {
    const sp = Math.hypot(p.vx, p.vz), above = p.above ?? 0; if (p.grounded && !p.swimming) trail.stamp(p.x, p.z, 0.62, sp > 1 ? 0.95 : 0.8, p.vx, p.vz); else if (p.gliding && above < 3) trail.stamp(p.x, p.z, 1.7, 0.6 * (1 - above / 3), p.vx, p.vz); trail.update(dt);
    const r = bushes.update(dt, p); rustled -= dt; if (r > 0.3 && rustled < 0) { rustled = 0.35; A.rustle(r); const b = W.BUSHES.find((q) => Math.hypot(q.x - p.x, q.z - p.z) < q.s * 1.05); if (b) sparks.burst(b.x, b.y + b.s, b.z, 6, ['#a9bd52', '#f3b9d2', '#dccbff'][b.c], 1.6, -2.2, 1.1, b.s * 0.6); }
    wet -= dt; const skim = p.gliding && p.y - W.POND.now < 1.7 && p.y > W.POND.now; if (on && wet < 0 && W.pondD(p.x, p.z) < 0.4 && (p.swimming || skim)) { wet = sp > 1 ? 0.24 : 0.9; pool.ripple(p.x, p.z, skim ? 0.5 : sp > 1 ? 0.62 : 0.3); if (skim) sparks.burst(p.x, W.POND.now + 0.1, p.z, 3, '#d9f6ff', 1.6, -4, 0.5); }
    flies.update(dt, p, () => 1); sparks.update(dt); contact.userData.update(p, bunny.st.wing);
    const near = Math.hypot(p.x - tree.x, p.z - tree.z) < 3.4 * tree.s && p.y < tree.y + 7; if (near && !atTree && on) { [62, 69, 74].forEach((m, i) => A.bell(m, 0.1, i * 0.16, 3)); sparks.burst(tree.x, tree.y + 3.6 * tree.s, tree.z, 46, '#ffe79a', 0.9, -0.55, 3.2, 3 * tree.s); feel('wonder', 3); } atTree = near;
  }
  function step(dt) {
    I.read(); const d = api.drive?.(P, t), fw = -I.my, rt = I.mx, sy = Math.sin(rig.yaw), cy = Math.cos(rig.yaw);
    const ev = stepPlayer(P, d ?? { x: sy * fw - cy * rt, z: cy * fw + sy * rt, jump: I.jump, hold: I.hold, sprint: I.sprint, dive: I.dive }, dt, 3, W); moves.step(P, ev, dt); for (const e of ev) event(e);
  }
  const api = {
    P, rig, sparks, hide: [flies.m, contact, sparks.m, column], drive: null, escape: null, get on() { return on; }, get mood() { return on ? (moodT > 0 ? mood : P.swimming || P.inDraft ? 'wonder' : P.gliding ? (P.diving ? 'focus' : 'joy') : 'calm') : null; },
    start() { on = true; rig.cut = true; rig.yaw = P.yaw; I.clear(); A.start(false); A.pause(false); }, stop() { on = false; I.clear(); A.pause(true); },
    reset(at = W.SPAWN) { Object.assign(P, createPlayer(W), { x: at.x, z: at.z, y: at.y ?? W.groundAt(at.x, at.z).h, maxBeats: 2, beats: 2 }, at.set); prev = { x: P.x, y: P.y, z: P.z }; rig.cut = true; rig.yaw = P.yaw; acc = 0; t = 0; },
    react, pause: A.pause, moves: () => moves.report(I),
    /** Один кадр гри. Фізика крокує по 1/60 с, малюємо між кроками. */
    frame(dt, fov) {
      t += dt; moodT -= dt; acc = Math.min(acc + dt, 0.1); while (acc >= STEP - 1e-6) { prev = { x: P.x, y: P.y, z: P.z }; step(STEP); acc -= STEP; }
      const k = acc / STEP; Object.assign(R, P); if (Math.hypot(P.x - prev.x, P.y - prev.y, P.z - prev.z) < 3) for (const a of ['x', 'y', 'z']) R[a] = lerp(prev[a], P[a], k);
      U.uPlayer.value.set(R.x, R.y, R.z); rig.follow(dt, R, { input: I, duet: null, wake: 0, focus: null }); rig.apply(dt, fov, false); react(dt, R);
      const n = bunny.update(R, dt, { play: false, sleep: 0, look: null, mood: api.mood }), sp = Math.hypot(P.vx, P.vz); if (n && P.grounded) { A.step(P.surf, clamp(sp / 8, 0.3, 1.2)); if (sp > 4 && P.surf !== 'grass') sparks.burst(P.x, P.y + 0.06, P.z, 2, (DUST[P.surf] ?? DUST.grass)[0], 0.8, -1.5, 0.5); }
      A.tick(0.8, clamp(sp / 20), false, P.gliding ? clamp(sp / 18) : 0, smooth(16, 6, Math.hypot(P.x - W.POND.x, P.z - W.POND.z)));
    },
  };
  return api;
}
/** Маршрути для відео й заміру: повертають ввід замість гравця. */
const go = (p, [x, z], o = {}) => { const d = Math.hypot(x - p.x, z - p.z) || 1; return { x: (x - p.x) / d, z: (z - p.z) / d, jump: false, hold: false, sprint: false, ...o }; };
export const ROUTES = {
  /** Стежкою до озера, крізь квіти, у воду й назад на берег. */
  run: () => { const L = [[0.6, 8], [-1.4, 2], [-3.4, 3.2], [-6.2, 3.4], [-3.0, -1.0], [2.2, 0.6], [4.4, -7.5], [9.5, -6.5], [11.0, 2.0], [3.4, 1.4], [0.6, 8]]; let i = 0; return (p) => { if (Math.hypot(L[i][0] - p.x, L[i][1] - p.z) < 1.1) i = (i + 1) % L.length; return go(p, L[i], { sprint: true }); }; },
  /** Взаємодія зблизька: Велике дерево, кущ, квіти, ліхтар, вода. */
  touch: () => { const L = [[-7.2, 4.4], [-6.6, 3.1], [-4.2, 3.6], [-0.4, 0.6], [0.8, -1.4], [3.0, -4.6], [6.4, -5.4], [8.6, -6.6]]; let i = 0; return (p) => { if (i < L.length - 1 && Math.hypot(L[i][0] - p.x, L[i][1] - p.z) < 0.7) i++; const q = go(p, L[i]); q.x *= 0.55; q.z *= 0.55; return q; }; },
  /** Стрибок у потік, набір висоти, переліт до острова. */
  fly: () => { const u = W.UPDRAFTS[0]; let up = true; return (p, t) => { if (up && p.y > u.top - 5) up = false; const d = Math.hypot(W.HERE.x - p.x, W.HERE.z - p.z); return up ? go(p, [u.x, u.z], { hold: true, jump: t < 0.03 }) : go(p, [W.HERE.x + 5.5, W.HERE.z + 5], { hold: d > 8 }); }; },
  /** Коло над озером і луками: найважчий для відеокарти політ. */
  loop: () => (p, t) => { const a = t * 0.42; return go(p, [Math.cos(a) * 15, Math.sin(a) * 15 - 3], { hold: true, jump: p.above < 4 && Math.floor(t * 2) !== Math.floor((t - STEP) * 2) }); },
};
