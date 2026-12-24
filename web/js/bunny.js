// Головний персонаж, компаньйон Іскра та пухнасті жителі долини. Усе зібрано з примітивів.
import * as THREE from 'three';
import { mat, paintSmooth, merge, limb, halo } from './gfx.js';
import { damp, smooth, clamp } from './world.js';
const S = (r, sx = 1, sy = 1, sz = 1, x = 0, y = 0, z = 0, w = 18, h = 14) => new THREE.SphereGeometry(r, w, h).scale(sx, sy, sz).translate(x, y, z);
const FUR = '#fff6ee', PINK = '#ffb3bd', LAV = '#8f7fd6', LAV2 = '#5b4aa8', GOLD = '#ffcf6b';

function ear(len, w) { // дві ланки, щоб вухо гнулося
  const seg = (l, w0, w1, tip) => merge([paintSmooth(S(1, w0, l * 0.62, w0 * 0.42, 0, l * 0.5, 0), (x, y, z, c) => c.set(FUR).lerp(new THREE.Color('#cdbcf4'), tip * smooth(l * 0.3, l, y))), paintSmooth(S(1, w0 * 0.6, l * 0.5, w0 * 0.2, 0, l * 0.5, w0 * 0.3), PINK)]);
  const m = mat({ alive: true, rim: 0.4, glow: '#4a3a30' }), a = new THREE.Group(), b = new THREE.Group(), m1 = new THREE.Mesh(seg(len * 0.55, w, w, 0), m), m2 = new THREE.Mesh(seg(len * 0.55, w * 0.94, w, 1), m); m1.castShadow = m2.castShadow = true;
  a.add(m1, b); b.position.y = len * 0.46; b.add(m2); return { a, b };
}
export function createBunny() {
  const root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(); root.add(body); body.add(head);
  const fur = mat({ alive: true, rim: 0.4, glow: '#4a3a30' }), cloth = mat({ alive: true, rim: 0.14, side: THREE.DoubleSide }), sh = (g, m = fur) => { const k = new THREE.Mesh(g, m); k.castShadow = true; return k; };
  body.add(sh(merge([paintSmooth(S(0.3, 1, 1.12, 0.95, 0, 0.45, 0), FUR), paintSmooth(S(0.2, 1, 1.05, 0.5, 0, 0.44, 0.17), '#ffffff')])));
  const tail = sh(merge([S(0.13, 1, 1, 1, 0, 0, 0), S(0.08, 1, 1, 1, 0.06, 0.06, -0.03), S(0.08, 1, 1, 1, -0.06, 0.05, -0.04)].map((g) => paintSmooth(g, '#ffffff')))); tail.position.set(0, 0.36, -0.31); body.add(tail);
  // голова
  head.position.y = 0.92; const eye = '#2b1d3f', F = [paintSmooth(S(0.34, 1.06, 0.93, 0.96, 0, 0.08, 0, 26, 20), FUR), paintSmooth(S(0.15, 1, 0.8, 0.8, 0.13, -0.05, 0.2), FUR), paintSmooth(S(0.15, 1, 0.8, 0.8, -0.13, -0.05, 0.2), FUR)];
  for (const s of [-1, 1]) F.push(paintSmooth(S(0.072, 0.9, 1.25, 0.5, s * 0.145, 0.11, 0.292), eye), paintSmooth(S(0.026, 1, 1.1, 0.6, s * 0.145 + 0.022, 0.155, 0.325), '#ffffff'), paintSmooth(S(0.013, 1, 1, 0.6, s * 0.145 - 0.022, 0.08, 0.33), '#d9c8ff'), paintSmooth(S(0.062, 1.1, 0.7, 0.4, s * 0.235, 0.005, 0.262), '#ff9fae'));
  F.push(paintSmooth(S(0.035, 1.2, 0.8, 0.8, 0, 0.03, 0.335), '#ff7f95'), paintSmooth(limb([[-0.055, -0.035, 0.325], [-0.03, -0.058, 0.337], [0, -0.066, 0.343], [0.03, -0.058, 0.337], [0.055, -0.035, 0.325]], 0.009, 0.007, 12, 5), '#7c3f55'));
  head.add(sh(merge(F)));
  const ears = [ear(0.78, 0.115), ear(0.78, 0.115)]; ears.forEach((e, i) => { e.a.position.set((i ? 1 : -1) * 0.15, 0.32, -0.03); head.add(e.a); });
  // лапки
  const limbG = (l, r) => merge([paintSmooth(new THREE.CapsuleGeometry(r, l, 5, 10).translate(0, -l / 2, 0), FUR), paintSmooth(S(r * 1.18, 1, 0.9, 1.1, 0, -l, 0.01), '#ffffff')]);
  const arms = [-1, 1].map((s) => { const m = sh(limbG(0.2, 0.068)); m.position.set(s * 0.25, 0.6, 0.05); body.add(m); return m; });
  const legs = [-1, 1].map((s) => { const g = new THREE.Group(), m = sh(merge([paintSmooth(S(0.12, 1, 1.2, 1.1, 0, -0.08, 0), FUR), paintSmooth(S(0.1, 0.95, 0.62, 1.75, 0, -0.2, 0.08), '#ffffff')])); g.add(m); g.position.set(s * 0.15, 0.26, 0.02); body.add(g); return g; });
  // комір із застібкою
  body.add(sh(merge([paintSmooth(new THREE.TorusGeometry(0.21, 0.085, 10, 22).rotateX(Math.PI / 2).scale(1.05, 0.9, 1).translate(0, 0.71, 0), LAV), paintSmooth(new THREE.TorusGeometry(0.075, 0.018, 8, 20).translate(0, 0.66, 0.3), GOLD)]), cloth));
  const gem = new THREE.Mesh(S(0.052, 1, 1, 0.6), new THREE.MeshBasicMaterial({ color: '#9fe8ff' })); gem.position.set(0, 0.66, 0.31); body.add(gem); const gh = halo('#8fdcff', 0.7, 0.6); gh.position.copy(gem.position); body.add(gh);
  // накидка, що стає крилами
  const CX = 14, CY = 7, cg = new THREE.PlaneGeometry(1, 1, CX, CY).toNonIndexed(), cp = cg.attributes.position, uv = cg.attributes.uv, cc = new Float32Array(cp.count * 3), k = new THREE.Color();
  for (let i = 0; i < cp.count; i++) { const u = uv.getX(i), v = 1 - uv.getY(i); k.set(LAV).lerp(new THREE.Color(LAV2), v * 0.7); if (v > 0.84) k.set(GOLD); if (v < 0.82 && v > 0.62 && Math.abs(((u * 9) % 1) - 0.5) < 0.18) k.set('#d9d0ff'); k.toArray(cc, i * 3); }
  cg.setAttribute('color', new THREE.BufferAttribute(cc, 3)); const uvs = uv.array.slice(); cg.deleteAttribute('uv');
  const capeMat = mat({ alive: true, rim: 0.2, side: THREE.DoubleSide, glow: '#000000' }), cape = new THREE.Mesh(cg, capeMat); cape.castShadow = true; cape.frustumCulled = false; body.add(cape);
  const glowS = halo('#ffe3b0', 3, 0.0); glowS.position.y = 0.6; root.add(glowS);
  const st = { ph: 0, wing: 0, sq: 0, lean: 0, lag: 0, lagX: 0, t: 0, py: 0, play: 0 };
  root.scale.setScalar(1.12);

  function drape(t, w, speed, flap) {
    for (let i = 0; i < cp.count; i++) {
      const u = uvs[i * 2] * 2 - 1, v = 1 - uvs[i * 2 + 1], a = u * 1.9, fl = Math.sin(t * 7 - v * 4 + u * 2) * 0.03 * v * (0.4 + speed), R = 0.2 + v * 0.24;
      const x0 = Math.sin(a) * R, z0 = -Math.cos(a) * R * 1.02 - v * v * speed * 0.42 + fl, y0 = 0.74 - v * (0.56 - speed * 0.16);
      const au = Math.abs(u), span = 1.55, wx = u * span * (1 - 0.1 * v), wy = 0.72 + au * au * 0.34 * (1 - flap * 2.6) - v * 0.06 + Math.sin(t * 5 + au * 3 - v * 2) * 0.03 * (au + 0.3), wz = -0.1 - v * (0.95 - au * 0.5) - au * 0.22 + Math.cos(u * 14) * 0.05 * v;
      cp.setXYZ(i, x0 + (wx - x0) * w, y0 + (wy - y0) * w, z0 + (wz - z0) * w);
    }
    cp.needsUpdate = true; cg.computeVertexNormals();
  }
  function update(p, dt, mode) { // mode: {play, sleep (0..1), look}
    const t = st.t += dt, sp = Math.hypot(p.vx, p.vz), run = clamp(sp / 7.2, 0, 1.5), air = !p.grounded;
    st.wing = damp(st.wing, p.gliding || (p.inDraft && !p.grounded) || p.flapT < 0.45 ? 1 : 0, 9, dt); st.play = damp(st.play, mode.play ? 1 : 0, 6, dt);
    const flap = p.flapT < 0.5 ? Math.sin(p.flapT / 0.5 * Math.PI) : 0; st.ph += dt * (4 + sp * 1.55) * (p.grounded && sp > 0.4 ? 1 : 0);
    const hop = p.grounded && sp > 0.4 ? Math.abs(Math.sin(st.ph)) : 0, land = p.landT < 0.28 ? Math.sin(p.landT / 0.28 * Math.PI) : 0;
    st.sq = damp(st.sq, land * 0.24 - hop * 0.05 + (air ? clamp(p.vy * -0.012, -0.12, 0.05) : 0), 22, dt);
    st.lean = damp(st.lean, p.gliding ? 1.12 : p.swimming ? 0.55 : air ? 0.15 : run * 0.24, 7, dt);
    root.position.set(p.x, p.y, p.z); root.rotation.set(0, p.yaw, 0);
    const sl = mode.sleep || 0, br = Math.sin(t * 2.2) * 0.012;
    body.position.y = hop * 0.2 * Math.min(run, 1) - sl * 0.2 + (p.gliding ? 0.15 : 0); body.rotation.set(st.lean + sl * 0.35, 0, p.bank); body.scale.set(1 + st.sq * 0.6, 1 - st.sq + br, 1 + st.sq * 0.6);
    head.rotation.set(-st.lean * 0.78 + sl * 0.5 - st.play * 0.12 + Math.sin(t * 1.3) * 0.02, Math.sin(t * 0.6) * 0.12 * (1 - Math.min(run, 1)), Math.sin(t * 2.9) * 0.1 * st.play);
    const vyL = (p.y - st.py) / Math.max(dt, 0.001); st.py = p.y; st.lag = damp(st.lag, clamp(vyL * 0.06, -0.8, 0.9), 8, dt); st.lagX = damp(st.lagX, clamp(sp * 0.085, 0, 1), 6, dt);
    ears.forEach((e, i) => { const s = i ? 1 : -1, tw = Math.sin(t * 1.7 + i * 2) > 0.985 ? 0.25 : 0; e.a.rotation.set(-0.12 - st.lagX * 0.75 - st.lag * 0.35 + st.lean * 0.3 - sl * 0.9 + tw, 0, -s * (0.16 + (i ? 0.16 : 0) + Math.max(0, st.lag) * -0.1 + sl * 0.3)); e.b.rotation.set(-st.lagX * 0.45 - st.lag * 0.55 + Math.sin(t * 6 + i) * 0.05 * run - (i ? 0.1 : 0), 0, -s * (i ? 0.62 - st.lagX * 0.5 : 0.05)); });
    const sw = Math.sin(st.ph) * Math.min(run, 1), g = st.wing;
    arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.set((sw * s * 0.9 - 0.3) * (1 - g) - st.play * (1.5 + Math.sin(t * 5 + i * 1.5) * 0.3), 0, s * (0.35 + g * 1.25 - flap * 0.9 - st.play * 0.25)); });
    legs.forEach((l, i) => { const s = i ? 1 : -1; l.rotation.x = p.grounded ? -sw * s * 1.0 + (p.swimming ? Math.sin(t * 9 + i * 3) * 0.6 : 0) : 0.45 + g * 0.5 + Math.sin(t * 4 + i) * 0.08; l.position.y = 0.26 + sl * 0.08; });
    tail.rotation.y = Math.sin(t * 9) * 0.2 * run; drape(t, g, Math.min(1, run * 0.7 + Math.max(0, st.lag)), flap);
    capeMat.userData.glow.value.setRGB(0.35, 0.25, 0.12).multiplyScalar(g * 0.5 + flap * 0.6); glowS.material.opacity = 0.06 + g * 0.1 + flap * 0.25; gh.material.opacity = 0.4 + 0.2 * Math.sin(t * 2) + p.beats * 0.05;
  }
  return { root, update };
}
const puffGeo = (c1, c2, glow) => merge([paintSmooth(S(0.42, 1, 0.92, 0.98, 0, 0.38, 0), c1), paintSmooth(S(0.27, 1, 0.9, 0.55, 0, 0.32, 0.23), c2), paintSmooth(S(0.12, 1, 1, 1, 0, 0.3, -0.42), '#ffffff'),
  ...[-1, 1].flatMap((s) => [paintSmooth(S(0.12, 0.75, 2.5, 0.42, 0, 0.26, 0).rotateZ(-s * 0.22).translate(s * 0.15, 0.68, 0), c1), paintSmooth(S(0.07, 0.75, 2.6, 0.3, 0, 0.25, 0.04).rotateZ(-s * 0.22).translate(s * 0.15, 0.68, 0), PINK), paintSmooth(S(0.045, 1, 1.25, 0.6, s * 0.14, 0.48, 0.37), '#2b1d3f'), paintSmooth(S(0.016, 1, 1, 0.6, s * 0.14 + 0.012, 0.505, 0.398), '#ffffff'), paintSmooth(S(0.055, 1.1, 0.7, 0.4, s * 0.24, 0.39, 0.33), '#ff9fae'), paintSmooth(S(0.09, 1, 0.6, 1.4, s * 0.19, 0.04, 0.12), '#ffffff')]), paintSmooth(S(0.026, 1.2, 0.8, 0.8, 0, 0.42, 0.42), '#ff7f95')]);
export function createPuff(i) {
  const m = new THREE.Mesh(puffGeo(['#ffffff', '#ffd3dc', '#fff0d8', '#ffc9a8', '#d9ccff'][i % 5], ['#ffc4cc', '#fff3f3', '#ffd9a0', '#fff0e0', '#fff6ff'][i % 5]), mat({ rim: 0.22 })); m.castShadow = true; return m;
}
export function createSpark() {
  const g = new THREE.Group(), m = new THREE.Mesh(puffGeo('#fff3c9', '#ffffff'), mat({ alive: true, glow: '#6b4f1c', rim: 0.5 })); m.scale.setScalar(0.55); m.position.y = -0.2; const h1 = halo('#ffdf9a', 3.4, 0.6), h2 = halo('#ffc56b', 1.5, 0.5); g.add(m, h1, h2); g.userData = { m, h1 }; return g;
}
