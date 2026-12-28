// Звірята: тіло з хутром, блискучі очі, живі рухи — дихання, погляд, вуха, хвіст, кліпання. Моделі: tools/build-homes.js, опис: beast-shapes.js.
import * as THREE from 'three';
import { mat, paintSmooth, merge } from './gfx.js';
import { BEASTS, wingAt } from './beast-shapes.js';
import { damp, clamp, smooth, rng } from './world.js';
const f3 = (v) => `vec3(${v.map((k) => k.toFixed(3)).join(',')})`;
/** Точки обертання вписані в шейдер, тож кожна порода має свій: інакше рушій узяв би готовий від іншої. */
const named = (B, part, f) => { f.toString = () => part + JSON.stringify(B); return f; };
/** Згинає тіло у вершинному шейдері. w — чия це вершина: голова, хвіст, вухо (зі знаком боку), око. */
const pose = (B, eyes) => named(B, eyes ? 'eyes' : 'skin', (s) => s.replace('#include <common>', `#include <common>
    attribute vec4 w;${eyes ? 'attribute vec3 o;' : ''}uniform vec4 uB[3];
    void tw(inout vec2 a,float k){float c=cos(k),q=sin(k);a=vec2(c*a.x-q*a.y,q*a.x+c*a.y);}
    void beast(inout vec3 p,inout vec3 n){
      ${eyes ? 'if(w.w>.5){float k=w.w<1.5?max(.06,uB[1].w):w.w<2.5?step(uB[1].w,.12)*step(.5,uB[2].y):step(uB[1].w,.12)*step(uB[2].y,.5);p=o+(p-o)*(w.w<1.5?vec3(1.,k,step(.13,uB[1].w)*.9+.1):vec3(k));}' : ''}
      float s=w.z<0.?-1.:1.,e=abs(w.z);if(e>.001){vec3 O=${f3(B.ear)}*vec3(s,1.,1.);vec3 q=p-O;float a=(s<0.?uB[1].y:uB[1].z)*e;tw(q.xy,-s*a);tw(n.xy,-s*a);tw(q.yz,-abs(a)*.35);p=O+q;}
      if(w.y>.001){vec3 q=p-${f3(B.tail)};tw(q.xz,uB[1].x*w.y);tw(n.xz,uB[1].x*w.y);tw(q.yz,uB[2].w*w.y);p=q+${f3(B.tail)};}
      if(w.x>.001){vec3 q=p-${f3(B.neck)};tw(q.xz,-uB[0].x*w.x);tw(n.xz,-uB[0].x*w.x);tw(q.yz,uB[0].y*w.x);tw(n.yz,uB[0].y*w.x);tw(q.xy,uB[0].z*w.x);tw(n.xy,uB[0].z*w.x);p=q+${f3(B.neck)};}
      float br=uB[0].w*(1.-w.x)*(1.-w.y)*smoothstep(.05,.35,p.y/${B.top.toFixed(2)});p.xz*=1.+br;p.x+=uB[2].x*p.y*p.y*.12;
    }`)
  .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 bP=position;beast(bP,objectNormal);')
  .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=bP;'));
/** Оболонки хутра: довжина — з моделі, волоски нахилені вниз і назад. */
const FUR = (B) => named(B, 'fur', (s) => pose(B)(s).replace('#include <common>', '#include <common>\nuniform float uLayers;attribute float hair;varying float vH;varying vec3 vB;')
  .replace('transformed=bP;', 'transformed=bP;{float hh=(float(gl_InstanceID)+1.)/uLayers;vH=hair<.03?2.:hh;vB=position;transformed+=(objectNormal+vec3(0.,-.45,-.15)*hh)*hair*.06*hh;}'));
const HEAD = (d) => ['varying float vH;varying vec3 vB;float h3(vec3 p){p=fract(p*vec3(.1031,.1130,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}', `vec3 fq=vB*${d.toFixed(1)};float fh=h3(floor(fq)+7.);if(vH>1.5||length(fract(fq)-.5)>.8-.5*vH||fh<vH*.92)discard;`];
const col = (g, c) => paintSmooth(g, c), tag = (g, o, w) => { const n = g.attributes.position.count, a = new Float32Array(n * 4), b = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a.set(w, i * 4); b.set(o, i * 3); } g.setAttribute('w', new THREE.BufferAttribute(a, 4)); g.setAttribute('o', new THREE.BufferAttribute(b, 3)); return g; };
/** Очі, відблиски, дужки заплющених очей і ніс. */
function eyesGeo(B) {
  const q = [], [x, y, z, r, turn] = B.eye; for (const s of [-1, 1]) {
    const O = [s * x, y, z], put = (g, k) => tag(g.rotateY(s * turn).translate(...O), O, [1, 0, 0, k]);
    q.push(put(col(new THREE.SphereGeometry(r, 20, 14).scale(1, 1.22, 0.6), '#1c1018'), 1), put(col(new THREE.SphereGeometry(r * 0.72, 16, 10).scale(1, 0.7, 0.5).translate(0, -r * 0.42, r * 0.3), '#6b3f2a'), 1));
    for (const [u, v, k] of [[0.3, 0.5, 0.3], [-0.32, -0.38, 0.14]]) q.push(put(col(new THREE.SphereGeometry(r * k, 10, 8).scale(1, 1.1, 0.5).translate(r * u, r * v, r * 0.55), '#ffffff'), 1));
    for (const k of [2, 3]) q.push(put(col(new THREE.TorusGeometry(r * 0.95, r * 0.2, 6, 14, Math.PI * 0.86).rotateZ(Math.PI * 0.07 + (k === 3 ? Math.PI : 0)).translate(0, k === 3 ? r * 0.35 : -r * 0.35, r * 0.28), '#2b1720'), k));
  }
  if (B.nose) q.push(tag(col(new THREE.SphereGeometry(B.nose[2], 14, 10).scale(1.25, 0.9, 0.8).translate(0, B.nose[0], B.nose[1]), '#2a171c'), [0, 0, 0], [1, 0, 0, 0]), tag(col(new THREE.SphereGeometry(B.nose[2] * 0.3, 8, 6).scale(1.4, 0.7, 0.6).translate(B.nose[2] * 0.3, B.nose[0] + B.nose[2] * 0.5, B.nose[1] + B.nose[2] * 0.55), '#cdb8c0'), [0, 0, 0], [1, 0, 0, 0]));
  return merge(q);
}
/** Голки їжачка: ростуть зі спинки назад, темні біля шкіри, світлі на кінчику. */
function quills(many) {
  const q = [], r = rng(17), n = many ? 420 : 190, dark = new THREE.Color('#4b3226'), mid = new THREE.Color('#8b6144'), tip = new THREE.Color('#f3dcb4'), up = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion(), d = new THREE.Vector3();
  for (let i = 0; i < n * 2 && q.length < n; i++) { const u = 1 - (i + 0.5) / n / 1.02, a = i * 2.39996, s = Math.sqrt(Math.max(0, 1 - u * u)), x = Math.cos(a) * s, z = Math.sin(a) * s, y = u; if (u < -0.62 || z > 0.42 + 0.32 * y || z > 0.18 && y < 0.35 && Math.abs(x) < 0.86) continue; const L = (0.2 + r() * 0.07) * (z > 0.2 ? 0.72 : 1) * (y < -0.1 ? 0.8 : 1), g = new THREE.ConeGeometry(many ? 0.026 : 0.036, L, 5, 2).translate(0, L * 0.42, 0);
    paintSmooth(g, '#fff'); const p = paintSmooth(g, (px, py, pz, c) => { const k = py / L + 0.08; c.copy(dark).lerp(mid, smooth(0, 0.5, k)).lerp(tip, smooth(0.55, 0.95, k)); }); p.applyQuaternion(Q.setFromUnitVectors(up, d.set(x + (r() - 0.5) * 0.25, y * 0.8 + 0.22 + (r() - 0.5) * 0.2, z - 0.62).normalize())).translate(x * 0.4, 0.44 + y * 0.4, -0.06 + z * 0.42); q.push(p); }
  return merge(q);
}
const cache = new WeakMap();
/** Геометрія породи: спільна для всіх звірят цього виду на мапі. */
function parts(kind, G, many) {
  const key = G[kind] ?? G[kind + '_lo'], old = cache.get(key); if (old) return old; const B = BEASTS[kind], skin = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) skin.setAttribute(k, key.attributes[k]); skin.setIndex(key.index);
  const weigh = (g) => { const p = g.attributes.position, a = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = B.isTail(x, y, z), wing = kind === 'bird' ? wingAt(x, y, z) : 0; a.set([B.isHead(x, y, z) * (1 - t), t, B.isEar(x, y, z, wing) * (1 - t) * (x < 0 ? -1 : 1), 0], i * 4); } g.setAttribute('w', new THREE.BufferAttribute(a, 4)); return g; };
  weigh(skin); const fur = new THREE.InstancedBufferGeometry(); for (const k in skin.attributes) fur.setAttribute(k, skin.attributes[k]); fur.setIndex(skin.index); fur.setAttribute('hair', new THREE.InterleavedBufferAttribute(key.userData.alpha, 1, 3, true));
  const out = { B, skin, fur, eyes: eyesGeo(B), quills: kind === 'hog' ? weigh(quills(many)) : null }; cache.set(key, out); return out;
}
/**
 * Звірятко. alive — кольорове й тоді, коли світ ще спить; fur — шарів хутра (0 — без нього).
 * update(dt, t, {look: куди дивитися, joy: 0…1, sleep: 0…1, cam}) рухає його.
 */
export function createBeast(kind, G, { alive = true, fur = 0, seed = 1, tint } = {}) {
  const S = parts(kind, G, fur > 4), { B } = S, root = new THREE.Group(), uB = { value: [new THREE.Vector4(), new THREE.Vector4(0, 0, 0, 1), new THREE.Vector4()] }, layers = { value: Math.max(1, fur) }, base = { std: true, rough: 0.92, alive, rim: 0.4, sss: 0.2, color: tint };
  const add = (g, m, shadow = true) => { const o = new THREE.Mesh(g, m); o.castShadow = shadow; o.receiveShadow = true; o.frustumCulled = false; root.add(o); return o; }, V = pose(B); add(S.skin, mat({ ...base, vertex: V, uniforms: { uB } })); add(S.eyes, mat({ std: true, rough: 0.16, alive, vertex: pose(B, true), uniforms: { uB } }), false); if (S.quills) add(S.quills, mat({ ...base, rough: 0.7, vertex: V, uniforms: { uB } }));
  let coat = null; if (fur) { S.fur.instanceCount = fur; coat = add(S.fur, mat({ ...base, vertex: FUR(B), uniforms: { uB, uLayers: layers }, head: HEAD(B.hair), fragment: 'gl_FragColor.rgb*=mix(.84,1.1,vH);' }), false); }
  const r = rng(seed * 71 + 3), st = { yaw: 0, pitch: 0, roll: 0, joy: 0, blink: 1 + r() * 3, idle: 0, to: 0, ear: [0, 0], twitch: r() * 3, t: r() * 9 }, bird = kind === 'bird', slow = kind === 'deer' ? 0.6 : 1, v = new THREE.Vector3();
  return { root, B, uB, update(dt, { look = null, joy = 0, sleep = 0, cam = null } = {}) {
    const t = st.t += dt, [a, b, c] = uB.value; st.joy = damp(st.joy, joy, 5, dt); if ((st.idle -= dt) < 0) { st.idle = 1.6 + r() * 3.4; st.to = (r() - 0.5) * 1.1; }
    let yaw = st.to, pitch = Math.sin(t * 0.5) * 0.04; if (look) { v.set(look.x, look.y + 0.9, look.z); root.worldToLocal(v); const d = Math.hypot(v.x, v.z), q = Math.atan2(v.x, v.z); if (d < 9 && Math.abs(q) < 2) { yaw = clamp(q, -0.95, 0.95); pitch = clamp(-Math.atan2(v.y - B.eye[1], d), -0.45, 0.4); } }
    if (sleep) { yaw *= 1 - sleep; pitch = pitch * (1 - sleep) + 0.3 * sleep; } st.yaw = damp(st.yaw, yaw, 4, dt); st.pitch = damp(st.pitch, pitch, 4, dt); st.roll = damp(st.roll, st.joy * Math.sin(t * 3.4) * 0.16 + (look ? Math.sin(t * 0.8 + seed) * 0.06 : 0), 6, dt);
    if ((st.twitch -= dt) < 0) { st.twitch = 1.2 + r() * 4; st.ear[r() < 0.5 ? 0 : 1] = 1; } for (let i = 0; i < 2; i++) st.ear[i] = Math.max(0, st.ear[i] - dt * 3.2); st.blink -= dt; if (st.blink < -0.16) st.blink = 1.8 + r() * 3.8;
    const ears = (i) => (bird ? st.joy * (0.55 + 0.55 * Math.sin(t * 19)) + st.ear[i] * 0.12 : Math.sin(st.ear[i] * 9.4) * 0.3 * st.ear[i] + sleep * 0.35), glad = st.joy > 0.55 && Math.sin(t * 0.9 + seed) > -0.35, shut = sleep > 0.5 || glad ? 1 : st.blink < 0 ? Math.sin(-st.blink / 0.16 * Math.PI) : 0;
    a.set(st.yaw, st.pitch, st.roll, Math.sin(t * 2.1 * slow + seed) * 0.014); b.set(Math.sin(t * (1.3 + st.joy * 5.5)) * (0.1 + st.joy * 0.22), ears(0), ears(1), 1 - shut); c.set(Math.sin(t * 3.4) * st.joy * 0.35, glad ? 1 : 0, 0, Math.sin(t * 1.7 + 1) * 0.05);
    if (coat && cam) { const d = cam.position.distanceTo(root.getWorldPosition(v)); coat.visible = d < 26; } } };
}
