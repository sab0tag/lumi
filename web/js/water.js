// Озеро: дзеркальне відображення, мілководдя, кола від дотиків, піна біля берега.
import * as THREE from 'three';
import { LIFE, SIZE, shader } from './gfx.js';
import * as W from './world.js';
const P = W.POND, qv = new THREE.Vector4(), cp = new THREE.Vector4(), pl = new THREE.Plane(), t = new THREE.Vector3();
/** Дзеркало води. u — уніформи tM, M, on; малює лише тоді, коли камера ближче за far до центра озера. */
export class Mirror {
  constructor(u, at, far) { this.u = u; this.at = at; this.far = far; this.cam = new THREE.PerspectiveCamera(); this.rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType }); this.frame = 0; this.size = 0; }
  render(gl, scene, main, prof, m, hide) {
    const { u, cam, rt } = this, y = m.position.y + (m.userData.level ?? 0); u.on.value = prof.reflect && Math.hypot(main.position.x - this.at.x, main.position.z - this.at.z) < this.far ? 1 : 0; if (!u.on.value) return false;
    if (this.size !== prof.reflect) { this.size = prof.reflect; this.frame = 0; rt.setSize(this.size, Math.round(this.size * 0.6)); u.tM.value = rt.texture; } if (this.frame++ % (prof.reflectEvery ?? 1)) return false;
    const e = main.position, d = main.getWorldDirection(t).clone(), up = new THREE.Vector3(0, 1, 0).applyQuaternion(main.quaternion); cam.position.set(e.x, 2 * y - e.y, e.z); cam.up.set(up.x, -up.y, up.z); cam.lookAt(e.x + d.x, 2 * y - e.y - d.y, e.z + d.z); cam.projectionMatrix.copy(main.projectionMatrix); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    u.M.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    // ближня площина збігається з поверхнею води, тож дно у відбиття не потрапляє
    pl.setFromNormalAndCoplanarPoint(t.set(0, 1, 0), new THREE.Vector3(0, y - 0.02, 0)).applyMatrix4(cam.matrixWorldInverse); cp.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const pm = cam.projectionMatrix.elements; qv.set((Math.sign(cp.x) + pm[8]) / pm[0], (Math.sign(cp.y) + pm[9]) / pm[5], -1, (1 + pm[10]) / pm[14]); cp.multiplyScalar(2 / cp.dot(qv)); pm[2] = cp.x; pm[6] = cp.y; pm[10] = cp.z + 1; pm[14] = cp.w;
    const was = hide.map((o) => o.visible), au = gl.shadowMap.autoUpdate; hide.forEach((o) => { o.visible = false; }); m.visible = false; gl.shadowMap.autoUpdate = false; gl.setRenderTarget(rt); gl.clear(); gl.render(scene, cam); gl.setRenderTarget(null); gl.shadowMap.autoUpdate = au; m.visible = true; hide.forEach((o, i) => { o.visible = was[i]; }); return true;
  }
}
export function createWater() {
  const R = P.r + 5, rings = 40, segs = 96, pos = [], dep = [], idx = []; for (let i = 0; i <= rings; i++) for (let j = 0; j <= segs; j++) { const a = j / segs * 6.28318, r = R * i / rings, x = Math.cos(a) * r, z = Math.sin(a) * r; pos.push(x, 0, z); dep.push(P.level - W.terrainRaw(P.x + x, P.z + z)); if (i < rings && j < segs) { const k = i * (segs + 1) + j, w = segs + 1; idx.push(k, k + 1, k + w, k + 1, k + w + 1, k + w); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('depth', new THREE.Float32BufferAttribute(dep, 1)); g.setIndex(idx);
  const rip = Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -99, 0)); let ri = 0; const u = { rip: { value: rip }, tM: { value: null }, M: { value: new THREE.Matrix4() }, on: { value: 0 }, lvl: { value: -4 } };
  const m = new THREE.Mesh(g, shader({ uniforms: u, vertexShader: 'attribute float depth;uniform mat4 M;varying float dp;varying vec3 w;varying vec4 r;void main(){dp=depth;w=(modelMatrix*vec4(position,1.)).xyz;r=M*vec4(w,1.);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: `${LIFE}uniform sampler2D tM,uNoise;uniform vec4 rip[8];uniform float on,lvl,uLow;uniform vec3 uSun,uSunC;varying float dp;varying vec3 w;varying vec4 r;
    void main(){float dd=dp+(lvl-(${P.level.toFixed(2)}));if(dd<.0)discard;vec2 p=w.xz;vec3 v=normalize(cameraPosition-w);
    vec2 n=(texture2D(uNoise,p*.09+uTime*vec2(.011,.007)).ra-.5)*.55+(texture2D(uNoise,p*.23-uTime*vec2(.016,.021)).ar-.5)*.4;n*=.42;float foam=0.;
    for(int i=0;i<8;i++){vec4 q=rip[i];float a=uTime-q.z;if(a<4.5){vec2 e=p-q.xy;float l=length(e),ph=l-a*2.1,k=q.w*exp(-ph*ph*2.6)*exp(-a*.95)/(1.+l*.25);n+=e/(l+.05)*cos(ph*8.5)*k*.75;foam+=k*smoothstep(.55,1.,cos(ph*8.5))*.4;}}
    vec3 N=normalize(vec3(n.x,1.,n.y));float f=.04+.96*pow(1.-max(dot(N,v),0.),4.2);
    vec3 sky=mix(mix(vec3(.3,.24,.44),vec3(.1,.1,.28),max(v.y,0.)),mix(mix(vec3(.7,.85,.95),vec3(1.,.68,.45),uLow),vec3(.26,.55,.88),smoothstep(0.,.5,v.y)),uDawn);vec3 rf=sky;
    if(on>.5){vec2 q=r.xy/r.w+n*.16;rf=texture2D(tM,clamp(q,.002,.998)).rgb;}
    vec3 deep=mix(vec3(.012,.04,.12),vec3(.0,.11,.15),uDawn),sh=mix(vec3(.05,.12,.22),vec3(.1,.42,.4),uDawn);vec3 k=mix(sh,deep,smoothstep(.1,2.1,dd));
    float ca=smoothstep(.16,.0,abs(texture2D(uNoise,p*.16+n*.2+uTime*.008).g-.13))*smoothstep(1.7,.15,dd);k+=ca*uSunC*.09;k=mix(k,rf,clamp(f*1.15,0.,.94));
    vec3 h=normalize(v+uSun);k+=uSunC*pow(max(dot(normalize(vec3(n.x*1.6,1.,n.y*1.6)),h),0.),260.)*2.4;
    float ed=smoothstep(.17,.0,dd+(texture2D(uNoise,p*.5+uTime*.02).r-.5)*.16+.03*sin(uTime*1.4+p.x));foam+=ed*.55;k=mix(k,vec3(.92,.97,1.)*(uSunC*.3+.32),clamp(foam,0.,.7));
    float L=lifeAt(w);k=mix(vec3(dot(k,vec3(.33)))*vec3(.6,.7,1.1),k,L);gl_FragColor=vec4(k,clamp(smoothstep(0.,.95,dd)*.62+f*.6+foam+.16,0.,.97));
    #include <colorspace_fragment>
    }` })); m.position.set(P.x, -4, P.z); m.renderOrder = 2;
  const mirror = new Mirror(u, P, 48);
  return { m, ripple(x, z, a, time) { if (Math.hypot(x - P.x, z - P.z) < P.r + 3) rip[ri++ % 8].set(x, z, time, a); }, get target() { return mirror.rt; },
    setLevel(y) { m.position.y = y; u.lvl.value = y; },
    reflect: (gl, scene, main, prof, hide) => m.position.y > -3 ? mirror.render(gl, scene, main, prof, m, hide) : (u.on.value = 0, false) };
}
