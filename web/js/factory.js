// Моделі з майстерні LumiFactory: лотос, що розкривається, і совеня. Десятки деталей зводяться в одну сітку з кольором у вершинах.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mat, merge } from './gfx.js';
import { part, lids, rigUniform, rigVertex, setPose } from './rig.js';
import { createMood, stepMood } from './friends.js';
import { LOTUSES, OWLS } from './toys.js';
import { TOYS } from './config.js';
import { lerp, smooth } from './world.js';

/** Міміка сови: спільна для совенят і Сплюші. fly — махає крильми. */
export function owlMood(mood, m, P, c, dt) {
  const p = m.position, a = Math.atan2(P.x - p.x, P.z - p.z) - c.yaw, word = stepMood(mood, { awake: c.awake ?? 1, joy: c.joy, dist: Math.hypot(P.x - p.x, P.z - p.z), yaw: Math.atan2(Math.sin(a), Math.cos(a)), up: P.y - p.y, vy: 0, air: 0, go: false, calls: !!c.calls }, dt), pose = { ...mood.pose }; if (c.fly) pose.pawL = pose.pawR = 1.1 + Math.sin(mood.t * 26) * 0.8; pose.lookX *= 0.8; setPose(m.userData.rig, pose); return word;
}
const WHITE = new THREE.Color('#ffffff');
/** soft — наскільки пом'якшити кольори під палітру долини. Одна сітка з усіх деталей сцени в її поточній позі. */
function bake(scene, soft = 0, tag) {
  const list = []; scene.updateMatrixWorld(true);
  scene.traverse((o) => { if (!o.isMesh) return; const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); g.applyMatrix4(o.matrixWorld); const n = g.attributes.position.count, c = new Float32Array(n * 3), k = soft && !/ink/.test(o.material.name) ? o.material.color.clone().lerp(WHITE, soft) : o.material.color; for (let i = 0; i < n; i++) k.toArray(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); if (tag) tag(o, g); list.push(g); });
  if (tag) list.push(...tag());
  return merge(list);
}
/** Лотос: три пози (бутон, середина, квітка) в одній геометрії, тож розкриття рахує відеокарта. */
function lotusGeo(gltf) {
  const mix = new THREE.AnimationMixer(gltf.scene), clip = gltf.animations[0]; mix.clipAction(clip).play(); const at = (k) => { mix.setTime(clip.duration * k * 0.9999); return bake(gltf.scene, 0.13); };
  const bud = at(0), mid = at(0.5), open = at(1); open.setAttribute('budP', bud.attributes.position); open.setAttribute('midP', mid.attributes.position); open.setAttribute('budN', bud.attributes.normal); return open;
}
const PETALS = (v) => v.replace('#include <common>', '#include <common>\nattribute vec3 budP,midP,budN;attribute float open;')
  .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal=normalize(mix(budN,objectNormal,open)+1e-5);')
  .replace('#include <begin_vertex>', '#include <begin_vertex>\n{float k=open;transformed=budP*(2.*k-1.)*(k-1.)+midP*4.*k*(1.-k)+position*k*(2.*k-1.);}');
/** Сова: очі, крила й вушка з моделі майстерні стають рухомими; дужки заплющених очей додаємо самі. */
const K = 0.45, OWL = rigVertex(0.62);
function tagOwl(o, g) {
  if (!o) return [-1, 1].flatMap((s) => lids(s * 0.16 * K, 0.7 * K, 0.375 * K, 0.085 * K, '#2b1d3f'));
  const v = o.position, s = Math.sign(v.x), c = o.material.name; if (o.name.startsWith('Leaf')) return part(g, 'ear', s * 0.22 * K, 0.84 * K, 0); if (Math.abs(Math.abs(v.x) - 0.31) < 0.02) return part(g, 'paw', s * 0.27 * K, 0.58 * K, 0.04 * K);
  return part(g, v.y > 0.6 && v.z > 0.35 && c !== 'gold' ? 'eye' : 'body', s * 0.16 * K, 0.7 * K, 0.37 * K);
}
/** Окрема сова зі своєю мімікою. */
export function createOwl(geo, alive) { const uRig = rigUniform(), m = new THREE.Mesh(geo, mat({ alive, rim: 0.3, vertex: OWL, uniforms: { uRig } })); m.castShadow = m.receiveShadow = true; m.userData.rig = uRig; return m; }
const inst = (g, m, n, parent) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.receiveShadow = true; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); parent.add(o); return o; };

export async function createFactory(scene) {
  const root = new THREE.Group(), show = { lotus: 0, owl: 0 }; scene.add(root);
  const L = new GLTFLoader(), [lotus, owl] = await Promise.all(['lotus', 'owl'].map((f) => L.loadAsync(`assets/factory/${f}.glb`))), o = new THREE.Object3D();
  const lg = lotusGeo(lotus), open = new THREE.InstancedBufferAttribute(new Float32Array(LOTUSES.length), 1).setUsage(THREE.DynamicDrawUsage); lg.setAttribute('open', open);
  const lotuses = inst(lg, mat({ alive: true, sss: 0.45, rim: 0.25, vertex: PETALS }), LOTUSES.length, root), owlGeo = bake(owl.scene, 0.05, tagOwl), owls = new THREE.Group(), moods = OWLS.map((_, i) => createMood('Сова', i + 3)); OWLS.forEach(() => owls.add(createOwl(owlGeo, true))); root.add(owls);
  /** want — чи мають зараз бути лотоси й совенята; з'являються вони поступово. */
  function draw(t, dt = 0, want = { lotus: 1, owl: 1 }, P = null) {
    for (const k of ['lotus', 'owl']) show[k] = want[k] ? Math.min(1, show[k] + dt / 2.5) : 0;
    lotuses.visible = show.lotus > 0; owls.visible = show.owl > 0; if (!lotuses.visible && !owls.visible) return;
    LOTUSES.forEach((f, i) => { const k = smooth(0, 1, f.open); o.position.set(f.x, f.y - 0.04, f.z); o.rotation.set(Math.sin(t * 0.9 + i) * 0.035, f.a, Math.cos(t * 0.8 + i * 2) * 0.035); o.scale.setScalar(Math.max(0.001, f.s * lerp(0.94, 1, k) * smooth(0, 1, show.lotus))); o.updateMatrix(); lotuses.setMatrixAt(i, o.matrix); open.setX(i, k); });
    OWLS.forEach((b, i) => { // совеня дихає, дивиться на Лумі, підстрибує від радощів і злітає, якщо стати на його камінь
      const j = b.joy > 0 ? Math.abs(Math.sin(b.joy * 6)) * Math.min(1, b.joy) : 0, br = Math.sin(t * 1.7 + i * 2) * 0.012, q = j * 0.1; o.position.set(b.x, b.y - 0.03 + j * 0.45 + b.lift + (1 - smooth(0, 1, show.owl)) * 6, b.z); o.rotation.set(0, b.yaw, Math.sin(t * 0.7 + i) * 0.05 + (b.joy > 0 ? Math.sin(t * 10) * 0.14 : 0)); o.scale.set(1 - br - q * 0.5, 1 + br + q, 1 - br - q * 0.5).multiplyScalar(TOYS.owlSize);
      const m = owls.children[i]; m.position.copy(o.position); m.rotation.copy(o.rotation); m.scale.copy(o.scale); if (P && owls.visible) owlMood(moods[i], m, P, { joy: b.joy, yaw: b.yaw, fly: b.lift > 0.15 || show.owl < 0.98 }, dt);
    });
    lotuses.instanceMatrix.needsUpdate = open.needsUpdate = true;
  }
  draw(0, 9); return { root, draw, show, owlGeo };
}
