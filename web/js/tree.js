// М'які дерева з коду, спільні для макетів мап.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { paintSmooth, limb } from './gfx.js';
import { smooth } from './world.js';
const C = (c) => new THREE.Color(c);
/** Цільна м'яка крона замість купки кульок. shape(y) — ширина на висоті −1…1, wave — наскільки нерівний край. */
export function crown([x, y, z], [rx, ry], lo, hi, { shape = () => 1, wave = 0.07, seed = 0, detail = 5 } = {}) {
  let g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g); const p = g.attributes.position, a = C(lo), b = C(hi);
  for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), t = Math.atan2(Z, X), side = Math.hypot(X, Z), w = 1 + wave * side * (Math.sin(t * 3 + seed + Y * 1.4) + 0.55 * Math.sin(t * 5 - seed * 2 + Y * 3)), k = rx * w * shape(Y); p.setXYZ(i, x + X * k, y + Y * ry * (1 + wave * 0.6 * Math.sin(t * 2 + seed)), z + Z * k); }
  g.computeVertexNormals(); return paintSmooth(g, (vx, vy, vz, c) => c.copy(a).lerp(b, smooth(y - ry * 0.7, y + ry * 0.95, vy)));
}
/** Стовбур плавно ширшає до землі. */
export function trunk(pts, r0, r1) { const g = limb([[0, -0.4, 0], ...pts], r0, r1, 14, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.95 * smooth(0.95, -0.1, p.getY(i)) ** 2; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); return paintSmooth(g, '#7a5c48'); }
