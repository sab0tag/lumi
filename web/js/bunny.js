// Головний персонаж, компаньйон Іскра та пухнасті жителі долини. Герой — скелетна модель із хутром, пружними вухами й тканинною накидкою.
import { cadence, touches, bounce, createFoot, placeFoot } from './gait.js';
import * as THREE from 'three';
import { mat, paintSmooth, merge, limb, halo, canvasTex } from './gfx.js';
import { part, lids, rigUniform, rigVertex } from './rig.js';
import { damp, clamp } from './world.js';
const S = (r, sx = 1, sy = 1, sz = 1, x = 0, y = 0, z = 0, w = 18, h = 14) => new THREE.SphereGeometry(r, w, h).scale(sx, sy, sz).translate(x, y, z);
const PINK = '#ffb3bd';

const capeTex = canvasTex(512, (g, s) => {
  const q = g.createLinearGradient(0, 0, 0, s); q.addColorStop(0, '#8d7fdc'); q.addColorStop(0.55, '#6f5cc4'); q.addColorStop(1, '#493a9c'); g.fillStyle = q; g.fillRect(0, 0, s, s);
  g.globalAlpha = 0.16; g.fillStyle = '#d9d0ff'; for (let r = 0; r < 7; r++) for (let i = -1; i < 12; i++) { g.beginPath(); g.ellipse((i + (r % 2) * 0.5) * s / 11, s * (0.24 + r * 0.095), s * 0.042, s * 0.075, 0, 0, Math.PI); g.fill(); } g.globalAlpha = 1; // пір'я
  g.fillStyle = '#f3d79a'; const star = (x, y, r) => { g.beginPath(); for (let k = 0; k < 8; k++) { const a = k * 0.785, d = k % 2 ? r * 0.32 : r; g.lineTo(x + Math.sin(a) * d, y - Math.cos(a) * d); } g.fill(); }; [[0.5, 0.3, 26], [0.25, 0.42, 13], [0.75, 0.42, 13], [0.36, 0.6, 9], [0.64, 0.6, 9], [0.12, 0.6, 11], [0.88, 0.6, 11], [0.5, 0.7, 14]].forEach(([x, y, r]) => star(x * s, y * s, r));
  g.fillStyle = '#e9b95a'; g.fillRect(0, s * 0.925, s, s * 0.075); g.fillRect(0, 0, s * 0.022, s); g.fillRect(s * 0.978, 0, s * 0.022, s); g.fillStyle = '#fff0c4'; for (let i = 0; i < 26; i++) star((i + 0.5) * s / 26, s * 0.962, 7); g.fillStyle = '#e9b95a'; g.fillRect(0, s * 0.875, s, s * 0.012);
});
/** Накидка: справжня тканина на пружинах. Коли крила розкриті, тягнеться до форми крила. */
class Cape {
  constructor(v2) {
    this.v2 = v2; const X = this.X = 13, Y = this.Y = 9, n = X * Y, g = new THREE.BufferGeometry(), uv = [], id = []; this.n = n; this.p = new Float32Array(n * 3); this.o = new Float32Array(n * 3); this.t = new Float32Array(n * 3);
    // буфер відмальовки окремий від буфера фізики: фізика лишається на кроці 1/60, а рендер — щокадру (рядок 0 завжди точний, вільні ряди — інтерполяція в координатах груди, див. update())
    this.rp = new Float32Array(n * 3); this.lp0 = new Float32Array(n * 3); this.lp1 = new Float32Array(n * 3); this.Minv = new THREE.Matrix4();
    // lt — ціль без матриці (та сама для всіх підкроків кадру); tTick — та сама ціль у світі, але за позою груди САМЕ цього підкроку фізики, а не фінальною позою кадру
    this.lt = new Float32Array(n * 3); this.tTick = new Float32Array(n * 3); this.Mprev = new THREE.Matrix4(); this.Mtick = new THREE.Matrix4(); this.MtickInv = new THREE.Matrix4();
    this._pA = new THREE.Vector3(); this._qA = new THREE.Quaternion(); this._sA = new THREE.Vector3(); this._pB = new THREE.Vector3(); this._qB = new THREE.Quaternion(); this._sB = new THREE.Vector3();
    for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { uv.push(i / (X - 1), 1 - j / (Y - 1)); if (i < X - 1 && j < Y - 1) { const k = j * X + i; id.push(k, k + 1, k + X, k + 1, k + X + 1, k + X); } }
    g.setAttribute('position', new THREE.BufferAttribute(this.rp, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setIndex(id);
    this.mat = mat({ std: true, rough: 0.72, vc: false, map: v2 ? capeTex2() : capeTex, detail: 'cloth', clothUV: true, alive: true, rim: 0.35, side: THREE.DoubleSide, sss: 0.35, uniforms: v2 ? { uEdge: this.edge = { value: 0 } } : undefined, head: v2 ? ['uniform float uEdge;', ''] : undefined, fragment: 'if(!gl_FrontFacing)gl_FragColor.rgb*=vec3(.95,.72,1.05);' + (v2 ? 'float eg=max(smoothstep(.9,1.,abs(vGC.x*2.-1.)),smoothstep(.11,.0,vGC.y)),ew=max(smoothstep(.55,1.,abs(vGC.x*2.-1.)),smoothstep(.5,.0,vGC.y));gl_FragColor.rgb+=uEdge*(eg*vec3(2.6,1.35,.4)+ew*ew*vec3(.8,.34,.3));' : '') }); this.m = new THREE.Mesh(g, this.mat); this.m.frustumCulled = false; this.m.castShadow = this.m.receiveShadow = true;
    const L = (i, j, a, b) => { const A = this.shape(i / (X - 1), j / (Y - 1), 0, 0, 0), B = this.shape(a / (X - 1), b / (Y - 1), 0, 0, 0), C = this.shape(i / (X - 1), j / (Y - 1), 1, 0, 0), D = this.shape(a / (X - 1), b / (Y - 1), 1, 0, 0), d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); this.c.push([j * X + i, b * X + a, d(A, B), d(C, D)]); }; this.c = [];
    for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { if (i < X - 1) L(i, j, i + 1, j); if (j < Y - 1) L(i, j, i, j + 1); if (i < X - 1 && j < Y - 1) { L(i, j, i + 1, j + 1); L(i + 1, j, i, j + 1); } if (j < Y - 2) L(i, j, i, j + 2); }
    this.v = new THREE.Vector3(); this.first = true; this.acc = 0;
  }
  /** Пряме (rigid) усереднення поз груди A→B на частку af: для позиції й масштабу — лінійно, для повороту — slerp. */
  _lerpM(out, A, B, af) {
    if (af >= 1) return out.copy(B); if (af <= 0) return out.copy(A);
    A.decompose(this._pA, this._qA, this._sA); B.decompose(this._pB, this._qB, this._sB);
    this._pA.lerp(this._pB, af); this._sA.lerp(this._sB, af); this._qA.slerp(this._qB, af);
    return out.compose(this._pA, this._qA, this._sA);
  }
  /** Форма в координатах тіла: w=0 — спокій на спині, w=1 — крила. */
  shape(u, v, w, flap, t) {
    const s = u * 2 - 1, a = s * (this.v2 ? 2.72 - v * 0.62 : 1.75 - v * 0.35), sh = this.v2 ? Math.min(1, v * 3.2) : 0, R = this.v2 ? 0.225 + 0.115 * Math.sin(sh * 1.5708) + v * 0.2 : 0.215 + v * 0.36, x0 = Math.sin(a) * R * (this.v2 ? 1.14 : 1), y0 = (this.v2 ? 0.795 : 0.765) - v * 0.62, z0 = -Math.cos(a) * R * 1.05 - 0.02; if (!w) return [x0, y0, z0];
    const au = Math.abs(s), span = 1.5, scal = 0.1 * Math.abs(Math.sin(u * 15.7)) * v, wx = s * span * (1 - 0.16 * v), wz = -0.17 - au * au * 0.42 - v * (0.98 - au * 0.62) + scal, wy = 0.74 + (1 - flap * 2.7) * au * au * 0.3 - Math.sin(v * 2.4) * 0.09 * (1 - au * 0.5) + Math.sin(t * 6 + au * 4 - v * 3) * 0.02 * v; // тут y — уперед-вгору тіла
    const top = v === 0 && au < 0.35; return [top ? x0 : wx, top ? y0 : 0.66 - (-wz - 0.17) * 0.92, top ? z0 : -0.24 - (wy - 0.74)];
  }
  update(dt, body, M, w, flap, t, air, spheres, teleport) {
    const { X, Y, p, o, v, lp0, lp1, rp, lt, tTick, Minv, Mtick, MtickInv } = this, n = this.n;
    // ціль без матриці — рахується раз на кадр, бо форма в координатах тіла не залежить від пози груди
    for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { const q = this.shape(i / (X - 1), j / (Y - 1), j === 0 && w < 0.02 ? 0 : w > 0.02 ? 1 : 0, flap, t), r = w > 0.02 && w < 0.98 ? this.shape(i / (X - 1), j / (Y - 1), 0, 0, 0) : null, k = (j * X + i) * 3; if (r) for (let c = 0; c < 3; c++) q[c] = r[c] + (q[c] - r[c]) * w; lt[k] = q[0]; lt[k + 1] = q[1]; lt[k + 2] = q[2]; }
    const toWorld = (dst, Mx) => { for (let k = 0; k < n * 3; k += 3) { v.set(lt[k], lt[k + 1], lt[k + 2]).applyMatrix4(Mx); dst[k] = v.x; dst[k + 1] = v.y; dst[k + 2] = v.z; } };
    toWorld(this.t, M); // ціль за фінальною позою грудей цього кадру — лише для рендера верхнього ряду й для скидання
    // знімок вільних рядів у координатах груди: лишається чинним, поки не порахований наступний крок фізики
    const snapshot = (dst, inv) => { for (let k = X * 3; k < n * 3; k += 3) { v.set(p[k], p[k + 1], p[k + 2]).applyMatrix4(inv); dst[k] = v.x; dst[k + 1] = v.y; dst[k + 2] = v.z; } };
    if (this.first || teleport) {
      this.Mprev.copy(M);
      this.prevSpheres = spheres.map(s => ({ ...s }));
      this.tickSpheres = spheres.map(s => ({ ...s }));
      p.set(this.t); o.set(this.t); this.first = false; Minv.copy(M).invert(); snapshot(lp0, Minv); lp1.set(lp0); this.acc = 0;
    } // скидаємо інтерполяцію, інакше тканина потягнеться через усю карту
    const accBefore = this.acc; this.acc = Math.min(this.acc + dt, 0.05); const h = 1 / 60; let tick = 0;
    while (this.acc >= h) {
      this.acc -= h; tick++;
      // поза грудей на момент САМЕ цього підкроку, а не одна фінальна поза кадру на всі підкроки — інакше результат залежить від ритму кадрів
      const af = dt > 1e-9 ? Math.min(1, Math.max(0, (tick * h - accBefore) / dt)) : 1; this._lerpM(Mtick, this.Mprev, M, af); toWorld(tTick, Mtick);
      // Колайдери й кріплення мають бути в одній позі на момент підкроку.
      for (let i = 0; i < spheres.length; i++) {
        const a = this.prevSpheres[i], b = spheres[i], s = this.tickSpheres[i];
        s.x = a.x + (b.x - a.x) * af;
        s.y = a.y + (b.y - a.y) * af;
        s.z = a.z + (b.z - a.z) * af;
        s.r = a.r + (b.r - a.r) * af;
      }
      for (let k = X; k < n; k++) { const a = k * 3, jv = ((k / X) | 0) / (Y - 1), gu = Math.sin(t * 5.1 + p[a] * 3 + jv * 4) * 0.5 + Math.sin(t * 2.3 + p[a + 2] * 2) * 0.5, D = 0.955; for (let c = 0; c < 3; c++) { let vel = (p[a + c] - o[a + c]) * D; const m = 0.32; vel = vel > m ? m : vel < -m ? -m : vel; o[a + c] = p[a + c]; p[a + c] += vel; }
        p[a] += (air[0] * 0.55 + 1.6 * gu) * h * h * 2.4; p[a + 1] += (-21 * (1 - w * 0.85)) * h * h; p[a + 2] += (air[2] * 0.55 + 1.1 * gu) * h * h * 2.4; if (w > 0.02) { const f = 0.34 * w; for (let c = 0; c < 3; c++) p[a + c] += (tTick[a + c] - p[a + c]) * f; } }
      for (let it = 0; it < 4; it++) { for (let k = 0; k < X * 3; k++) p[k] = tTick[k];
        for (const [a, b, r0, r1] of this.c) { const i = a * 3, j = b * 3, dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2], d = Math.hypot(dx, dy, dz) || 1e-4, r = (r0 + (r1 - r0) * w) * this.sc, f = (d - r) / d * (a < X ? 0.9 : 0.5), g = a < X ? 0 : 1; p[i] += dx * f * g; p[i + 1] += dy * f * g; p[i + 2] += dz * f * g; p[j] -= dx * f; p[j + 1] -= dy * f; p[j + 2] -= dz * f; }
        for (const s of this.tickSpheres) for (let k = X; k < n; k++) { const a = k * 3, dx = p[a] - s.x, dy = p[a + 1] - s.y, dz = p[a + 2] - s.z, d = Math.hypot(dx, dy, dz); if (d < s.r) { const f = (s.r - d) / (d || 1); p[a] += dx * f; p[a + 1] += dy * f; p[a + 2] += dz * f; } } }
      const fl = this.floor; for (let k = X; k < n; k++) if (p[k * 3 + 1] < fl) { p[k * 3 + 1] = fl; }
      MtickInv.copy(Mtick).invert(); lp0.set(lp1); snapshot(lp1, MtickInv); // крок фізики завершено: попередня поза відсувається, нова стає ціллю інтерполяції
    }
    this.Mprev.copy(M);
    for (let i = 0; i < spheres.length; i++) Object.assign(this.prevSpheres[i], spheres[i]);
    // рендер щокадру: верхній ряд — точна поза груди цього кадру; вільні ряди — інтерполяція між двома останніми позами фізики
    // в координатах груди, перенесена на актуальну M цього кадру, тож уся тканина рухається разом із тілом, а не лише кріплення
    const alpha = this.acc / h; for (let k = 0; k < X * 3; k++) rp[k] = this.t[k];
    for (let k = X * 3; k < n * 3; k += 3) { v.set(lp0[k] + (lp1[k] - lp0[k]) * alpha, lp0[k + 1] + (lp1[k + 1] - lp0[k + 1]) * alpha, lp0[k + 2] + (lp1[k + 2] - lp0[k + 2]) * alpha).applyMatrix4(M); rp[k] = v.x; rp[k + 1] = v.y; rp[k + 2] = v.z; }
    const g = this.m.geometry; g.attributes.position.needsUpdate = true; g.computeVertexNormals();
  }
}
const FURV = (v) => v.replace('#include <common>', '#include <common>\nuniform float uLayers;varying float vH;varying vec3 vB;').replace('#include <begin_vertex>', `#include <begin_vertex>
  float hh=(float(gl_InstanceID)+1.)/uLayers; vH=hh; vB=position; float fl=.036; fl*=mix(1.,.36,smoothstep(.16,.29,position.z)*smoothstep(.8,.86,position.y)*smoothstep(1.2,1.12,position.y)); fl*=mix(1.,.45,smoothstep(1.24,1.36,position.y)); fl*=mix(1.,.6,smoothstep(.12,.05,position.y));
  vec3 ey=vec3(abs(position.x)-.137,position.y-1.06,position.z-.262); fl*=smoothstep(.075,.13,length(ey))*smoothstep(.03,.09,distance(position,vec3(0.,.985,.335)));
  fl*=mix(.15,1.,smoothstep(.09,.2,color.g/max(color.r,.01)-.55)); transformed+=(normal+vec3(0.,-.4,-.1)*hh)*fl*hh;`);
const FURV2 = (v) => FURV(v).replace('transformed+=(normal', 'fl*=max(smoothstep(.8,.87,position.y-step(position.z,0.)*.05),max(step(.088,((abs(position.x)-.3)*.075-(position.y-.55)*.07)/.1026)*step(.33,abs(position.x))*step(position.y,.56),step(length(position-vec3(0.,.4,-.29)),.15)*step(position.z,-.225)))*smoothstep(.1,.16,length(ey)); transformed+=(normal');
/** Накидка 2.0: фіолетова тканина із золотим рослинним візерунком і світлою облямівкою. */
const capeTex2 = () => canvasTex(1024, (g, s) => {
  const q = g.createLinearGradient(0, 0, 0, s); q.addColorStop(0, '#81579f'); q.addColorStop(0.6, '#714a8f'); q.addColorStop(1, '#5f3d7c'); g.fillStyle = q; g.fillRect(0, 0, s, s); g.lineCap = 'round';
  const leaf = (x, y, a, l, w) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(w, -l * 0.5, 0, -l); g.quadraticCurveTo(-w, -l * 0.5, 0, 0); g.fill(); g.restore(); };
  g.fillStyle = '#e2b56a'; g.strokeStyle = '#e2b56a'; for (const a of [-1.25, -0.85, -0.42, 0, 0.42, 0.85, 1.25]) leaf(s / 2, s * 0.8, a, s * (0.26 - Math.abs(a) * 0.075), s * 0.026); g.fillStyle = '#f6e9d8'; for (const a of [-0.6, -0.2, 0.2, 0.6]) leaf(s / 2, s * 0.8, a, s * 0.1, s * 0.03);
  g.fillStyle = '#e2b56a'; g.lineWidth = 4; for (let i = 0; i < 9; i++) { const x = (i + 0.5) / 9 * s, y = s * (0.8 - (i % 2) * 0.12); if (Math.abs(x - s / 2) < s * 0.16) continue; g.beginPath(); g.moveTo(x, y + 60); g.quadraticCurveTo(x + 26, y, x - 8, y - 74); g.stroke(); for (let k = 0; k < 4; k++) { leaf(x + 10 - k * 4, y + 34 - k * 28, 0.9, 32, 9); leaf(x + 6 - k * 4, y + 34 - k * 28, -0.9, 32, 9); } }
  g.fillStyle = '#ecd3ae'; g.fillRect(0, s * 0.955, s, s * 0.045); g.fillRect(0, 0, s * 0.02, s); g.fillRect(s * 0.98, 0, s * 0.02, s); g.fillStyle = '#d5a75c'; g.fillRect(0, s * 0.94, s, s * 0.008);
});
/** Око 2.0: одна опукла поверхня з намальованою райдужкою. Повіки поки лише кліпають. */
const eyeTex = () => canvasTex(256, (g, s) => {
  const c = s / 2; g.fillStyle = '#22141f'; g.fillRect(0, 0, s, s); const q = g.createRadialGradient(c, c * 1.12, s * 0.08, c, c * 1.08, s * 0.37); q.addColorStop(0, '#4a2c6c'); q.addColorStop(0.5, '#7c549f'); q.addColorStop(0.86, '#b18fd0'); q.addColorStop(1, '#2c1838'); g.fillStyle = q; g.beginPath(); g.ellipse(c, c * 1.06, s * 0.36, s * 0.38, 0, 0, 7); g.fill();
  g.fillStyle = '#120914'; g.beginPath(); g.ellipse(c, c * 1.0, s * 0.185, s * 0.215, 0, 0, 7); g.fill(); const up = g.createLinearGradient(0, s * 0.1, 0, s * 0.6); up.addColorStop(0, 'rgba(18,9,20,.85)'); up.addColorStop(1, 'rgba(18,9,20,0)'); g.fillStyle = up; g.fillRect(0, 0, s, s);
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(c + s * 0.09, c * 0.7, s * 0.105, s * 0.115, 0, 0, 7); g.fill(); g.globalAlpha = 0.75; g.beginPath(); g.ellipse(c - s * 0.12, c * 1.36, s * 0.045, s * 0.04, 0, 0, 7); g.fill();
});
/** v2 = {hood, satchel}: герой 2.0 на тому ж скелеті (прототип, web/lab.html). */
export function createBunny(gltf, v2 = null) {
  const root = new THREE.Group(), pivot = new THREE.Group(), model = gltf.scene, SC = 1.1; root.add(pivot); pivot.add(model); root.scale.setScalar(SC); model.position.y = -0.55; let skin; model.traverse((o) => { if (o.isSkinnedMesh) skin = o; });
  const g = skin.geometry, src = g.attributes.color, cc = new Float32Array(src.count * 3); for (let i = 0; i < src.count; i++) for (let k = 0; k < 3; k++) cc[i * 3 + k] = src.getComponent(i, k); g.setAttribute('color', new THREE.BufferAttribute(cc, 3));
  skin.material = mat({ std: true, rough: 0.95, alive: true, rim: 0.5, sss: 0.25, fragment: 'gl_FragColor.rgb*=.9;' }); skin.castShadow = skin.receiveShadow = true; skin.frustumCulled = false;
  const B = Object.fromEntries(skin.skeleton.bones.map((b) => [b.name, b])), base = Object.fromEntries(Object.entries(B).map(([k, b]) => [k, b.position.clone()]));
  // хутро: оболонки однієї сітки за один виклик
  const fg = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) fg.setAttribute(k, g.attributes[k]); fg.setIndex(g.index); const layers = { value: 1 }, fur = new THREE.SkinnedMesh(fg, mat({ std: true, rough: 0.95, alive: true, rim: 0.5, sss: 0.25, uniforms: { uLayers: layers }, vertex: v2 ? FURV2 : FURV, head: ['varying float vH;varying vec3 vB;float h3(vec3 p){p=fract(p*vec3(.1031,.1130,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}', 'vec3 fq=vB*125.;vec3 fc=floor(fq);float fh=h3(fc+7.);if(length(fract(fq)-.5)>.78-.5*vH||fh<vH*.93)discard;'], fragment: 'gl_FragColor.rgb*=mix(.86,1.08,vH);' }));
  fur.bind(skin.skeleton, skin.bindMatrix); fur.frustumCulled = false; fur.receiveShadow = true; skin.parent.add(fur); fur.position.copy(skin.position); fur.scale.copy(skin.scale);
  // обличчя
  const face = new THREE.Group(); face.position.set(0, -0.8, 0); B.head.add(face); const std = (color, rough, o = {}) => mat({ std: true, vc: false, color, rough, alive: true, ...o }), add = (geo, m, x = 0, y = 0, z = 0, to = face) => { const k = new THREE.Mesh(geo, m); k.position.set(x, y, z); to.add(k); return k; };
  const dark = std('#1a0f22', 0.12), white = new THREE.MeshBasicMaterial({ color: '#ffffff' }), iris = std('#5a3b86', 0.2, { glow: '#120a22' }), eyes = [-1, 1].map((s) => { const e = new THREE.Group(); if (v2) {
    const dome = new THREE.SphereGeometry(1, 28, 20, 0, 6.2832, 0, 1.5708).rotateX(Math.PI / 2), q = dome.attributes.position, uv = dome.attributes.uv; for (let i = 0; i < q.count; i++) uv.setXY(i, 0.5 + q.getX(i) * 0.5, 0.5 + q.getY(i) * 0.5); dome.scale(0.07, 0.091, 0.034);
    e.position.set(s * 0.145, 1.05, 0.262); e.rotation.set(-0.06, s * 0.42, 0); face.add(e); v2.eye ??= mat({ std: true, vc: false, rough: 0.12, map: eyeTex(), alive: true }); add(dome, v2.eye, 0, 0, 0, e); return e; }
    e.position.set(s * 0.137, 1.06, 0.262); e.rotation.y = s * 0.36; e.rotation.x = -0.05; face.add(e); add(S(1, 0.064, 0.083, 0.042), dark, 0, 0, 0, e); add(S(1, 0.047, 0.042, 0.02, 0, -0.026, 0.026), iris, 0, 0, 0, e); add(S(1, 0.021, 0.025, 0.01), white, 0.021 - s * 0.004, 0.032, 0.038, e); add(S(1, 0.0095, 0.0095, 0.006), white, -0.022, -0.03, 0.04, e); return e; });
  add(S(1, 0.04, 0.028, 0.026), std('#e87f8f', 0.38), 0, 0.988, 0.338); const mm = std(v2 ? '#6d3440' : '#8a4a55', 0.8), mz = v2 ? 0.026 : 0, mr = v2 ? 1.35 : 1; add(limb([[-0.052, 0.916, 0.318 + mz], [-0.03, 0.9, 0.334 + mz], [0, 0.913, 0.338 + mz], [0.03, 0.9, 0.334 + mz], [0.052, 0.916, 0.318 + mz]], 0.0062 * mr, 0.0062 * mr, 14, 6), mm); add(limb([[0, 0.965, 0.342 + mz * 0.5], [0, 0.938, 0.343 + mz], [0, 0.913, 0.339 + mz]], 0.005 * mr, 0.005 * mr, 6, 6), mm);
  // вирази обличчя: верхня повіка, усміхнена нижня щічка, рот. Настрій задає сцена: calm, joy, wonder, focus
  // сплячі очі гри: м'яка дуга замість сплющеного ока, яке здавалося сердитим
  const closed = v2 ? [] : eyes.map((e) => { const c = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.011, 8, 20, Math.PI * 0.8).rotateZ(Math.PI * 1.1), dark); c.position.copy(e.position); c.rotation.copy(e.rotation); c.translateZ(0.05); c.visible = false; face.add(c); return c; });
  let mood = null; if (v2) {
    const M = { calm: [0, 0, 0, 0], joy: [0, 0.62, 0.62, 0], wonder: [-0.06, 0, 0.7, 1], focus: [0.34, 0.12, 0, 0], sleepy: [0.6, 0.2, 0, 0] }, cur = [0, 0, 0, 0], skinC = std('#fbf3e8', 0.95), lids = eyes.map((e, i) => { const s = i ? 1 : -1, up = add(new THREE.SphereGeometry(1, 20, 10, 0, 6.2832, 0, 1.5708).scale(0.079, 0.1, 0.05), skinC, 0, 0, 0, e), lo = add(new THREE.SphereGeometry(1, 20, 10, 0, 6.2832, 0, 1.5708).scale(0.082, 0.07, 0.05), skinC, 0, 0, 0, e); return { s, up, lo }; });
    const mouth = new THREE.Group(); mouth.position.set(0, 0.9, 0.337); face.add(mouth); add(S(1, 0.036, 0.034, 0.02), std('#6b2433', 0.6), 0, -0.012, 0, mouth); add(S(1, 0.024, 0.014, 0.012), std('#f08c98', 0.5), 0, -0.03, 0.012, mouth);
    mood = (dt, mode, shut) => { const T = M[mode.sleep > 0.3 ? 'sleepy' : mode.mood] ?? M.calm; for (let i = 0; i < 4; i++) cur[i] = damp(cur[i], T[i], 9, dt); const [lid, cheek, open, round] = cur;
      for (const l of lids) { l.up.visible = lid > 0.02; l.up.position.set(0, 0.118 - lid * 0.13, -0.012); l.up.rotation.z = -l.s * lid * 0.28; l.lo.visible = cheek > 0.02; l.lo.position.set(0, -0.15 + cheek * 0.085, -0.008); l.lo.rotation.z = l.s * 0.12; l.lo.rotation.x = 0; }
      eyes.forEach((e) => { e.scale.x = 1 + round * 0.05; e.scale.y = (1 - shut * 0.9) * (1 + round * 0.07); }); mouth.visible = open > 0.03; mouth.scale.set((1.15 - round * 0.4) * Math.max(open, 0.01) * 1.25, Math.max(open, 0.01) * 1.3, 1); }; }
  // комір і брошка
  const col = new THREE.Group(); col.position.set(0, -0.6, 0); B.chest.add(col); const roll = new THREE.TorusGeometry(0.178, 0.062, 14, 36), rp = roll.attributes.position; for (let i = 0; i < rp.count; i++) { const a = Math.atan2(rp.getY(i), rp.getX(i)), k = 1 + 0.05 * Math.sin(a * 9) + 0.03 * Math.sin(a * 17); rp.setXYZ(i, rp.getX(i) * k * 1.06, rp.getY(i) * k, rp.getZ(i) * (0.9 + 0.12 * Math.sin(a * 7))); } roll.rotateX(Math.PI / 2); roll.computeVertexNormals();
  if (v2) {
    const cloth = mat({ std: true, rough: 0.85, detail: 'cloth', alive: true, rim: 0.3 }), leather = mat({ std: true, rough: 0.6, alive: true }), gold = std('#e3ad52', 0.28, { glow: '#2a1a06' }); add(v2.hood, cloth, 0, 0, 0, col); const bag = add(v2.satchel, leather, 0.235, 0.36, 0.13, col); bag.rotation.set(-0.1, 1.05, 0.06);
    add(limb([[-0.13, 0.72, 0.13], [-0.03, 0.62, 0.222], [0.1, 0.49, 0.232], [0.205, 0.4, 0.17]], 0.013, 0.013, 16, 6), std('#6b4329', 0.7), 0, 0, 0, col);
    add(new THREE.SphereGeometry(0.047, 20, 14).scale(1, 1.12, 0.4), gold, 0, 0.705, 0.268, col); add(new THREE.TorusGeometry(0.05, 0.009, 8, 28).scale(1, 1.12, 1), gold, 0, 0.705, 0.27, col); add(new THREE.OctahedronGeometry(0.036, 0).scale(0.75, 1.6, 0.75), std('#e9dcff', 0.08, { glow: '#6a4fb8' }), 0, 0.575, 0.272, col); add(new THREE.CylinderGeometry(0.004, 0.012, 0.045, 8), gold, 0, 0.638, 0.272, col);
  } else {
  const c1 = add(roll, std('#7a69cd', 0.75, { detail: 'soft', rim: 0.3 }), 0, 0.775, 0.012, col); c1.rotation.x = 0.1; add(new THREE.TorusGeometry(0.052, 0.013, 10, 28), std('#f0bd55', 0.25, { glow: '#2a1a06' }), 0, 0.735, 0.232, col); add(S(1, 0.043, 0.043, 0.024), std('#8fe0ff', 0.1, { glow: '#1c5f7d' }), 0, 0.735, 0.232, col); }
  const gh = halo(v2 ? '#cdb4ff' : '#8fdcff', 0.5, 0.4); gh.position.set(0, v2 ? 0.575 : 0.735, 0.27); col.add(gh);
  root.traverse((o) => { if (o.isMesh && o !== fur) { o.castShadow = o.receiveShadow = true; } });
  const cape = new Cape(!!v2); cape.sc = SC; const aura = halo('#ffe3b0', 3, 0); aura.position.y = 0.7; root.add(aura);
  const st = { ph: 0, wing: 0, sq: 0, sv: 0, lean: 0, roll: 0, t: 0, y: null, play: 0, tuck: 0, up: 0, blink: 2, look: 0, lookY: 0, foot: 0, dive: 0, air: 0, steps: 0, prone: 0, gait: 0, feet: [createFoot(-1), createFoot(1)] }, feet = st.feet, IM = new THREE.Matrix4(), V2 = new THREE.Vector3(), ears = ['L', 'R'].map((q) => ({ b: [1, 2, 3].map((k) => B['ear' + q + k]), s: q === 'L' ? -1 : 1, a: [0, 1, 2].map(() => ({ x: 0, z: 0, vx: 0, vz: 0 })) })), V = new THREE.Vector3(), M = new THREE.Matrix4(), sph = (v2 ? [0, 1, 2, 3, 4, 5, 6, 7] : [0, 1, 2, 3]).map(() => ({ x: 0, y: 0, z: 0, r: 0 })), prev = new THREE.Vector3();
  const tune = { body: 1, step: 1, squash: 1, halo: 1 }; // множники для debug-menu
  const rot = (k, x, y = 0, z = 0) => B[k].rotation.set(x, y, z);

  /** mode: {play, sleep 0..1, look: точка уваги}. Повертає кількість кроків за кадр. */
  function update(p, dt, mode) {
    const t = st.t += dt, sp = Math.hypot(p.vx, p.vz), run = clamp(sp / 7.2, 0, 1.5), rn = Math.min(run, 1), air = !p.grounded, sl = mode.sleep || 0, fs = Math.sin(p.yaw), fc = Math.cos(p.yaw), aF = p.ax * fs + p.az * fc, aR = p.ax * fc - p.az * fs; let steps = 0;
    const jump = Math.hypot(p.x - prev.x, p.z - prev.z) + Math.abs(p.y - prev.y) > 4; prev.set(p.x, p.y, p.z); if (jump) st.y = p.y;
    st.wing = damp(st.wing, p.gliding || (p.inDraft && air) || p.flapT < 0.42 ? 1 : 0, p.gliding ? 8 : 6, dt); if (st.wing < 0.004) st.wing = 0; st.play = damp(st.play, mode.play ? 1 : 0, 6, dt); st.air = damp(st.air, air ? 1 : 0, 14, dt); st.dive = damp(st.dive, p.diving ? 1 : 0, 5, dt); st.prone = damp(st.prone, p.gliding && !p.inDraft ? 1 : p.gliding ? 0.55 : 0, 5, dt);
    const flap = p.flapT < 0.5 ? Math.sin(p.flapT / 0.5 * Math.PI) : 0;
    // крок
    if (p.grounded && sp > 0.35) { const was = st.ph; st.ph += dt * Math.PI * 2 * cadence(sp).f * tune.step; steps = touches(was, st.ph); } else if (!air) st.ph = Math.round(st.ph / Math.PI) * Math.PI;
    const walk = p.grounded && sp > 0.35 && !p.swimming; st.gait = damp(st.gait, walk ? 1 : 0, walk ? 16 : 12, dt); const gw = st.gait * (1 - st.air), hop = p.grounded ? bounce(st.ph, cadence(sp).duty) * clamp(sp / 3) * tune.body : 0, sw = Math.sin(st.ph) * rn * (1 - st.air) * tune.body, cw = Math.cos(st.ph) * rn * (1 - st.air) * tune.body;
    // пружне стискання: присід, поштовх, удар об землю
    const goal = p.prep > 0 ? 0.3 : air && !p.gliding ? clamp(-Math.abs(p.vy) * 0.013, -0.13, 0) : p.recover > 0 ? 0.14 : -hop * 0.035; if (p.landT < dt * 1.5 && p.landV > 2) st.sv += Math.min(p.landV, 16) * 0.26; const n = Math.max(1, Math.ceil(dt / 0.008)); for (let i = 0; i < n; i++) { const h = dt / n; st.sv += ((goal - st.sq) * 330 - st.sv * 21) * h; st.sq = clamp(st.sq + st.sv * h, -0.22, 0.42); }
    st.lean = damp(st.lean, p.swimming ? 0.5 : air ? clamp(sp * 0.02 - p.vy * 0.012, -0.12, 0.3) : run * 0.17 + clamp(aF * 0.011, -0.24, 0.22), 9, dt); st.roll = damp(st.roll, p.gliding ? p.bank : clamp(p.bank * 0.9 - aR * 0.003, -0.3, 0.3), 9, dt);
    // корінь: згладжена висота, нахил за схилом
    st.y = st.y === null || air ? p.y : damp(st.y, p.y, 26, dt); if (Math.abs(st.y - p.y) > 0.35) st.y = p.y; root.position.set(p.x, st.y, p.z); const sF = Math.atan(p.tiltX * fs + p.tiltZ * fc), sR = Math.atan(p.tiltX * fc - p.tiltZ * fs); root.rotation.set(-sF * 0.42, p.yaw, sR * 0.42, 'YXZ');
    const g1 = st.wing, pr = st.prone, pitch = st.lean + pr * (1.12 + st.dive * 0.5 - clamp(p.vy * 0.06, 0, 0.5)) + sl * 0.2, br = Math.sin(t * 2.1) * 0.01; pivot.position.y = 0.55 + hop * 0.13 - st.sq * tune.squash * 0.34 - sl * 0.13 + pr * 0.18 - (p.swimming ? 0.05 + Math.sin(t * 2.4) * 0.05 : 0); pivot.rotation.set(pitch, 0, st.roll, 'YXZ'); pivot.scale.set(1 + st.sq * tune.squash * 0.42, 1 - st.sq * tune.squash * 0.72 + br, 1 + st.sq * tune.squash * 0.42);
    // торс і голова
    const look = mode.look && !sl ? Math.atan2(mode.look.x - p.x, mode.look.z - p.z) - p.yaw : 0, ly = clamp(Math.atan2(Math.sin(look), Math.cos(look)), -0.95, 0.95); st.look = damp(st.look, Math.abs(Math.atan2(Math.sin(look), Math.cos(look))) > 2 || pr > 0.3 ? 0 : ly * (1 - rn * 0.6), 4, dt);
    rot('hips', 0, -sw * 0.16, 0); rot('chest', rn * 0.05 + sl * 0.28 + Math.sin(t * 2.1) * 0.012, sw * 0.3 + st.look * 0.2, 0); const nod = Math.abs(cw) * 0.05; rot('head', -pitch * 0.72 + pr * 0.02 + nod + sl * 0.42 - st.play * 0.14 + clamp(p.vy * 0.012, -0.2, 0.1) * st.air, st.look * 0.75 - sw * 0.14, Math.sin(t * 2.9) * 0.09 * st.play - st.roll * 0.5 + Math.sin(t * 0.7) * 0.03 * (1 - rn));
    // лапи
    const tuck = st.air * (1 - pr), rise = clamp(p.vy / 9, -1, 1); ['L', 'R'].forEach((q, i) => { const s = i ? 1 : -1, w = s * sw, wc = s * cw;
      rot('arm' + q, (w * 0.95 - rn * 0.15) * (1 - g1) - tuck * (0.35 + Math.max(0, rise) * 0.9) * (1 - g1) - st.play * (1.35 + Math.sin(t * 5 + i * 1.5) * 0.35) - sl * 0.4, 0, s * (-0.42 * (1 - g1) * (1 - tuck * 0.9) + g1 * (0.62 - flap * 1.25) + tuck * 0.35 * (1 - g1) + st.play * 0.1));
      rot('fore' + q, -(0.35 + rn * 0.55) * (1 - g1) - st.play * 0.4, 0, s * g1 * (0.32 - flap * 0.3));
      const kick = pr * (0.75 + Math.sin(t * 3 + i * 2) * 0.06); rot('leg' + q, -w * 1.02 + (tuck * (rise > 0 ? 0.62 * rise : 0.75 * rise)) + kick + (p.swimming ? Math.sin(t * 9 + i * 3.14) * 0.6 : 0) - sl * 0.9 - (p.prep > 0 ? 0.25 : 0), 0, s * (0.03 + sl * 0.12)); const F = feet[i], G = F.t = placeFoot(F, p, sp, st.ph, jump || !walk); rot('foot' + q, clamp(w * 0.75 - Math.max(0, -wc) * 0.3, -0.7, 0.9) + tuck * (rise > 0 ? 0.55 : -0.3) + kick * 0.7 + sl * 0.7, 0, 0);
      B['leg' + q].position.copy(base['leg' + q]); B['leg' + q].position.y += Math.max(0, wc) * 0.055 * (1 - st.air) + st.sq * 0.18;
      if (gw > 0.01) { const th = -Math.asin(clamp((G.rx * fs + G.rz * fc) / 0.5, -0.9, 0.9)), L = B['leg' + q].rotation, K = B['foot' + q].rotation; L.x += (th - L.x) * gw; K.x += (-th - pitch - sF * 0.58 + G.swing * 0.55 - K.x) * gw; } });
    // лапа на опорі стоїть у точці світу: зсуваємо стегно рівно на різницю
    if (gw > 0.01) { root.updateMatrixWorld(true); IM.copy(B.hips.matrixWorld).invert(); ['L', 'R'].forEach((q, i) => { const G = feet[i].t, foot = V.setFromMatrixPosition(B['foot' + q].matrixWorld), to = V2.set(G.hx + G.rx, p.y + p.tiltX * (G.hx + G.rx - p.x) + p.tiltZ * (G.hz + G.rz - p.z) + 0.1 * SC + G.lift, G.hz + G.rz); to.lerp(foot, 1 - gw).applyMatrix4(IM).sub(foot.applyMatrix4(IM)); B['leg' + q].position.add(to); }); }
    rot('tail', Math.sin(t * 11) * 0.12 * rn, Math.sin(t * 8) * (0.12 + st.play * 0.4) * (rn + st.play), 0);
    // вуха: пружини, що відчувають прискорення й зустрічний вітер
    const wind = clamp(sp * 0.05, 0, 0.95) * (1 - pr * 0.35), vyw = clamp(p.vy * 0.045, -0.75, 0.6) * (1 - pr); for (const e of ears) { let px = -0.06 - wind * 0.55 - vyw * 0.42 - sl * 0.95 + (Math.sin(t * 0.9 + e.s * 2) > 0.985 ? 0.3 : 0) - st.play * 0.1, pz = -e.s * (0.03 + sl * 0.5 + Math.max(0, -vyw) * -0.12) + clamp(aR * 0.008, -0.3, 0.3); e.a.forEach((a, k) => { const K = [150, 95, 70][k], C = [11, 8, 6.2][k], tx = (k ? (e.a[k - 1].x * 0.42 - wind * 0.3 - (e.s > 0 && k === 1 ? 0.12 * (1 - rn) : 0)) : px) + (k ? Math.sin(t * (13 + k) + e.s) * 0.05 * wind : 0), tz = k ? e.a[k - 1].z * 0.4 : pz; for (let i = 0; i < n; i++) { const h = dt / n; a.vx += ((tx - a.x) * K - a.vx * C - clamp(aF, -30, 30) * 0.55 * (k + 1) * 0.4 + clamp(st.sv, -4, 4) * 1.1) * h; a.vz += ((tz - a.z) * K - a.vz * C) * h; a.x = clamp(a.x + a.vx * h, -1.25, 0.7); a.z = clamp(a.z + a.vz * h, -0.7, 0.7); } e.b[k].rotation.set(a.x, 0, a.z); }); }
    // очі
    st.blink -= dt; if (st.blink < -0.14) st.blink = 1.6 + Math.random() * 3.6; const shut = Math.max(sl > 0.25 ? 1 : 0, st.blink < 0 ? Math.sin(-st.blink / 0.14 * Math.PI) : 0, st.play * 0.3); eyes.forEach((e, i) => { e.scale.y = 1 - shut * 0.9; if (!v2) { closed[i].visible = sl > 0.25; e.visible = !closed[i].visible; } }); if (v2) mood(dt, mode, shut);
    // накидка
    root.updateMatrixWorld(true); M.multiplyMatrices(B.chest.matrixWorld, new THREE.Matrix4().makeTranslation(0, -0.6, 0)); const at = (b, x, y, z, r, i) => { V.set(x, y, z).applyMatrix4(b.matrixWorld); sph[i].x = V.x; sph[i].y = V.y; sph[i].z = V.z; sph[i].r = r * SC; }; at(B.hips, 0, 0.03, -0.01, 0.315, 0); at(B.chest, 0, 0.03, 0, 0.255, 1); at(B.tail, 0, 0.03, -0.06, v2 ? 0.215 * (1 - 0.55 * g1) : 0.175, 2); at(B.head, 0, 0.22, 0, 0.35, 3); if (v2) { const k = 1 - 0.7 * g1; at(B.armL, -0.05, -0.05, 0, 0.145 * k, 4); at(B.armR, 0.05, -0.05, 0, 0.145 * k, 5); at(B.foreL, -0.04, -0.04, 0, 0.13 * k, 6); at(B.foreR, 0.04, -0.04, 0, 0.13 * k, 7); }
    if (v2) B.tail.scale.setScalar(1 - 0.55 * g1); cape.floor = p.grounded ? st.y + 0.03 : -1e3; const drag = clamp(1 - g1 * 0.8); cape.update(dt, null, M, g1, flap, t, [-p.vx * drag * 1.35, 0, -p.vz * drag * 1.35], sph, jump || p.reset); p.reset = false;
    cape.mat.userData.glow.value.setRGB(0.3, 0.2, 0.09).multiplyScalar(g1 * 0.22 + flap * 0.6); if (cape.edge) cape.edge.value = g1 * (0.62 + 0.1 * Math.sin(t * 2.6)) + flap * 0.9; aura.material.opacity = (0.025 + g1 * 0.05 + flap * 0.25) * tune.halo; gh.material.opacity = (0.3 + 0.12 * Math.sin(t * 2) + p.beats * 0.05) * tune.halo; st.steps = steps; return steps;
  }
  return { root, cape: cape.m, update, st, tune, set furLayers(n) { fur.visible = n > 0; fg.instanceCount = Math.max(1, n); layers.value = Math.max(1, n); } };
}
const puffGeo = (c1, c2) => merge([part(paintSmooth(S(0.42, 1, 0.92, 0.98, 0, 0.38, 0), c1), 'body'), part(paintSmooth(S(0.27, 1, 0.9, 0.55, 0, 0.32, 0.23), c2), 'body'), part(paintSmooth(S(0.12, 1, 1, 1, 0, 0.3, -0.42), '#ffffff'), 'tail'),
  ...[-1, 1].flatMap((s) => { const ear = [s * 0.15, 0.68, 0], eye = [s * 0.14, 0.48, 0.37], paw = [s * 0.35, 0.45, 0.17]; return [
    part(paintSmooth(S(0.12, 0.75, 2.5, 0.42, 0, 0.26, 0).rotateZ(-s * 0.22).translate(...ear), c1), 'ear', ...ear), part(paintSmooth(S(0.07, 0.75, 2.6, 0.3, 0, 0.25, 0.04).rotateZ(-s * 0.22).translate(...ear), PINK), 'ear', ...ear),
    part(paintSmooth(S(0.05, 1, 1.25, 0.6, ...eye), '#2b1d3f'), 'eye', ...eye), part(paintSmooth(S(0.018, 1, 1, 0.6, s * 0.14 + 0.013, 0.507, 0.4), '#ffffff'), 'eye', ...eye), ...lids(s * 0.14, 0.48, 0.385, 0.045, '#2b1d3f'),
    part(paintSmooth(S(0.055, 1.1, 0.7, 0.4, s * 0.24, 0.39, 0.33), '#ff9fae'), 'cheek', s * 0.24, 0.39, 0.33), part(paintSmooth(S(0.09, 1, 0.6, 1.4, s * 0.19, 0.04, 0.12), '#ffffff'), 'foot', s * 0.19, 0.04, 0.04),
    part(paintSmooth(S(0.08, 0.85, 1.9, 0.85, s * 0.365, 0.325, 0.19), c1), 'paw', ...paw)]; }),
  part(paintSmooth(S(0.026, 1.2, 0.8, 0.8, 0, 0.425, 0.415), '#ff7f95'), 'body'), part(paintSmooth(new THREE.TorusGeometry(0.03, 0.008, 6, 12, Math.PI).rotateZ(Math.PI).translate(0, 0.392, 0.405), '#6b3a4e'), 'smile', 0, 0.38, 0.4), part(paintSmooth(S(0.05, 0.9, 1.1, 0.45, 0, 0.345, 0.392), '#8c2f4d'), 'mouth', 0, 0.385, 0.39)]);
const withRig = (m, u) => { m.userData.rig = u; return m; };
const RIG = rigVertex(1);
/** Хутро пухнастика: оболонки лише тих деталей, де росте шерсть; рухаються разом із тілом. */
const PUFFUR = (v) => RIG(v).replace('#include <common>', '#include <common>\nuniform float uLayers;varying float vH;varying vec3 vB;').replace('transformed=rigP;', 'transformed=rigP;{float hh=(float(gl_InstanceID)+1.)/uLayers;vH=hh;vB=position;float fl=.05*smoothstep(.05,.13,length(vec3(abs(position.x)-.14,position.y-.48,position.z-.37)))*smoothstep(.03,.1,distance(position,vec3(0.,.4,.41)));if(rig.w>.5&&rig.w<1.5)fl*=.3;transformed+=(objectNormal+vec3(0.,-.4,-.1)*hh)*fl*hh;}');
export function createPuff(i, layers = 0) {
  const uRig = rigUniform(), uLayers = { value: 1 }, g = puffGeo(['#ffffff', '#ffd3dc', '#fff0d8', '#ffc9a8', '#d9ccff'][i % 5], ['#ffc4cc', '#fff3f3', '#ffd9a0', '#fff0e0', '#fff6ff'][i % 5]), m = new THREE.Mesh(g, mat({ rim: 0.22, vertex: RIG, uniforms: { uRig } })); m.castShadow = true;
  const src = g.attributes, keep = []; for (let k = 0; k < src.position.count; k += 3) { const w = src.rig.getW(k), pink = src.color.getY(k) < src.color.getX(k) * 0.5; if ((w === 0 || w === 1 || w === 7 || w === 9) && !(pink && w === 1) && !(src.position.getZ(k) > 0.39 && Math.abs(src.position.getX(k)) < 0.05)) keep.push(k, k + 1, k + 2); }
  const f = new THREE.InstancedBufferGeometry(); for (const n in src) f.setAttribute(n, src[n]); f.setIndex(keep); const fur = new THREE.Mesh(f, mat({ rim: 0.3, vertex: PUFFUR, uniforms: { uRig, uLayers }, head: ['varying float vH;varying vec3 vB;float h3(vec3 p){p=fract(p*vec3(.1031,.1130,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}', 'vec3 fq=vB*95.;float fh=h3(floor(fq)+7.);if(length(fract(fq)-.5)>.8-.5*vH||fh<vH*.92)discard;'], fragment: 'gl_FragColor.rgb*=mix(.86,1.08,vH);' })); fur.frustumCulled = false; m.add(fur);
  m.userData.fur = (n) => { fur.visible = n > 0; f.instanceCount = uLayers.value = Math.max(1, n); }; m.userData.fur(layers); return withRig(m, uRig);
}
export function createSpark() {
  const uRig = rigUniform(), g = new THREE.Group(), m = withRig(new THREE.Mesh(puffGeo('#fff3c9', '#ffffff'), mat({ alive: true, glow: '#6e5326', rim: 0.6, vertex: RIG, uniforms: { uRig } })), uRig); m.scale.setScalar(0.42); m.position.y = -0.2; const h1 = halo('#ffdf9a', 2.6, 0.42), h2 = halo('#ffc56b', 1.2, 0.35); g.add(m, h1, h2); g.userData = { m, h1 }; return g;
}
