// Вигляд першого розділу: краплі, пір'їнки, ліхтарики й Сплюша. Логіка — у chapter.js.
import * as THREE from 'three';
import { mat, halo, paint, paintSmooth, merge, limb } from './gfx.js';
import { FRIENDS } from './chapter.js';
import { createOwl, owlMood } from './factory.js';
import { createMood } from './friends.js';
import { drawBubble } from './icons.js';
import { damp, smooth } from './world.js';

const STUMP = 0.6;
/** Хмаринка думки: що саме просить мешканець, картинками. */
function createBubble(kind) {
  const c = document.createElement('canvas'); c.width = 384; c.height = 192; const g = c.getContext('2d'), map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; drawBubble(g, 384, 192, kind, []);
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false, fog: false })); m.renderOrder = 5; m.center.set(0.5, 0); let key = '';
  return { m, on: 0, set(got) { const k = got.join(''); if (k !== key) { key = k; drawBubble(g, 384, 192, kind, got); map.needsUpdate = true; } } };
}
const dropGeo = () => paintSmooth(new THREE.LatheGeometry(new THREE.SplineCurve([[0.001, -0.3], [0.17, -0.24], [0.25, -0.08], [0.2, 0.1], [0.08, 0.28], [0.001, 0.46]].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(14), 18), (x, y, z, c) => c.set('#5fb4ff').lerp(new THREE.Color('#e4f7ff'), smooth(-0.2, 0.4, y)));
/** Пір'їна: дві вигнуті половинки з м'яким краєм і світлий стрижень. */
function featherGeo() {
  const p = [], N = 9, at = (t, s) => { const w = 0.17 * Math.sin(Math.min(1, t * 1.06) * Math.PI) ** 0.7; return [s * w, -0.45 + t * 0.95 - Math.abs(s) * 0.07, 0.16 * Math.sin(t * 2.4) - Math.abs(s) * 0.05]; };
  for (let i = 0; i < N; i++) for (const s of [-1, 1]) { const a = at(i / N, 0), b = at((i + 1) / N, 0), c = at(i / N, s), d = at((i + 1) / N, s); p.push(...a, ...c, ...b, ...b, ...c, ...d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const v = paint(g, (x, y, z, c) => c.set('#8b62d8').lerp(new THREE.Color('#f0e4ff'), smooth(0.12, 0.5, y)));
  const q = paint(limb([[0, -0.62, -0.02], [0, -0.2, 0.09], [0, 0.45, 0.13]], 0.016, 0.006, 8, 5), '#fff3d6'); return merge([v, q]);
}
function lampGeo() { return merge([paint(limb([[0, 0, 0], [0.05, 0.6, 0], [0, 1.25, 0], [0.12, 1.62, 0], [0.34, 1.66, 0]], 0.07, 0.035, 14, 8), '#6b4a35'), paintSmooth(new THREE.SphereGeometry(0.24, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(1, 0.75, 1).translate(0.34, 1.5, 0), '#6d58d6')]); }

export function createChapter(scene, owlGeo) {
  const root = new THREE.Group(); scene.add(root); const items = [];
  const looks = { drop: [dropGeo(), mat({ alive: true, glow: '#16364a', rim: 0.9 }), '#8fd8ff', 2.3], feather: [featherGeo(), mat({ alive: true, side: THREE.DoubleSide, glow: '#20143a', rim: 0.4 }), '#c9a8ff', 2.5] };
  const lg = lampGeo(), lm = mat({ rim: 0.2 }), bg = paintSmooth(new THREE.SphereGeometry(0.17, 16, 12), '#fff0c8');
  FRIENDS.forEach((F, i) => F.items.forEach((o, k) => {
    const g = new THREE.Group(); g.position.set(o.x, o.y, o.z); root.add(g); const it = { i, k, g, o, on: 0 }; items.push(it);
    if (F.kind === 'lamp') { const post = new THREE.Mesh(lg, lm); post.castShadow = post.receiveShadow = true; it.bulb = mat({ alive: true, color: '#7f7894' }); it.ball = new THREE.Mesh(bg, it.bulb); it.ball.position.set(0.34, 1.42, 0); it.h = halo('#ffc56b', 3.4, 0); it.h.position.copy(it.ball.position); g.rotation.y = k * 2.1; g.add(post, it.ball, it.h); return; }
    const [geo, m, c, s] = looks[F.kind]; it.mesh = new THREE.Mesh(geo, m); it.h = halo(c, s, 0.55); g.add(it.mesh, it.h);
  }));
  // Сплюша: та сама модель, що й совенята, але спить без кольору, доки не прокинеться Камінь Вітру
  const owl = createOwl(owlGeo, false), A = FRIENDS[1].at, mood = createMood('Сова', 2); owl.position.set(A.x, A.y, A.z); owl.rotation.y = -0.6; root.add(owl);
  const stump = new THREE.Mesh(merge([paint(new THREE.CylinderGeometry(0.46, 0.6, 0.7, 11, 1, true).translate(0, 0.25, 0), '#7a563b'), paint(new THREE.CylinderGeometry(0.46, 0.46, 0.02, 11).translate(0, 0.6, 0), '#d9b98a')]), mat()); stump.castShadow = stump.receiveShadow = true; stump.position.set(A.x, A.y, A.z); root.add(stump);
  const bubbles = FRIENDS.map((F) => { const b = createBubble(F.kind); root.add(b.m); return b; });
  const st = { joy: 0, up: 0, yaw: -0.6 }, warm = new THREE.Color('#ffb347'), off = new THREE.Color(0), lit = new THREE.Color('#fff2cf'), dim = new THREE.Color('#7f7894');
  return { root, owl, st, items, mood, bubbles,
    /** at(i) — де стоїть мешканець; want(i) — чи час показати його прохання. */
    think(S, cam, at, want, dt) {
      bubbles.forEach((b, i) => { const p = at(i), d = Math.hypot(cam.position.x - p.x, cam.position.y - p.y, cam.position.z - p.z); b.on = damp(b.on, want(i) && d < 24 ? 1 : 0, 7, dt); b.m.visible = b.on > 0.02; if (!b.m.visible) return; b.set(S.chapter.got[i]); const s = Math.min(2.6, Math.max(0.9, d * 0.17)) * b.on; b.m.scale.set(s, s / 2, 1); b.m.position.set(p.x, p.y + (i === 1 ? 1.75 : 1.55), p.z); });
    },
    draw(S, P, t, dt, walking, calls) {
      for (const it of items) {
        const have = walking || S.chapter.got[it.i].includes(it.k);
        if (it.bulb) { it.on = damp(it.on, have ? 1 : 0, 3, dt); it.bulb.color.lerpColors(dim, lit, it.on); it.bulb.userData.glow.value.lerpColors(off, warm, it.on); it.h.material.opacity = it.on * (0.6 + Math.sin(t * 2 + it.k) * 0.06); it.h.visible = it.on > 0.01; continue; }
        it.g.visible = !walking && S.chapter.q[it.i] === 1 && !have; if (!it.g.visible) continue; it.g.position.y = it.o.y + Math.sin(t * 1.7 + it.k * 2) * 0.14; it.mesh.rotation.set(0.2 * Math.sin(t * 1.1), t * 0.9 + it.k, it.i ? 0.45 + 0.25 * Math.sin(t * 1.3) : 0); it.h.material.opacity = 0.5 + 0.12 * Math.sin(t * 2.6 + it.k);
      }
      owl.visible = !walking; const up = S.stones.includes(1) ? 1 : 0; st.up = damp(st.up, up, 1.2, dt); st.joy = Math.max(0, st.joy - dt); const j = st.joy > 0 ? Math.abs(Math.sin(st.joy * 6)) * Math.min(1, st.joy) : 0, p = owl.position;
      if (up && Math.hypot(P.x - p.x, P.z - p.z) < 16) { const y = Math.atan2(P.x - p.x, P.z - p.z) - st.yaw; st.yaw += Math.atan2(Math.sin(y), Math.cos(y)) * Math.min(1, dt * 3); }
      const b = Math.sin(t * (up ? 1.8 : 1.1)) * 0.015; p.y = (st.y ?? A.y + STUMP) - 0.03 + j * 0.5; owl.rotation.set((1 - st.up) * 0.16, st.yaw, st.joy > 0 ? Math.sin(t * 10) * 0.13 : Math.sin(t * 0.7) * 0.04 * st.up); owl.scale.set(1.08 - 0.08 * st.up - b, 0.84 + 0.16 * st.up + b, 1.08 - 0.08 * st.up - b).multiplyScalar(2.2);
      return owl.visible && owlMood(mood, owl, P, { awake: st.up, joy: st.joy, yaw: st.yaw, calls, fly: false }, dt);
    },
    /** На свято Сплюша прилітає до хатинок, а після нього живе знову на скелі. */
    place(o) { st.y = o ? o.y : undefined; owl.position.set((o ?? A).x, o ? o.y : A.y + STUMP, (o ?? A).z); },
  };
}
