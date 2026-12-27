// Вигляд лісу: природа — зі спільного набору lush.js, тут лише те, що є тільки в цій мапі.
import * as THREE from 'three';
import { U, mat, halo, paint, paintSmooth, merge, limb, xf } from './gfx.js';
import * as W from './forest-world.js';
import { damp } from './world.js';
import { species } from './biome.js';
import * as Lush from './lush.js';
import { createBeast } from './beasts.js';
const C = (c) => new THREE.Color(c);
export const NOTE = { 62: '#6fd3ff', 66: '#ffd45e', 69: '#ff8fc0', 74: '#a6e88a', 78: '#c9a8ff' };
const ball = (r, c, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => paintSmooth(new THREE.SphereGeometry(r, 16, 12).scale(sx, sy, sz).translate(x, y, z), c), cone = (r, h, c, x, y, z, rx = 0, rz = 0) => paint(xf(new THREE.ConeGeometry(r, h, 7), x, y, z, rx, 0, rz), c);
/** Природа лісу: смарагдові дуби, гліцинії біля води, медові просвіти. */
export function wild() {
  const y0 = W.terrainRaw(W.ORGAN.x, W.ORGAN.z), O = [W.ORGAN.x, y0 + 14.2, W.ORGAN.z], puffs = [[0, 17.6, 0, 3.1], ...Array.from({ length: 9 }, (_, i) => { const a = i * 0.698 + 0.3; return [Math.cos(a) * 3.9, 14.9 + (i % 3) * 0.7, Math.sin(a) * 3.9, 2.5]; })];
  return Lush.world(W, { seed: 41, trees: species(W.TREES, [['oak', 0.6, 0.86], ['gold', 0.2, 1.12], ['wisteria', 0.2, 1.05]], { near: (x, z) => W.flow(x, z).d, wet: ['wisteria', 1, 1.05] }), keep: [[W.ORGAN.x, W.ORGAN.z, 8.4, 0.82], [W.GATE.x, W.GATE.z, 4], ...W.GLADES.slice(0, 3).map((g) => [g.x, g.z, 6.2, 0.66])], count: { bushes: 60, rocks: 120, ferns: 420 },
    CROWNS: { oak: { lo: '#24603a', hi: '#9ecb55' }, wisteria: { lo: '#3b6f45', hi: '#a5cf7e' } }, CLUMPS: puffs.map(([x, y, z, R], i) => [[O[0] + x, y0 + y, O[2] + z], R, '#7a5cc4', i % 3 ? '#cdb4ff' : '#ffc6ea', 'blossom', 95, 1.25, O]), PETALS: [3, 5, 2, 0], FLOWERS: { all: 1300, dense: 1900, R: 52 }, SWAY: true, grassTone: Lush.toned('#2f7a3e', 0.42, '#a8b24a') });
}
/** Хто співає: порода й розмір. */
const BEAST = [['bird', 1], ['hog', 1.25], ['deer', 1]];
/** Дерево-Орган: стовбур і труби-гілки. */
function organGeo() { const q = [paintSmooth(limb([[0, -1, 0], [0.3, 4, 0], [-0.3, 9, 0], [0, 14, 0]], 2.5, 1.1, 14, 16), '#a07a5c')]; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, h = 9 + (i * 5 % 7) * 1.1; q.push(paintSmooth(limb([[Math.cos(a) * 1.6, 3, Math.sin(a) * 1.6], [Math.cos(a) * 3.1, 6, Math.sin(a) * 3.1], [Math.cos(a) * 3.3, h, Math.sin(a) * 3.3]], 0.5, 0.62, 10, 9), '#b98d66'), paint(new THREE.CylinderGeometry(0.72, 0.6, 0.5, 10, 1, true).translate(Math.cos(a) * 3.3, h, Math.sin(a) * 3.3), '#e8c98a')); } return merge(q); }
/** Хмаринка з кружечками: скільки нот у пісні й скільки вже повернуто. */
function bubble() { const c = document.createElement('canvas'); c.width = 384; c.height = 128; const g = c.getContext('2d'), map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, fog: false })); m.center.set(0.5, 0); m.renderOrder = 5; let key = '';
  return { m, on: 0, set(cols, k, lit) { const q = `${k}${lit}`; if (q === key) return; key = q; g.clearRect(0, 0, 384, 128); g.fillStyle = '#fffaf0'; g.beginPath(); g.roundRect(4, 4, 376, 96, 44); g.fill(); g.beginPath(); g.moveTo(176, 98); g.lineTo(192, 124); g.lineTo(208, 98); g.fill(); cols.forEach((col, i) => { const x = 192 + (i - (cols.length - 1) / 2) * 56; g.lineWidth = 6; g.beginPath(); g.arc(x, 52, 19, 0, 7); g.strokeStyle = i < k ? '#5d389c' : lit ? col : '#a79cc9'; g.setLineDash(i < k ? [] : [9, 9]); if (i < k) { g.fillStyle = col; g.fill(); } g.stroke(); }); map.needsUpdate = true; } }; }

export function buildForest(scene, { Q, G, calm }) {
  const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; scene.add(o); return o; };
  const lush = Lush.grow(scene, wild(), G, Q);
  const organ = mesh(organGeo(), mat({ std: true, detail: 'bark' }), W.ORGAN.x, W.terrainRaw(W.ORGAN.x, W.ORGAN.z), W.ORGAN.z), trunk = merge([paintSmooth(new THREE.CylinderGeometry(W.STUMP.r, W.STUMP.r + 0.1, 0.9, 40).translate(0, -0.04, 0), '#7a563b'), paint(new THREE.ConeGeometry(W.STUMP.skirt, 0.62, 40, 1, true).translate(0, 0.02, 0), '#5f8a4c')]);
  const bark = mat({ std: true, detail: 'bark' }), stumps = W.STUMPS.map((s) => { mesh(trunk, bark, s.x, s.y, s.z); const m = mat({ alive: true, vc: false, color: NOTE[s.note] }), top = mesh(new THREE.CylinderGeometry(W.STUMP.r * 0.86, W.STUMP.r * 0.86, 0.05, 40), m, s.x, s.y + W.STUMP.h, s.z), h = halo(NOTE[s.note], 3.4, 0); top.castShadow = false; h.position.set(s.x, s.y + 0.8, s.z); scene.add(h); return { ...s, m, h, top, f: 0, base: C(NOTE[s.note]), off: C(NOTE[s.note]).lerp(C('#8d86a0'), 0.72) }; });
  const beasts = BEAST.map(([kind, size], i) => { const s = W.SINGERS[i], c = createBeast(kind, G, { fur: Q.fur, seed: i + 1 }), o = c.root; o.position.set(s.x, s.y, s.z); o.rotation.y = s.yaw; scene.add(o); return { o, c, s, size, hop: 0 }; }), bubbles = W.GLADES.map(() => { const b = bubble(); scene.add(b.m); return b; });
  // коло, що розходиться від голосу: видно те, що чути
  const rings = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.visible = false; scene.add(m); return { m, t: 9 }; }); let ri = 0;
  const drawFinds = forestFinds(scene);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 46, 16, 1, true).translate(0, 23, 0), new THREE.MeshBasicMaterial({ color: '#ffe2a0', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })); beam.visible = false; scene.add(beam);
  return { lush, warm() { beam.visible = true; for (const s of stumps) s.h.visible = true; }, organ, stumps, beasts, bubbles, beam, 
    flash(s, k = 1) { s.f = Math.max(s.f, k); }, hop(i) { if (beasts[i]) beasts[i].hop = 0.4; }, shake(t) { lush.shake(t); },
    ring(x, y, z, color = '#fff3c4', big = 9) { const r = rings[ri++ % rings.length]; r.t = 0; r.big = big; r.m.position.set(x, y + 0.25, z); r.m.material.color.set(color); },
    draw(F, cam, t, dt) {
      drawFinds(F, calm ? 0 : t);
      for (const s of stumps) { s.f = Math.max(0, s.f - dt * 1.9); const e = F.E[s.g], live = F.open(s.g) && (e.lit || e.state === 'done'), k = Math.min(1, s.f * 1.4); s.m.color.lerpColors(s.off, s.base, live ? 0.55 + 0.45 * k : k); s.m.userData.glow.value.copy(s.base).multiplyScalar(k * 0.8); s.h.material.opacity = k * 0.9; s.h.visible = k > 0.01; s.top.position.y = s.y + W.STUMP.h - k * 0.05; }
      beasts.forEach((b, i) => { b.hop = Math.max(0, b.hop - dt); const j = Math.sin(b.hop / 0.4 * Math.PI), glad = F.E[i].state === 'done' ? Math.abs(Math.sin(t * 4 + i)) * 0.14 : 0; b.o.position.y = b.s.y + j * 0.3 + glad; b.o.scale.set(1 - j * 0.06, 1 + j * 0.12, 1 - j * 0.06).multiplyScalar(b.size); b.c.update(dt, { look: U.uPlayer.value, joy: F.E[i].state === 'done' ? 1 : F.E[i].state === 'sing' ? 0.5 : 0, cam }); });
      bubbles.forEach((b, i) => { const s = W.SINGERS[i], e = F.E[i], show = F.active === i || (i < 3 && e.state === 'done' && Math.hypot(U.uPlayer.value.x - s.x, U.uPlayer.value.z - s.z) < 9.5); b.on = damp(b.on, show ? 1 : 0, 7, dt); b.m.visible = b.on > 0.02; if (!b.m.visible) return; b.set(e.song.map((n) => NOTE[W.GLADES[i].notes[n]]), e.k, false); const z = i === 3 ? s.z + 4.4 : s.z, y = s.y + [1.8, 1.5, 3.2, 4.2][i], d = Math.hypot(cam.position.x - s.x, cam.position.z - z), k = Math.min(5, Math.max(1.6, d * 0.32)) * b.on; b.m.position.set(s.x, y, z); b.m.scale.set(k, k / 3, 1); });
      for (const r of rings) { r.t += dt; r.m.visible = r.t < 1.6; if (r.m.visible) { const k = r.t / 1.6; r.m.scale.setScalar(0.6 + k * r.big); r.m.material.opacity = (1 - k) ** 2 * 0.85; } }
      const nx = F.next, want = nx >= 0 && F.lost > 30 ? 0.24 : 0; beam.material.opacity = damp(beam.material.opacity, want, 1.5, dt); beam.visible = beam.material.opacity > 0.005; if (nx >= 0 && want) { const s = W.SINGERS[nx]; beam.position.set(s.x, s.y, s.z); }
    } };
}

/** Один виклик малювання для всіх дзвіночків. Після повтору беремо прапорці з нового стану. */
function forestFinds(scene) {
  const shape = merge([
    ball(0.28, '#ffdb64', 0, 0.09),
    paintSmooth(new THREE.CylinderGeometry(0.26, 0.39, 0.31, 16).translate(0, -0.12, 0), '#ffbb32'),
    ball(0.4, '#fff3a2', 0, -0.26, 0, 1, 0.15, 1),
    ball(0.12, '#ff852c', 0, -0.35),
    paintSmooth(new THREE.TorusGeometry(0.1, 0.04, 6, 12).translate(0, 0.41, 0), '#fff3a2'),
  ]);
  const bells = new THREE.InstancedMesh(shape, new THREE.MeshBasicMaterial({ vertexColors: true }), W.BELLS.length);
  bells.frustumCulled = false;
  scene.add(bells);
  const pose = new THREE.Object3D();
  const crystals = W.MEMORIES.map((q) => {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.48).scale(1, 1.55, 1),
      new THREE.MeshStandardMaterial({ color: '#eedaff', emissive: '#8952cc', flatShading: true }));
    gem.position.set(q.x, q.y + 1.5, q.z);
    gem.add(halo('#d8aaff', 3.8, 0.8));
    scene.add(gem);
    return gem;
  });
  return (F, t) => {
    bells.count = 0;
    W.BELLS.forEach((q, i) => {
      if (F.bells[i]) return;
      pose.position.set(q.x, q.y + 1.25 + 0.09 * Math.sin(t * 2 + i), q.z);
      pose.rotation.set(0, i, 0.19 * Math.sin(t * 3 + i));
      pose.updateMatrix();
      bells.setMatrixAt(bells.count++, pose.matrix);
    });
    bells.instanceMatrix.needsUpdate = true;
    crystals.forEach((gem, i) => {
      gem.visible = !F.memories[i];
      gem.rotation.y = t;
      gem.position.y = W.MEMORIES[i].y + 1.5 + 0.14 * Math.sin(t * 2);
    });
  };
}
