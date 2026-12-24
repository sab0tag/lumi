// Спільні матеріали. Головна ідея: uRest — кола, в які повернулася пам'ять. Поза ними світ тьмяний і сонний.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export const U = {
  uTime: { value: 0 }, uDawn: { value: 0 }, uPlayer: { value: new THREE.Vector3() },
  uRest: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, // x, z, яскравість хвилі, радіус
};
export const LIFE = /* glsl */`
uniform vec4 uRest[4]; uniform float uTime; uniform float uDawn;
float lifeAt(vec3 p){float l=0.;for(int i=0;i<4;i++){vec4 r=uRest[i];if(r.w>.1){float d=distance(p.xz,r.xy)+sin(p.x*.7+sin(p.z*.5)*2.)*1.1;l=max(l,1.-smoothstep(r.w-6.,r.w,d));}}return l;}
float waveAt(vec3 p){float w=0.;for(int i=0;i<4;i++){vec4 r=uRest[i];if(r.z>.01){float d=distance(p.xz,r.xy)+sin(p.x*.7+sin(p.z*.5)*2.)*1.1;w+=r.z*smoothstep(3.2,0.,abs(d-r.w+1.5));}}return w;}`;

/** Lambert + повернення кольору. opt: wind, grow (мін. масштаб у сонному світі), billboard, alive, glow, rim, bend */
export function mat(opt = {}) {
  const m = new THREE.MeshLambertMaterial({ color: opt.color ?? 0xffffff, vertexColors: opt.vc ?? true, side: opt.side ?? THREE.FrontSide, map: opt.map ?? null, alphaTest: opt.map ? 0.5 : 0, transparent: !!opt.transparent });
  const glow = { value: new THREE.Color(opt.glow ?? 0) }; m.userData.glow = glow;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uGlow: glow });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${LIFE}\nuniform vec3 uPlayer;varying vec3 vLW;${opt.billboard ? 'attribute vec3 aN;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 org=vec4(0.,0.,0.,1.);
        #ifdef USE_INSTANCING
          org=instanceMatrix*org;
        #endif
        org=modelMatrix*org; float gr=1.;
        ${opt.grow !== undefined ? `gr=mix(${opt.grow.toFixed(2)},1.,smoothstep(.15,1.,lifeAt(org.xyz))); transformed*=gr;` : ''}`)
      .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>\n${opt.billboard ? 'transformedNormal=normalize(mat3(viewMatrix)*aN);' : ''}`)
      .replace('#include <project_vertex>', opt.billboard ? `
        vec4 mvPosition=viewMatrix*org; float sc=length(instanceMatrix[0].xyz)*gr; float an=org.x*3.7+org.z*2.3+sin(uTime*1.1+org.x*.35+org.z*.2)*.13;
        mvPosition.xy+=mat2(cos(an),sin(an),-sin(an),cos(an))*position.xy*sc; mvPosition.x+=sin(uTime*.9+org.x*.2+org.y*.1)*.12;
        gl_Position=projectionMatrix*mvPosition; vLW=org.xyz;` : `
        vec4 lw=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          lw=instanceMatrix*lw;
        #endif
        lw=modelMatrix*lw;
        ${opt.wind ? `float wa=max(0.,position.y)*${opt.wind.toFixed(2)}; lw.x+=(sin(uTime*1.7+org.x*.35+org.z*.22)+sin(uTime*3.1+org.x)*.35)*wa; lw.z+=cos(uTime*1.3+org.z*.4)*wa*.6;` : ''}
        ${opt.bend ? 'vec3 pd=lw.xyz-uPlayer; float pl=length(pd); lw.xz+=normalize(pd.xz+.001)*smoothstep(1.3,0.,pl)*max(0.,position.y)*1.1; lw.y-=smoothstep(1.2,0.,pl)*position.y*.45;' : ''}
        vLW=lw.xyz; vec4 mvPosition=viewMatrix*lw; gl_Position=projectionMatrix*mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${LIFE}\nvarying vec3 vLW;uniform vec3 uGlow;`)
      .replace('#include <normal_fragment_begin>', opt.billboard || opt.flat ? 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;float faceDirection=1.;' : '#include <normal_fragment_begin>')
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        ${opt.rim ? `float rm=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),2.4); gl_FragColor.rgb+=vec3(1.,.93,.86)*rm*${opt.rim.toFixed(2)};` : ''}
        ${opt.alive ? 'gl_FragColor.rgb+=uGlow;' : `float L=lifeAt(vLW); float g=dot(gl_FragColor.rgb,vec3(.3,.59,.11));
        vec3 dead=mix(vec3(g),gl_FragColor.rgb,.16)*vec3(.66,.72,1.12)+vec3(.012,.014,.045);
        gl_FragColor.rgb=mix(dead,gl_FragColor.rgb+uGlow*(.75+.25*sin(uTime*1.3+vLW.x*.4)),L);
        gl_FragColor.rgb+=vec3(1.,.78,.42)*waveAt(vLW)*.9;`}`);
  };
  m.customProgramCacheKey = () => JSON.stringify([opt.wind, opt.grow, opt.billboard, opt.alive, opt.rim, opt.bend, opt.flat]);
  return m;
}
const C = new THREE.Color();
/** Фарбує геометрію: колір або функція (x,y,z,color). */
export function paint(g, col) {
  g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); g.computeVertexNormals();
  const p = g.attributes.position, a = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { typeof col === 'function' ? col(p.getX(i), p.getY(i), p.getZ(i), C) : C.set(col); C.toArray(a, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
/** Те саме, але зі збереженими гладкими нормалями. */
export function paintSmooth(g, col) {
  const g2 = g.index ? g.toNonIndexed() : g; const n = g2.attributes.normal.clone(); const out = paint(g2, col); out.setAttribute('normal', n); return out;
}
export const merge = (list) => mergeGeometries(list, false);
export const xf = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));

/** Трубка змінного радіуса вздовж точок: стовбури, гілки, коріння. */
export function limb(pts, r0, r1, seg = 10, sides = 8, ridge = 0) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), fr = c.computeFrenetFrames(seg), pos = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, p = c.getPointAt(t), r = r0 * Math.pow(1 - t, 0.8) + r1 * (1 - Math.pow(1 - t, 0.8));
    for (let j = 0; j <= sides; j++) {
      const a = j / sides * Math.PI * 2, q = r * (1 + ridge * Math.sin(a * 5 + t * 5) + ridge * 0.6 * Math.sin(a * 9 - t * 7)), n = fr.normals[i], b = fr.binormals[i];
      pos.push(p.x + (n.x * Math.cos(a) + b.x * Math.sin(a)) * q, p.y + (n.y * Math.cos(a) + b.y * Math.sin(a)) * q, p.z + (n.z * Math.cos(a) + b.z * Math.sin(a)) * q);
      if (i < seg && j < sides) { const k = i * (sides + 1) + j, w = sides + 1; idx.push(k, k + 1, k + w, k + 1, k + w + 1, k + w); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export function canvasTex(size, draw) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
export const haloTex = canvasTex(128, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.18, 'rgba(255,255,255,.55)'); r.addColorStop(0.5, 'rgba(255,255,255,.13)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
export function halo(color, size, opacity = 1) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.scale.setScalar(size); return s; }
export const shader = (o) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, ...o, uniforms: { ...U, ...o.uniforms } });
