// Моделі з майстерні LumiFactory: лотос, що розкривається, і совеня. Десятки деталей зводяться в одну сітку з кольором у вершинах.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mat, merge } from './gfx.js';
import { LOTUSES, OWLS } from './toys.js';
import { TOYS } from './config.js';
import { lerp, smooth } from './world.js';

const WHITE = new THREE.Color('#ffffff');
/** soft — наскільки пом'якшити кольори під палітру долини. Одна сітка з усіх деталей сцени в її поточній позі. */
function bake(scene, soft = 0) {
  const list = []; scene.updateMatrixWorld(true);
  scene.traverse((o) => { if (!o.isMesh) return; const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); g.applyMatrix4(o.matrixWorld); const n = g.attributes.position.count, c = new Float32Array(n * 3), k = soft && !/ink/.test(o.material.name) ? o.material.color.clone().lerp(WHITE, soft) : o.material.color; for (let i = 0; i < n; i++) k.toArray(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); list.push(g); });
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
const inst = (g, m, n, parent) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.receiveShadow = true; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); parent.add(o); return o; };

export async function createFactory(scene) {
  const root = new THREE.Group(), show = { lotus: 0, owl: 0 }; scene.add(root);
  const L = new GLTFLoader(), [lotus, owl] = await Promise.all(['lotus', 'owl'].map((f) => L.loadAsync(`assets/factory/${f}.glb`))), o = new THREE.Object3D();
  const lg = lotusGeo(lotus), open = new THREE.InstancedBufferAttribute(new Float32Array(LOTUSES.length), 1).setUsage(THREE.DynamicDrawUsage); lg.setAttribute('open', open);
  const lotuses = inst(lg, mat({ alive: true, sss: 0.45, rim: 0.25, vertex: PETALS }), LOTUSES.length, root), owlGeo = bake(owl.scene, 0.05), owls = inst(owlGeo, mat({ alive: true, rim: 0.3 }), OWLS.length, root); owls.castShadow = true;
  /** want — чи мають зараз бути лотоси й совенята; з'являються вони поступово. */
  function draw(t, dt = 0, want = { lotus: 1, owl: 1 }) {
    for (const k of ['lotus', 'owl']) show[k] = want[k] ? Math.min(1, show[k] + dt / 2.5) : 0;
    lotuses.visible = show.lotus > 0; owls.visible = show.owl > 0; if (!lotuses.visible && !owls.visible) return;
    LOTUSES.forEach((f, i) => { const k = smooth(0, 1, f.open); o.position.set(f.x, f.y - 0.04, f.z); o.rotation.set(Math.sin(t * 0.9 + i) * 0.035, f.a, Math.cos(t * 0.8 + i * 2) * 0.035); o.scale.setScalar(Math.max(0.001, f.s * lerp(0.94, 1, k) * smooth(0, 1, show.lotus))); o.updateMatrix(); lotuses.setMatrixAt(i, o.matrix); open.setX(i, k); });
    OWLS.forEach((b, i) => { // совеня дихає, дивиться на Лумі, підстрибує від радощів і злітає, якщо стати на його камінь
      const j = b.joy > 0 ? Math.abs(Math.sin(b.joy * 6)) * Math.min(1, b.joy) : 0, br = Math.sin(t * 1.7 + i * 2) * 0.012, q = j * 0.1; o.position.set(b.x, b.y - 0.03 + j * 0.45 + b.lift + (1 - smooth(0, 1, show.owl)) * 6, b.z); o.rotation.set(0, b.yaw, Math.sin(t * 0.7 + i) * 0.05 + (b.joy > 0 ? Math.sin(t * 10) * 0.14 : 0)); o.scale.set(1 - br - q * 0.5, 1 + br + q, 1 - br - q * 0.5).multiplyScalar(TOYS.owlSize); o.updateMatrix(); owls.setMatrixAt(i, o.matrix);
    });
    lotuses.instanceMatrix.needsUpdate = owls.instanceMatrix.needsUpdate = open.needsUpdate = true;
  }
  draw(0, 9); return { root, draw, show, owlGeo };
}
