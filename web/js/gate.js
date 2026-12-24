// Брама між мапами: кам'яна арка, у якій прокидається світло. Одна для долини й лісу.
import * as THREE from 'three';
import { mat, halo, paint, merge, shader, xf } from './gfx.js';
import { damp } from './world.js';
const R = 1.75;
function archGeo() {
  const q = [], stone = (x, y, z, rz, sx, sy, sz, i) => { const g = new THREE.IcosahedronGeometry(0.5, 1).scale(sx, sy, sz), c = ['#8f8798', '#7d7689', '#9a92a0'][i % 3]; q.push(paint(xf(g, x, y, z, 0.1 * Math.sin(i * 5), 0.2 * Math.sin(i * 3), rz), (vx, vy, vz, k) => k.set(c).lerp(new THREE.Color('#6f9a55'), Math.max(0, Math.sin(vx * 3 + vy * 2 + i)) * 0.45))); };
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) stone(s * (R + 0.35 - i * 0.03), 0.2 + i * 0.62, 0, 0, 1.15, 0.95, 1.2, i + s); for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI; stone(Math.cos(a) * (R + 0.3), 1.75 + Math.sin(a) * (R + 0.15), 0, a + Math.PI / 2, 1.0, 0.95, 1.05, i); }
  return merge(q);
}
/** Відчинена брама: тепле світло, крізь яке можна пройти. */
export function createGate(at, color = '#c9a8ff') {
  const root = new THREE.Group(); root.position.set(at.x, at.y, at.z); root.rotation.y = at.yaw; const arch = new THREE.Mesh(archGeo(), mat({ rim: 0.25 })); arch.castShadow = arch.receiveShadow = true;
  const open = { value: 0 }, veil = new THREE.Mesh(new THREE.PlaneGeometry(2 * R, 3.6).translate(0, 1.75, 0), shader({ side: THREE.DoubleSide, uniforms: { open, col: { value: new THREE.Color(color) } }, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float open,uTime;uniform vec3 col;varying vec2 p;void main(){vec2 q=vec2(p.x,max(0.,p.y-1.75));float d=length(q)/${R.toFixed(2)};float w=.5+.5*sin(p.y*3.2-uTime*1.3+sin(p.x*3.+uTime*.8)*1.6);float a=(.34+.3*w+.4*smoothstep(.55,1.,d))*(1.-smoothstep(.97,1.,d))*open;gl_FragColor=vec4(mix(col,vec3(1.,.95,.82),w*.45),a);}` })), glow = halo(color, 7, 0); glow.position.y = 1.9; root.add(arch, veil, glow);
  return { root, at, open, draw(t, dt, on) { open.value = damp(open.value, on ? 1 : 0, 1.2, dt); veil.visible = glow.visible = open.value > 0.01; glow.material.opacity = open.value * (0.42 + 0.06 * Math.sin(t * 1.7)); } };
}
