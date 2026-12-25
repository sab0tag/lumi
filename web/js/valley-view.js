// Нова географія долини очима гравця: скеля з аркою, струмок і водоспади, місток, забутий сад, очерет, гори на обрії.
// Де що стоїть, вирішує world.js; тут лише вигляд.
import * as THREE from 'three';
import { U, LIFE, mat, merge, paint, paintSmooth, xf, halo, shader } from './gfx.js';
import * as W from './world.js';
import { clump } from './foliage.js';
import { instanced, leafCloud, sectors, simplify } from './nature.js';
const { rng, noise, smooth, lerp, clamp } = W, col = (h) => new THREE.Color(h);

// ---------- вода, що тече ----------
/** Стрічка води вздовж русла. pts: [x, z, рівень]. Крутіша ділянка — біліша. */
export function ribbon(pts, w, fadeIn = 1, fadeOut = 1) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[2], p[1]))), L = c.getLength(), n = Math.ceil(L / 0.45), pos = [], a = [], idx = [], M = 6;
  for (let i = 0; i <= n; i++) {
    const p = c.getPointAt(i / n), t = c.getTangentAt(i / n), l = Math.hypot(t.x, t.z) || 1, nx = -t.z / l, nz = t.x / l, wide = w * (0.85 + 0.4 * noise(p.x * 0.35, p.z * 0.35)), fall = clamp(-t.y * 2.2), s = i / n * L, f = smooth(0, fadeIn, s) * smooth(0, fadeOut, L - s);
    for (let j = 0; j <= M; j++) { const k = j / M * 2 - 1; pos.push(p.x + nx * k * wide, p.y + 0.02, p.z + nz * k * wide); a.push(s, k, fall, f); if (i < n && j < M) { const q = i * (M + 1) + j, v = M + 1; idx.push(q, q + 1, q + v, q + 1, q + v + 1, q + v); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(a, 4)); g.setIndex(idx); return g;
}
export const brookMat = () => shader({ side: THREE.DoubleSide, vertexShader: 'attribute vec4 a;varying vec4 v;varying vec3 w;void main(){v=a;w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: `${LIFE}uniform sampler2D uNoise;uniform vec3 uSun,uSunC,uPlayer;uniform float uFlow,uLow;varying vec4 v;varying vec3 w;
  void main(){float e=abs(v.y),sp=.55+v.z*1.6;vec2 q=vec2(v.x*.16-uTime*.16*sp,v.y*.22);float a=texture2D(uNoise,q).r,b=texture2D(uNoise,q*vec2(2.3,2.6)-vec2(uTime*.12*sp,.3)).r,c=texture2D(uNoise,w.xz*.5+uTime*.03).a;
  vec3 V=normalize(cameraPosition-w),N=normalize(vec3((a-.5)*.9,1.,(b-.5)*.9));float f=.05+.95*pow(1.-max(dot(N,V),0.),4.);
  vec3 sky=mix(vec3(.12,.12,.3),mix(vec3(.5,.74,.94),vec3(1.,.68,.5),uLow),uDawn),deep=mix(vec3(.03,.08,.16),mix(vec3(.05,.34,.36),vec3(.2,.27,.3),uLow),uDawn);vec3 k=mix(deep+vec3(.03,.1,.07)*(b-.3),sky,clamp(f+.12,0.,.8));
  k+=uSunC*pow(max(dot(N,normalize(V+uSun)),0.),160.)*1.3;vec2 d=w.xz-uPlayer.xz;float l=length(d),near=smoothstep(1.6,.2,l)*smoothstep(1.2,.2,abs(w.y-uPlayer.y));
  float foam=smoothstep(.6-v.z*.42,.86-v.z*.2,a*.62+b*.5)*(.35+v.z)+smoothstep(.72,1.,e+(c-.5)*.35)*.5*smoothstep(.45,.65,b)+near*smoothstep(.4,1.,.5+.5*sin(l*11.-uTime*9.))*.6;
  k=mix(k,(mix(vec3(dot(uSunC,vec3(.333))),uSunC,.4)*.32+.34)*vec3(.95,1.,1.04),clamp(foam,0.,.9));float L=lifeAt(w);k=mix(vec3(dot(k,vec3(.33)))*vec3(.6,.7,1.1),k,L);
  gl_FragColor=vec4(k,smoothstep(1.,.78,e+(c-.5)*.22)*v.w*uFlow*clamp(.62+f*.4+foam,0.,.97));
  #include <colorspace_fragment>
  }` });
/** Падаюча вода: x, y, z — верхня крайка; a — куди дивиться; w — ширина; h — висота; out — як далеко відлітає. */
export function sheet({ x, y, z, a, w, h, out }) {
  const g = new THREE.PlaneGeometry(w, h, 8, 24), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = clamp(0.5 - p.getY(i) / h); p.setXYZ(i, p.getX(i) * (1 + v * 0.3), -v * h, out * Math.pow(v, 0.5) - (v < 0.02 ? 0.5 : 0)); } return xf(g, x, y, z, 0, a, 0);
}
export const fallMat = (soft) => shader({ side: THREE.DoubleSide, vertexShader: 'varying vec2 q;varying vec3 w;void main(){q=uv;w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: `${LIFE}uniform sampler2D uNoise;uniform float uFlow;uniform vec3 uSunC;varying vec2 q;varying vec3 w;
  void main(){float v=1.-q.y;vec2 p=vec2(q.x*.9,pow(v,.75)*${soft ? '2.4' : '.62'});float a=texture2D(uNoise,p*vec2(1.,.35)-vec2(0.,uTime*.3)).r,b=texture2D(uNoise,p*vec2(2.7,.5)-vec2(.3,uTime*.48)).r,s=smoothstep(.32,.68,a*.55+b*.5);
  float e=smoothstep(0.,.16,q.x+(b-.5)*.2)*smoothstep(1.,.84,q.x+(a-.5)*.2);vec3 c=mix(vec3(.4,.72,.88),vec3(.93,1.,1.06),s*.9+smoothstep(.75,1.,v)*.4)*mix(vec3(dot(uSunC,vec3(.333))),uSunC,.35)*.3+mix(vec3(.12,.2,.28),vec3(.3,.4,.44),s);
  gl_FragColor=vec4(c,e*(.5+.45*s)*uFlow*step(v,uFlow*1.02)${soft ? '*smoothstep(1.,.35,v)' : ''});
  #include <colorspace_fragment>
  }` });

function water(root) {
  const S = W.CLIFF, F = [{ x: S.x + 4.1 * S.s, y: S.y + 5.35 * S.s, z: S.z + 2.35 * S.s, a: 0, w: 2.6, h: 5.35 * S.s + 0.2, out: 1.1 }, { x: S.x + 1.75 * S.s, y: S.y + 4.85 * S.s, z: S.z + 2.55 * S.s, a: -0.1, w: 1.1, h: 4.85 * S.s + 0.2, out: 0.9 }];
  const top = [...W.BROOK.slice(0, -1), [F[0].x - 0.2, -5.2, 7.75], [F[0].x, F[0].z - 1.3, 7.72], [F[0].x, F[0].z + 0.15, F[0].y + 0.1]], E = W.OUTLET[W.OUTLET.length - 1], B = W.OUTLET[W.OUTLET.length - 2], dx = E[0] - B[0], dz = E[1] - B[1], l = Math.hypot(dx, dz), ea = Math.atan2(E[1], E[0]), R = W.edge(ea);
  const lip = [Math.cos(ea) * (R + 0.2), Math.sin(ea) * (R + 0.2)], out = [...W.OUTLET, [lip[0], lip[1], E[2] - 0.5]];
  const streams = [ribbon(top, W.BROOK_W * 1.35, 1.5, 0.3), ribbon(out, W.BROOK_W * 1.55, 3, 0.2)];
  // острівці з водоспадами теж мають джерело: чашу й коротку протоку до краю
  for (const o of W.ISLETS.filter((k) => k.fall)) { const a = Math.atan2(-o.z, -o.x) + 0.55, r = W.isletRim(o, a), at = (d) => { const x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d; return [x, z, W.isletTop(o, x, z) + 0.05]; }; streams.push(ribbon([at(r * 0.45), at(r * 0.65), at(r * 0.85), at(r * 0.99)], 1.05, 0.8, 0.1)); }
  const m = new THREE.Mesh(merge(streams), brookMat()); m.renderOrder = 2; m.frustumCulled = false; root.add(m);
  const near = new THREE.Mesh(merge(F.map(sheet)), fallMat(false)), far = new THREE.Mesh(sheet({ x: lip[0], y: E[2] - 0.45, z: lip[1], a: Math.atan2(dx / l, dz / l), w: 4, h: 40, out: 4.5 }), fallMat(true)); for (const q of [near, far]) { q.renderOrder = 3; q.frustumCulled = false; root.add(q); }
  // водяний пил біля підніжжя
  const mist = []; for (const f of F) for (let k = 0; k < 6; k++) { const s = halo('#ffffff', 1.4, 0); s.material.blending = THREE.NormalBlending; s.renderOrder = 4; s.userData = { x: f.x + (k / 5 - 0.5) * f.w * 1.4, z: f.z + f.out + 0.3, w: f.w, p: k * 1.7 }; root.add(s); mist.push(s); }
  return { falls: F, draw(t) { for (const s of mist) { const u = s.userData, k = (t * 0.26 + u.p * 0.37) % 1; s.position.set(u.x, W.POND.level + 0.2 + k * 1.5, u.z + k * 0.7); s.scale.setScalar((1 + k * 2.4) * (0.6 + u.w * 0.35)); s.material.opacity = 0.3 * Math.sin(k * 3.14) * U.uFlow.value; s.visible = U.uFlow.value > 0.05; } } };
}

// ---------- камінь: скеля, місток, сад ----------
const moss = col('#7d9a45'), stoneA = col('#b9aea4'), stoneB = col('#8d8894'), mossy = (k = 0.5) => (x, y, z, c) => c.copy(stoneB).lerp(stoneA, noise(x * 1.7 + 3, z * 1.7 + y)).lerp(moss, k * smooth(0.45, 0.75, noise(x * 1.3 + 20, z * 1.3 + y * 0.7)));
/** Тесаний, але старий камінь: ребра збиті, грані нерівні. */
function block(w, h, d, seed) { const g = new THREE.BoxGeometry(w, h, d, 4, 3, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = (q) => noise(x * 3 + seed + q, y * 3 + z * 3 + q * 2) - 0.5, r = 1 - 0.1 * (Math.abs(x / w) + Math.abs(y / h) + Math.abs(z / d) - 0.6); p.setXYZ(i, x * r + n(1) * 0.09, y * r + n(5) * 0.07, z * r + n(9) * 0.09); } g.computeVertexNormals(); return g; }
/** Плаский обкатаний валун. */
function slab(rx, ry, rz, seed) { const g = new THREE.SphereGeometry(1, 28, 18), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), sq = (v) => Math.sign(v) * Math.abs(v) ** 0.62, k = 0.9 + 0.28 * noise(x * 1.6 + seed, z * 1.6 + y + seed); p.setXYZ(i, sq(x) * rx * k, sq(y) * ry * (0.95 + 0.1 * k), sq(z) * rz * k); } g.computeVertexNormals(); return g; }
function stonework(root, G) {
  const S = W.CLIFF, rock = mat({ std: true, detail: 'rock', rough: 0.9 }), put = (g, m, hi) => { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; root.add(q); return q; };
  { const l = new THREE.LOD(); for (const [n, d] of [['cliff', 0], ['cliff_lo', 34]]) if (G[n]) { const q = new THREE.Mesh(G[n], rock); q.castShadow = q.receiveShadow = true; l.addLevel(q, G.cliff ? d && 19 : 0, 0.06); } l.position.set(S.x, S.y, S.z); l.scale.setScalar(S.s); root.add(l); }
  // місток: клинчасті камені по дузі, збиті бильця, береги під ними
  const B = W.BRIDGE, L = [], yaw = Math.atan2(-B.dz, B.dx), r = rng(61); for (let i = 0; i < 13; i++) { const u = (i / 12 - 0.5) * 2 * B.l, y = B.h - 0.95 * (u / B.l) ** 2, tilt = -Math.atan(1.9 * u / B.l / B.l); L.push(xf(block(0.78, 0.5, B.w * 2.1, i), u, y - 0.26, (r() - 0.5) * 0.06, 0, 0, tilt)); for (const s of [-1, 1]) if (!(s > 0 && i > 5 && i < 9)) L.push(xf(block(0.66, 0.42 + r() * 0.16, 0.3, i + 30), u, y + 0.16, s * B.w * 1.02, 0, (r() - 0.5) * 0.1, tilt)); }
  for (const s of [-1, 1]) for (const z of [-1, 1]) L.push(xf(block(0.62, 1.5, 0.62, s + z * 3), s * B.l * 0.98, 0.95, z * B.w * 1.06, 0, 0.1 * z, 0.05 * s)); for (const s of [-1, 1]) L.push(xf(block(1.8, 2.2, B.w * 2.3, s * 7), s * B.l * 0.82, -0.62, 0));
  const dry = [], bg = xf(merge(L.map((g) => paintSmooth(g, mossy(0.75)))), B.x, 0, B.z, 0, yaw, 0); put(bg, rock);
  // камені, що випали з билець, лежать у воді
  const D = []; for (const [u, v, a] of [[0.4, 1.9, 0.6], [1.3, 2.3, 1.4], [-0.6, 2.7, 2.2]]) { const x = B.x + B.dx * u - B.dz * v, z = B.z + B.dz * u + B.dx * v; D.push(xf(paintSmooth(block(0.7, 0.45, 0.4, a * 5), mossy(1)), x, W.terrainRaw(x, z) + 0.12, z, 0.3, a, 0.4)); }
  // сад: колони, що вже давно нічого не тримають
  for (const c of W.COLUMNS) { const h = c.h, g = new THREE.CylinderGeometry(0.3, 0.36, h, 14, 7), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i) + h / 2, k = 1 + 0.05 * Math.cos(a * 12) + 0.12 * (noise(a * 2 + c.a, y * 2) - 0.5); p.setXYZ(i, p.getX(i) * k, y > h - 0.05 ? h - 0.35 * noise(a + c.a * 3, 4) : y, p.getZ(i) * k); } g.computeVertexNormals(); D.push(xf(paintSmooth(g, mossy(0.6)), c.x, c.y - 0.1, c.z, 0.03 * Math.sin(c.a), 0, 0.04 * Math.cos(c.a)), xf(paintSmooth(block(1.05, 0.3, 1.05, c.a), mossy(0.9)), c.x, c.y + 0.05, c.z, 0, c.a, 0)); if (h > 2.8) D.push(xf(paintSmooth(block(0.95, 0.28, 0.95, c.a + 4), mossy(0.7)), c.x, c.y + h - 0.02, c.z, 0, c.a, 0)); }
  { const a = W.COLUMNS[4], g = new THREE.CylinderGeometry(0.29, 0.34, 2.1, 14, 4).rotateZ(1.571); D.push(xf(paintSmooth(g, mossy(0.9)), a.x + 1.5, a.y + 0.25, a.z + 0.6, 0, 0.5, 0.05)); }
  // камінь, на якому сидять, дивлячись удалину
  { const s = W.SEAT; D.push(xf(paintSmooth(slab(1.05, 0.34, 0.68, 7), mossy(0.8)), s.x, s.y + 0.2, s.z, 0, W.LOOKOUT.yaw, 0.03)); }
  dry.push(put(merge(D), rock));
  // співочі плити
  const glow = W.CHIMES.map((c, i) => { const m = mat({ std: true, detail: 'rock', glow: '#000000' }), g = block(0.42, c.h, 0.24, i * 9), q = put(paintSmooth(xf(g, 0, c.h / 2 - 0.1, 0), mossy(0.35)), m); q.position.set(c.x, c.y, c.z); q.rotation.y = Math.atan2(W.GARDEN.x - 1 - c.x, W.GARDEN.z + 0.6 - c.z); const h = halo('#9fe8ff', 1.7, 0); h.position.set(c.x, c.y + c.h * 0.7, c.z); root.add(h); return { c, m, q, h }; }), hot = col('#3fb4d8');
  dry.push(...glow.map((o) => o.q)); return { dry, draw(dt, t) { for (const o of glow) { const k = o.c.ring; o.c.ring = Math.max(0, k - dt / 2.4); o.m.userData.glow.value.copy(hot).multiplyScalar(k * k * 0.9); o.h.material.opacity = k * 0.8; o.h.visible = k > 0.01; o.q.rotation.z = Math.sin(t * 34) * 0.012 * k; } } };
}

/** Жмут очерету з рогозом. */
export function reedGeo() {
  const P = [], C = [], N = [], tri = (a, b, c, k, q) => { P.push(...a, ...b, ...c); for (const v of [k, k, q]) C.push(...v); for (let i = 0; i < 3; i++) N.push(0.2, 0.95, 0.2); }; for (let i = 0; i < 7; i++) { const a = i * 2.4, x = Math.cos(a) * 0.05 * i, z = Math.sin(a) * 0.05 * i, h = 0.85 + (i * 7 % 5) * 0.14, lx = Math.cos(a) * 0.2, lz = Math.sin(a) * 0.2, w = 0.022, m = [x + lx * 0.3, h * 0.6, z + lz * 0.3]; tri([x - w, 0, z], [x + w, 0, z], [m[0] + w, m[1], m[2]], [0.16, 0.27, 0.08], [0.33, 0.46, 0.15]); tri([x - w, 0, z], [m[0] + w, m[1], m[2]], [m[0] - w, m[1], m[2]], [0.2, 0.32, 0.1], [0.33, 0.46, 0.15]); tri([m[0] - w, m[1], m[2]], [m[0] + w, m[1], m[2]], [x + lx, h, z + lz], [0.33, 0.46, 0.15], [0.62, 0.66, 0.28]); }
  for (const [x, z, h] of [[0.06, 0.02, 1.25], [-0.09, 0.1, 1.05]]) { tri([x - 0.008, 0, z], [x + 0.008, 0, z], [x, h, z], [0.3, 0.38, 0.14], [0.45, 0.45, 0.2]); for (let i = 0; i < 5; i++) { const a = i * 1.2566, b = a + 1.2566, q = 0.032, A = [x + Math.cos(a) * q, h - 0.2, z + Math.sin(a) * q], D = [x + Math.cos(b) * q, h - 0.2, z + Math.sin(b) * q]; tri(A, D, [D[0], h, D[2]], [0.23, 0.12, 0.05], [0.34, 0.19, 0.09]); tri(A, [D[0], h, D[2]], [A[0], h, A[2]], [0.23, 0.12, 0.05], [0.34, 0.19, 0.09]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
}
// ---------- зелень, що тримається каменю й води ----------
function greenery(root) {
  const r = rng(88), ivy = [], fl = [], add = (x, y, z, R, n) => clump(ivy, r, [x, y, z, R], [x, y - 0.4, z], n, 0.42, '#456f2c', '#a6bb50', 0.7);
  for (const c of W.COLUMNS) if (c.h > 1) { const n = 2 + (c.h | 0); for (let i = 0; i < n; i++) { const a = c.a + i * 1.1, y = c.y + (i + 0.3) / n * c.h; add(c.x + Math.cos(a) * 0.34, y, c.z + Math.sin(a) * 0.34, 0.34, 9); } clump(fl, r, [c.x, c.y + 0.2, c.z, 0.6], [c.x, c.y - 0.5, c.z], 6, 0.3, '#a98be8', '#e3d4ff'); }
  { const S = W.CLIFF; for (let i = 0; i < 34; i++) { const x = S.x + (r() * 15 - 6.5) * S.s; if (Math.abs(x - S.x - 4.1 * S.s) < 2 || Math.abs(x - S.x - 1.75 * S.s) < 1.1) continue; let z = S.z + 4.4; while (z > S.z && !(W.cliffTop(x, z) > S.y + 2)) z -= 0.2; const top = W.cliffTop(x, z); if (!Number.isFinite(top)) continue; const n = 1 + (r() * 4 | 0); for (let k = 0; k < n; k++) add(x + (r() - 0.5) * 0.4, top - 0.05 - k * 0.55, z + 0.15 + k * 0.05, 0.62 - k * 0.09, 11); } }
  { const B = W.BRIDGE; for (const [u, v] of [[-3.6, 1.35], [-2.6, 1.42], [3.4, -1.4], [3.9, 1.35], [-1, -1.45], [1.6, 1.4]]) { const x = B.x + B.dx * u - B.dz * v, z = B.z + B.dz * u + B.dx * v, y = B.h - 0.95 * (u / B.l) ** 2; add(x, y + 0.1, z, 0.36, 10); add(x, y - 0.4, z, 0.3, 8); } }
  leafCloud(root, ivy, { grow: 0.7, size: 40 }); leafCloud(root, fl, { grow: 0.1, size: 40, tex: 'blossom', shadow: false });
  // очерет і рогіз там, де вода мілка
  const g = reedGeo(), list = []; for (let k = 0; k < 9000 && list.length < 230; k++) { const out = k % 4 === 0, q = out ? W.OUTLET[(r() * W.OUTLET.length) | 0] : [W.POND.x, W.POND.z], a = r() * 6.283, d = out ? 1 + r() * 1.8 : 8 + r() * 7, x = q[0] + Math.cos(a) * d, z = q[1] + Math.sin(a) * d, y = W.terrainRaw(x, z), lvl = out ? W.flow(x, z).y : W.POND.level; if (y > lvl + 0.12 || y < lvl - 0.42 || z < 2.5 && !out || W.pathDist(x, z) < 1.8 || noise(x * 0.35, z * 0.35 + 7) < 0.44 || Math.hypot(x - W.STONES[0].x, z - W.STONES[0].z) < 6) continue; list.push({ x, z, y, s: 0.7 + r() * 0.5, a: r() * 6.28, t: r() }); }
  sectors(root, g, mat({ side: THREE.DoubleSide, wind: 0.13, bend: true, flat: true, sss: 0.5, grow: 0.3 }), list, (o, d, c) => { d.position.set(o.x, o.y - 0.03, o.z); d.rotation.y = o.a; d.scale.setScalar(o.s); c.setScalar(0.85 + o.t * 0.4); }, { far: 60, size: 20 });
}

// ---------- обрій ----------
/** Два пасма гір над хмарами. Світ більший за долину, хоча туди не дійти. */
export function mountains(root, { hole = '', flip = 1, k: tall = 1 } = {}) {
  const pos = [], idx = [], add = (r0, r1, rows, segs, high, seed) => { const base = pos.length / 3; for (let i = 0; i <= rows; i++) for (let j = 0; j <= segs; j++) { const a = j / segs * 6.28319, t = i / rows, R = lerp(r0, r1, t) + 26 * (noise(Math.cos(a) * 4 + seed, Math.sin(a) * 4) - 0.5), x = Math.cos(a) * R, z = Math.sin(a) * R, rid = (f, q) => 1 - Math.abs(noise(x * f + seed + q, z * f + q) * 2 - 1), sun = Math.atan2(-0.65, 0.76), gap = 1 - 0.72 * Math.exp(-((Math.atan2(Math.sin(a - sun), Math.cos(a - sun)) / 0.34) ** 2)), mass = 0.25 + 0.95 * smooth(0.3, 0.75, noise(Math.cos(a) * 2.3 + seed * 2, Math.sin(a) * 2.3 + seed)), h = (rid(0.011, 1) * 0.55 + rid(0.027, 9) * 0.3 + rid(0.066, 21) * 0.15) ** 1.6; pos.push(x, -62 + Math.max(0, Math.sin(t * 3.1416)) ** 0.8 * high * mass * gap * (0.35 + h * 1.15), z); if (i < rows && j < segs) { const k = base + i * (segs + 1) + j, w = segs + 1; idx.push(k, k + w, k + 1, k + 1, k + w, k + w + 1); } } };
  add(330, 440, 12, 260, 128 * tall, 5); add(470, 640, 14, 300, 235 * tall, 31);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, shader({ transparent: false, depthWrite: true, side: THREE.DoubleSide, vertexShader: `varying vec3 n,w;void main(){n=normal;w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position*vec3(1.,${flip}.,1.),1.);}`, fragmentShader: `uniform sampler2D uNoise;uniform vec3 uDay;uniform float uDawn,uLow;varying vec3 n,w;void main(){${hole}vec3 N=normalize(n);if(N.y<0.)N=-N;float D=length(w.xz),a=texture2D(uNoise,w.xz*.006+w.y*.004).r,b=texture2D(uNoise,w.xz*.021+w.y*.013).r,l=max(0.,dot(N,uDay))*.8+N.y*.25;
    vec3 rock=mix(vec3(.2,.27,.4),vec3(.52,.55,.6),a*.6+b*.5),green=mix(vec3(.13,.28,.2),vec3(.3,.46,.26),b);vec3 c=mix(rock,green,smoothstep(.62,.86,N.y+(a-.5)*.4)*smoothstep(60.,5.,w.y));c=mix(c,vec3(.93,.96,1.),smoothstep(56.,86.,w.y+(b-.5)*46.)*smoothstep(.35,.6,N.y));c*=.42+l*1.05;
    vec2 v=normalize(w.xz);float gl=pow(max(dot(v,normalize(uDay.xz)),0.),2.);vec3 air=mix(vec3(.3,.21,.42),mix(vec3(.6,.79,.94),mix(vec3(.86,.58,.62),vec3(1.,.62,.36),gl),uLow),uDawn);c=mix(vec3(.12,.11,.27)*(.6+l),c*mix(vec3(1.),vec3(1.12,.82,.78),uLow),uDawn);
    float f=mix(.5,.74,smoothstep(380.,540.,D));f=max(f,smoothstep(-8.,-40.,w.y+(a-.5)*26.));gl_FragColor=vec4(mix(c,air,f),1.);
    #include <colorspace_fragment>
    }` })); m.frustumCulled = false; m.renderOrder = 4; root.add(m); return m;
}
export function buildLand(root, G) {
  const w = water(root), s = stonework(root, G); greenery(root); const hills = mountains(root);
  return { hills, dry: s.dry, falls: w.falls, draw(t, dt) { U.uFlow.value = smooth(-3.4, -0.9, W.POND.now); w.draw(t); s.draw(dt, t); } };
}
