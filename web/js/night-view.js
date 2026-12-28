import * as T from 'three';
import * as W from './night-world.js';

export function buildNight(scene, { calm }) {
  function mesh(geo, color, x,y,z, parent = scene) {
    const m = new T.Mesh(geo,new T.MeshBasicMaterial({color}));
    m.position.set(x,y,z);
    parent.add(m);
    return m;
  }
  const ground = new T.CircleGeometry(56,144,0,Math.PI*2).rotateX(-Math.PI/2);
  mesh(ground,0x18284a,0,0,0);
  const stones = Array.from({length: 84}, (_,i) => {
    const z = 45-i;
    return mesh(new T.CircleGeometry(1,16).rotateX(-Math.PI/2).scale(1.6,1,0.49),0x456797,W.trail(z),0.03,z);
  });
  const ring = mesh(new T.RingGeometry(2,2.2,48).rotateX(-Math.PI/2),0xffdc88,0,0,0);
  return { draw(G,cam,t,dt,{P}) {
    ring.visible = !!G.goal;
    if (G.goal) ring.position.set(G.goal.x,0.08,G.goal.z);
    for (const s of stones) {
      const d = Math.hypot(P.x-s.position.x,P.z-s.position.z);
      s.material.color.set(0x456797).lerp(new T.Color(0x74ffe8),Math.max(0,1-d/6));
    }
  }};
}
