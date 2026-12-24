// Легкий «скелет» мешканців у вершинному шейдері: кожна вершина знає свою частину тіла й точку, навколо якої та рухається.
import * as THREE from 'three';
import { paintSmooth } from './gfx.js';
import { neutral } from './friends.js';
export const PART = { body: 0, ear: 1, eye: 2, laugh: 3, sleep: 4, smile: 5, mouth: 6, paw: 7, foot: 8, tail: 9, cheek: 10 };
/** Позначає деталь: частина тіла й точка обертання. */
export function part(g, name, x = 0, y = 0, z = 0) { const n = g.attributes.position.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([x, y, z, PART[name]], i * 4); g.setAttribute('rig', new THREE.BufferAttribute(a, 4)); return g; }
/** Дужки заплющених очей: сміх (догори) й сон (донизу). size — розмір ока. */
export const lids = (x, y, z, size, col) => ['laugh', 'sleep'].map((k) => part(paintSmooth(new THREE.TorusGeometry(size, size * 0.24, 6, 12, Math.PI).rotateZ(k === 'sleep' ? Math.PI : 0).rotateY(x * 1.1).translate(x, y + (k === 'sleep' ? size * 0.4 : -size * 0.4), z), col), k, x, y, z));
export const rigUniform = () => { const u = { value: Array.from({ length: 5 }, () => new THREE.Vector4()) }; setPose(u, neutral()); return u; };
export function setPose(u, p) { const v = u.value; v[0].set(p.earLP, p.earLR, p.earRP, p.earRR); v[1].set(p.open, p.happy, p.mouth, p.lookX); v[2].set(p.pawL, p.pawR, p.pawP, p.lookY); v[3].set(p.footL, p.footR, p.footP, p.tail); v[4].set(p.cheek, p.lean, 0, 0); }
/** size — масштаб зсувів погляду й ніжок відносно зайчика висотою близько метра. */
export const rigVertex = (size = 1) => (v) => v.replace('#include <common>', `#include <common>
    attribute vec4 rig;uniform vec4 uRig[5];
    void turn(inout vec2 a,float k){float c=cos(k),s=sin(k);a=vec2(c*a.x-s*a.y,s*a.x+c*a.y);}
    void rigPose(inout vec3 p,inout vec3 n){float k=rig.w;vec3 o=rig.xyz,q=p-o;float s=o.x<0.?-1.:1.;bool l=s<0.;const float Z=${size.toFixed(3)};
      if(k<.5){}
      else if(k<1.5){vec2 e=l?uRig[0].xy:uRig[0].zw;float a=-e.x*(.4+.9*clamp(q.y/(.55*Z),0.,1.));turn(q.yz,a);turn(n.yz,a);turn(q.xy,-s*e.y);turn(n.xy,-s*e.y);p=o+q;}
      else if(k<2.5){float u=uRig[1].x;q.y*=max(u,.05);if(u<.14)q*=0.;p=o+q+vec3(uRig[1].w*.026,uRig[2].w*.02,-abs(uRig[1].w)*.006)*Z;}
      else if(k<3.5){if(uRig[1].x>=.14||uRig[1].y<.5)p=o-vec3(0.,0.,.12*Z);}
      else if(k<4.5){if(uRig[1].x>=.14||uRig[1].y>=.5)p=o-vec3(0.,0.,.12*Z);}
      else if(k<5.5){if(uRig[1].z>.16)p=o-vec3(0.,0.,.12*Z);}
      else if(k<6.5){float m=uRig[1].z;if(m<=.16)p=o-vec3(0.,0.,.12*Z);else p=o+q*vec3(.75+.3*m,m,1.);}
      else if(k<7.5){float a=s*(l?uRig[2].x:uRig[2].y);turn(q.yz,-uRig[2].z);turn(n.yz,-uRig[2].z);turn(q.xy,a);turn(n.xy,a);p=o+q;}
      else if(k<8.5){turn(q.yz,uRig[3].z);turn(n.yz,uRig[3].z);p=o+q+vec3(0.,(l?uRig[3].x:uRig[3].y)*Z,0.);}
      else if(k<9.5){p=o+q;p.x+=uRig[3].w*.035*Z;}
      else p=o+q*uRig[4].x;
      float b=uRig[4].y*clamp(p.y/Z,0.,1.5);p.x+=b*.5*Z;}`)
  .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 rigP=position;rigPose(rigP,objectNormal);')
  .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=rigP;');
