// Спільні матеріали. uRest — кола, в які повернулася пам'ять; поза ними світ тьмяний і сонний.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './world.js';
export const SIZE = 180, TRAIL = 32; // метрів, які накривають карта рельєфу (у більших мап своя, див. uSize) та карта слідів
export function canvasTex(size, draw) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
/** Безшовний шум: R м'які плями, G тріщини, B зерно, A дрібні плями. */
function noiseTex(n = 256) {
  const r = rng(11), d = new Uint8Array(n * n * 4), lat = (f) => { const g = Float32Array.from({ length: f * f }, r); return (x, y) => { const u = x * f, v = y * f, i = Math.floor(u), j = Math.floor(v); let a = u - i, b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const q = (p, s) => g[(p % f) + (s % f) * f]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; }; };
  const o = [4, 8, 16, 32, 64].map(lat), o2 = [9, 18, 37].map(lat), F = 9, pts = Array.from({ length: F * F }, () => [r(), r()]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n, k = (y * n + x) * 4; d[k] = 255 * (o[0](u, v) * 0.4 + o[1](u, v) * 0.27 + o[2](u, v) * 0.18 + o[3](u, v) * 0.1 + o[4](u, v) * 0.05);
    let a = 9, b = 9; const cx = Math.floor(u * F), cy = Math.floor(v * F); for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const p = pts[((cx + i + F) % F) + ((cy + j + F) % F) * F], q = Math.hypot(cx + i + p[0] - u * F, cy + j + p[1] - v * F); if (q < a) { b = a; a = q; } else if (q < b) b = q; } d[k + 1] = 255 * Math.min(1, (b - a) * 2.2);
    d[k + 2] = 255 * (r() * 0.55 + o[4](u, v) * 0.45); d[k + 3] = 255 * (o2[0](u, v) * 0.5 + o2[1](u, v) * 0.3 + o2[2](u, v) * 0.2); }
  const tex = (a) => { const t = new THREE.DataTexture(a, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
  // похідні м'яких плям (RG) і тріщин (BA): рельєф без сходинок, які дає dFdx
  const gr = new Uint8Array(n * n * 4), hR = new Float32Array(n * n), hG = new Float32Array(n * n), w = (v) => (v + n) % n; for (let i = 0; i < n * n; i++) { hR[i] = d[i * 4] / 255; const q = Math.min(1, d[i * 4 + 1] / 90); hG[i] = q * q * (3 - 2 * q); }
  const soft = (h) => { const o = h.slice(); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) o[y * n + x] = (h[y * n + x] * 2 + h[y * n + w(x + 1)] + h[y * n + w(x - 1)] + h[w(y + 1) * n + x] + h[w(y - 1) * n + x]) / 6; return o; }, a = soft(hR), b = soft(soft(hG)), enc = (v, m) => 255 * Math.max(0, Math.min(1, v / m * 0.5 + 0.5));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = (y * n + x) * 4, D = (h) => [(h[y * n + w(x + 1)] - h[y * n + w(x - 1)]) * n / 2, (h[w(y + 1) * n + x] - h[w(y - 1) * n + x]) * n / 2], p = D(a), q = D(b); gr.set([enc(p[0], 16), enc(p[1], 16), enc(q[0], 64), enc(q[1], 64)], k); }
  return [tex(d), tex(gr)];
}
const [NOISE, GRAD] = noiseTex();
const V4 = () => new THREE.Vector4();
export const U = {
  uSize: { value: SIZE }, uWake: { value: 0 }, uSway: { value: V4() }, uTime: { value: 0 }, uDawn: { value: 0 }, uLow: { value: 0 }, uFlow: { value: 0 }, uPlayer: { value: new THREE.Vector3() }, uCam: { value: new THREE.Vector3() },
  uRest: { value: Array.from({ length: 4 }, V4) }, // x, z, яскравість хвилі, радіус
  uSun: { value: new THREE.Vector3(0, 1, 0) }, uDay: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color() }, uNoise: { value: NOISE }, uGrad: { value: GRAD }, uSplat: { value: null }, uHeight: { value: null }, uTint: { value: null }, uTrail: { value: null },
  uShake: { value: Array.from({ length: 6 }, V4) }, // кущі: x, z, відхилення x, z
  uPress: { value: 1 }, uRimK: { value: 1 }, uSky: { value: new THREE.Vector2(1, 1) }, // множники для debug-menu: прим'ята трава, контурне світло, зорі/серпанок неба
};
/** Усі спрайти-ореоли: debug-menu масштабує їх; userData.base — початковий розмір. */
export const HALOS = new Set();
export const LIFE = /* glsl */`
uniform vec4 uRest[4]; uniform float uTime; uniform float uDawn; uniform float uWake;
float lifeAt(vec3 p){float l=uWake;for(int i=0;i<4;i++){vec4 r=uRest[i];if(r.w>.1){float d=distance(p.xz,r.xy)+sin(p.x*.7+sin(p.z*.5)*2.)*1.1;l=max(l,1.-smoothstep(r.w-6.,r.w,d));}}return l;}
float growAt(vec3 p){float l=uWake;for(int i=0;i<4;i++){vec4 r=uRest[i];if(r.w>.1)l=max(l,1.-smoothstep(r.w-12.,r.w-4.,distance(p.xz,r.xy)));}return l;}
float waveAt(vec3 p){float w=0.;for(int i=0;i<4;i++){vec4 r=uRest[i];if(r.z>.01){float d=distance(p.xz,r.xy)+sin(p.x*.7+sin(p.z*.5)*2.)*1.1;w+=r.z*smoothstep(3.2,0.,abs(d-r.w+1.5));}}return w;}`;
const VERT = /* glsl */`uniform vec3 uPlayer,uCam;uniform sampler2D uNoise,uSplat,uHeight,uTint,uTrail;uniform vec4 uShake[6],uSway;uniform float uSize,uPress;varying vec3 vLW,vWN;varying vec3 vGC;
float gust(vec2 p){return texture2D(uNoise,p*.011-vec2(uTime*.021,uTime*.013)).r;}
void press(inout vec3 lw,vec2 o,float h){float d=distance(o,uPlayer.xz);if(d<13.){vec4 t=texture2D(uTrail,o/${TRAIL}.);float b=t.b*smoothstep(13.,9.,d)*uPress;lw.xz+=(t.rg*2.-1.)*b*h*.95;lw.y-=b*h*.62;}}`;
/** Деталі поверхні: дрібний рельєф і колір із шуму, без UV. */
const DETAIL = {
  cliff: `vec4 a=tri(vLW,wn,.13),b=tri(vLW*vec3(1.,.55,1.),wn,.5);dg=triG(vLW,wn,.13,1.,.05)+triG(vLW*vec3(1.,.55,1.),wn,.5,.4,.05);vec3 rs=strata(vLW,wn)*mix(.62,1.12,smoothstep(.0,.3,b.g))*(.72+.5*a.r);float ms=smoothstep(.45,.8,wn.y+(b.r-.5)*.7+(a.a-.5)*.5);rs=mix(rs,mix(vec3(.17,.25,.07),vec3(.42,.5,.16),b.r),ms*.85);diffuseColor.rgb=rs*mix(vec3(1.),diffuseColor.rgb,.5)*1.12;dk=.34;`,
  rock: `vec4 a=tri(vLW,wn,.22),b=tri(vLW,wn,.9);dg=triG(vLW,wn,.22,.6,.015)+triG(vLW,wn,.9,.28,.0);diffuseColor.rgb*=.66+.62*a.r+.2*(b.r-.5);dk=.33;`,
  bark: `vec3 q=vLW*vec3(1.,.2,1.);vec4 a=tri(q,wn,.75),b=tri(q,wn,2.1);dg=(triG(q,wn,.75,.1,.5)+triG(q,wn,2.1,.3,0.))*vec3(1.,.2,1.);diffuseColor.rgb*=.6+.45*smoothstep(.0,.4,a.g)+.4*(b.r-.4);dk=.2;`,
  soft: `vec4 a=tri(vLW,wn,.8);dg=triG(vLW,wn,.8,.4,0.);diffuseColor.rgb*=.86+.28*a.r;dk=.09;`,
  cloth: `vec4 a=texture2D(uNoise,vGC.xy*vec2(9.,7.));diffuseColor.rgb*=.9+.2*a.r;dg=vec3(0.);dk=0.;`,
  ground: `vec2 g=vLW.xz;vec4 sp=texture2D(uSplat,g/uSize+.5),n0=texture2D(uNoise,g*.045),n1=texture2D(uNoise,g*.27),n2=texture2D(uNoise,g*1.15),n3=texture2D(uNoise,g*.52+.3);vec3 gc=texture2D(uTint,g/uSize+.5).rgb;
    gc*=.74+.36*n1.r+.24*n2.r;gc=mix(gc,gc*vec3(1.18,1.02,.62),smoothstep(.5,.75,n0.a)*.5);
    float pm=smoothstep(.36,.62,sp.r+(n1.r-.5)*.55+(n2.r-.5)*.2),sm=smoothstep(.3,.7,sp.g+(n1.a-.5)*.5);
    vec3 dirt=mix(vec3(.36,.225,.125),vec3(.6,.43,.26),n1.r*.75+n2.r*.25)*(.8+.35*n0.r);float pa=smoothstep(.5,.66,n1.a)*(1.-sm),peb=smoothstep(.3,.6,n3.g)*pa;dirt=mix(dirt,mix(vec3(.42,.38,.37),vec3(.64,.59,.52),n0.a),peb*.62);dirt*=.9+.2*n2.r;
    vec3 sand=mix(vec3(.6,.47,.3),vec3(.8,.69,.49),n1.r)*(.9+.15*n2.r);
    sp.b=max(sp.b,smoothstep(.8,.55,wn.y));float rm=smoothstep(.3,.6,sp.b);vec3 rk=vec3(.3),rg=vec3(0.);if(rm>.01){vec4 ra=tri(vLW,wn,.13),rb=tri(vLW,wn,.52);rm=smoothstep(.35,.65,sp.b+(rb.r-.5)*.4);rk=strata(vLW,wn)*(.7+.5*ra.r)*mix(.7,1.08,smoothstep(.0,.25,rb.g));rk=mix(rk,mix(gc*.85,vec3(.24,.32,.09),ra.r),smoothstep(.6,.95,wn.y+(rb.r-.5)*.5+(ra.a-.5)*.35)*.85);rg=triG(vLW,wn,.13,1.1,.05)+triG(vLW,wn,.52,.45,.04);}
    diffuseColor.rgb=mix(mix(mix(gc,dirt,pm),sand,sm),rk,rm)*mix(.45,1.,sp.a);
    vec4 e1=texture2D(uGrad,g*.27)*2.-1.,e2=texture2D(uGrad,g*1.15)*2.-1.,e3=texture2D(uGrad,g*.52+.3)*2.-1.;vec2 gg=e1.rg*16.*.27*.3+e2.rg*16.*1.15*.07;gg+=e3.ba*64.*.52*.03*pa*pm;dg=mix(vec3(gg.x,0.,gg.y),rg,rm);dk=.42;`,
};
/** Спрощені поверхні для низького профілю: один шар шуму замість трипланарного рельєфу. */
const LITE = {
  cliff: 'vec4 a=texture2D(uNoise,(vLW.xz+vLW.yy*.7)*.3);diffuseColor.rgb=mix(strata(vLW,vWN)*(.7+.55*a.r),vec3(.3,.38,.12),smoothstep(.5,.8,normalize(vWN).y+(a.r-.5)*.6)*.8);',
  rock: 'vec4 a=texture2D(uNoise,(vLW.xz+vLW.yy*.7)*.3);diffuseColor.rgb*=.66+.66*a.r;', bark: 'vec4 a=texture2D(uNoise,vec2(vLW.x+vLW.z,vLW.y*.25)*.8);diffuseColor.rgb*=.62+.6*a.r;', soft: 'diffuseColor.rgb*=.99;', cloth: '',
  ground: `vec2 g=vLW.xz;vec4 sp=texture2D(uSplat,g/uSize+.5),n1=texture2D(uNoise,g*.27),n2=texture2D(uNoise,g*1.15);vec3 gc=texture2D(uTint,g/uSize+.5).rgb*(.74+.36*n1.r+.24*n2.r),dirt=mix(vec3(.36,.225,.125),vec3(.6,.43,.26),n1.r*.75+n2.r*.25),sand=mix(vec3(.6,.47,.3),vec3(.8,.69,.49),n1.r),rk=strata(vLW,vWN)*(.7+.5*n1.r);sp.b=max(sp.b,smoothstep(.8,.55,normalize(vWN).y));diffuseColor.rgb=mix(mix(mix(gc,dirt,smoothstep(.36,.62,sp.r+(n1.r-.5)*.55)),sand,smoothstep(.3,.7,sp.g)),rk,smoothstep(.35,.65,sp.b))*mix(.45,1.,sp.a);`,
};
export const LOOK = { lite: false };
function patchVertex(s, opt, normals = true) {
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${LIFE}\n${VERT}${opt.billboard ? 'attribute vec3 aN;' : ''}${opt.field ? 'attribute vec4 o;' : ''}`)
    .replace('#include <begin_vertex>', opt.field ? `
      vec3 transformed=vec3(position); vec2 fw=uCam.xz+mod(o.xy*${opt.field}.-uCam.xz+${opt.field / 2}.,vec2(${opt.field}.))-${opt.field / 2}.; vec2 fu=fw/uSize+.5; vec4 fs=texture2D(uSplat,fu); float fr=distance(fw,uCam.xz);
      vec4 org=vec4(fw.x,texture2D(uHeight,fu).r-.04,fw.y,1.); float cl=texture2D(uNoise,fw*.05).a;
      float gr=(1.-smoothstep(.22,.5,fs.r+(o.w-.5)*.2))*(1.-smoothstep(.12,.4,fs.g))*(1.-smoothstep(.2,.45,fs.b))*smoothstep(${opt.field / 2}.,${opt.field * 0.36},fr+o.w*3.)${opt.hole ? `*smoothstep(${(opt.hole - 1.8).toFixed(1)},${opt.hole.toFixed(1)},fr+o.w*1.5)` : ''}*(.5+.55*o.w+cl*.75)*mix(.55,1.,growAt(org.xyz));
      transformed*=gr; transformed.xz*=1.+fr*.022;` : `#include <begin_vertex>
      vec4 org=vec4(0.,0.,0.,1.);
      #ifdef USE_INSTANCING
        org=instanceMatrix*org;
      #endif
      org=modelMatrix*org; float gr=1.;
      ${opt.grow !== undefined ? `gr=mix(${opt.grow.toFixed(2)},1.,growAt(org.xyz)); transformed*=gr;` : ''}`)
    .replace('#include <project_vertex>', opt.billboard ? `
      float g0=gust(org.xz); vec3 bo=org.xyz; bo.x+=(g0-.45)*.55+sin(uTime*1.6+org.x*.5+org.z*.3)*.05; bo.y+=sin(uTime*2.1+org.z)*.04;
      ${opt.shake === 'tree' ? 'bo.xz+=uSway.zw*smoothstep(3.8,1.,distance(org.xz,uSway.xy));' : opt.shake ? 'for(int i=0;i<6;i++){vec4 k=uShake[i];if(abs(k.z)+abs(k.w)>.003){float q=smoothstep(1.7,.3,distance(org.xz,k.xy));bo.xz+=k.zw*q;}}' : ''}
      vec4 mvPosition=viewMatrix*vec4(bo,1.); float sc=length(instanceMatrix[0].xyz)*gr; float an=org.x*3.7+org.z*2.3+org.y+(g0-.5)*.7+sin(uTime*2.3+org.x*3.)*.05;
      if(-mvPosition.z<4.)sc*=smoothstep(.9,3.6,-mvPosition.z);${normals ? 'vec3 cp=uPlayer+vec3(0.,.9,0.)-uCam;float cl=dot(cp,cp),ct=dot(bo-uCam,cp)/max(cl,.01);if(ct>0.&&ct<.93&&cl<260.)sc*=smoothstep(.55,2.1,distance(bo,uCam+cp*ct));' : ''} mvPosition.xy+=mat2(cos(an),sin(an),-sin(an),cos(an))*position.xy*sc; gl_Position=projectionMatrix*mvPosition; vLW=bo;` : `
      vec4 lw=vec4(transformed,1.);
      ${opt.field ? `float ca=cos(o.z),sa=sin(o.z); lw.xz=mat2(ca,-sa,sa,ca)*lw.xz; lw.xyz+=org.xyz; float hh=position.y*gr; float gu=gust(fw); lw.xz+=vec2(.9,.55)*(gu-.36)*hh*1.35+vec2(sin(uTime*2.6+fw.x*1.3+o.w*6.),cos(uTime*2.2+fw.y*1.4))*hh*.06; press(lw.xyz,fw,hh); vGC=texture2D(uTint,fu).rgb*mix(.72,1.8,position.y*1.55)*(.86+.3*o.w)*mix(.6,1.,fs.a); vGC+=vGC*(gu-.42)*position.y*1.3;` : `
      #ifdef USE_INSTANCING
        lw=instanceMatrix*lw;
      #endif
      lw=modelMatrix*lw;`}
      ${opt.wind ? `float wa=max(0.,position.y)*${opt.wind.toFixed(2)}*2.; lw.xz+=vec2(.9,.55)*(gust(org.xz)-.4)*wa*3.; lw.x+=sin(uTime*2.3+org.x*2.+org.z)*wa*.35;` : ''}
      ${opt.bend ? 'press(lw.xyz,org.xz,max(0.,position.y));' : ''}
      vLW=lw.xyz; vec4 mvPosition=viewMatrix*lw; gl_Position=projectionMatrix*mvPosition;`);
  if (normals) s.vertexShader = s.vertexShader.replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
      ${opt.billboard ? 'transformedNormal=normalize(mat3(viewMatrix)*aN);' : ''}${opt.field ? 'transformedNormal=normalize(mat3(viewMatrix)*vec3(sin(o.z)*.35,1.,cos(o.z)*.35));' : ''}
      vWN=normalize((vec4(transformedNormal,0.)*viewMatrix).xyz);${opt.clothUV ? 'vGC=vec3(uv,0.);' : ''}`);
}
/** opt: std (фізичний матеріал), rough, detail, wind, grow, billboard, field, alive, glow, rim, bend, sss, flat */
export function mat(opt = {}) {
  const base = { color: opt.color ?? 0xffffff, vertexColors: opt.vc ?? true, side: opt.side ?? THREE.FrontSide, map: opt.map ?? null, alphaTest: opt.map ? 0.42 : 0, transparent: !!opt.transparent };
  const m = opt.std ? new THREE.MeshStandardMaterial({ ...base, roughness: opt.rough ?? 0.92, metalness: 0 }) : new THREE.MeshLambertMaterial(base);
  if (opt.clothUV) m.defines = { ...m.defines, USE_UV: '' };
  const glow = { value: new THREE.Color(opt.glow ?? 0) }; m.userData.glow = glow; const own = opt.uniforms ?? {};
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uGlow: glow }, own); patchVertex(s, opt); if (opt.vertex) s.vertexShader = opt.vertex(s.vertexShader);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${LIFE}\nvarying vec3 vLW,vWN,vGC;uniform vec3 uGlow,uSun,uSunC;uniform sampler2D uNoise,uGrad,uSplat,uTint;uniform float uSize,uRimK;vec3 dg,wn;float dk;
        vec3 strata(vec3 p,vec3 n){float w=texture2D(uNoise,p.xz*.021).r*5.+texture2D(uNoise,p.xz*.11+p.y*.02).r*.9;float y=p.y+w;float a=texture2D(uNoise,vec2(y*.055,.31)).r,b=texture2D(uNoise,vec2(y*.23,.67)).r;vec3 c=mix(vec3(.27,.245,.285),vec3(.66,.565,.47),smoothstep(.28,.72,a*.65+b*.4));c=mix(c,vec3(.44,.47,.5),smoothstep(.55,.8,texture2D(uNoise,p.xz*.05+p.y*.03).a)*.55);return c*(.8+.35*b);}
        vec3 triG(vec3 p,vec3 n,float s,float kr,float kg){vec3 w=abs(n);w*=w;w*=w;w/=w.x+w.y+w.z+1e-4;vec4 a=texture2D(uGrad,p.zy*s)*2.-1.,b=texture2D(uGrad,p.xz*s)*2.-1.,c=texture2D(uGrad,p.xy*s)*2.-1.;vec2 k=vec2(16.*kr,64.*kg)*s,u=a.rg*k.x+a.ba*k.y,v=b.rg*k.x+b.ba*k.y,q=c.rg*k.x+c.ba*k.y;return vec3(0.,u.y,u.x)*w.x+vec3(v.x,0.,v.y)*w.y+vec3(q.x,q.y,0.)*w.z;}
        vec4 tri(vec3 p,vec3 n,float s){vec3 w=abs(n);w*=w;w*=w;w/=w.x+w.y+w.z+1e-4;return texture2D(uNoise,p.zy*s)*w.x+texture2D(uNoise,p.xz*s)*w.y+texture2D(uNoise,p.xy*s)*w.z;}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${opt.field ? 'diffuseColor.rgb=vGC;' : ''}${opt.detail ? (LOOK.lite ? `{${LITE[opt.detail]}}` : `{wn=normalize(vWN);${DETAIL[opt.detail]}}`) : ''}`)
      .replace('#include <normal_fragment_begin>', opt.billboard || opt.flat || opt.field ? 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;float faceDirection=1.;' : '#include <normal_fragment_begin>')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${opt.detail && opt.detail !== 'cloth' && !LOOK.lite ? 'float ds=length(vViewPosition);if(ds<70.){vec3 wg=dg-dot(dg,wn)*wn;normal=normalize(normal-dk*smoothstep(70.,20.,ds)*(viewMatrix*vec4(wg,0.)).xyz);}' : ''}`)
      .replace('#include <opaque_fragment>', `
        ${opt.sss ? `vec3 sv=normalize((viewMatrix*vec4(uSun,0.)).xyz);float th=pow(max(0.,dot(-normalize(vViewPosition),sv)*.6+.4),3.);outgoingLight+=diffuseColor.rgb*uSunC*th*${opt.sss.toFixed(2)}${opt.field ? '*smoothstep(0.,.5,dot(vGC,vec3(.8)))' : ''};` : ''}
        #include <opaque_fragment>
        ${opt.rim ? `float rm=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),2.6); gl_FragColor.rgb+=(uSunC*.22+vec3(.1,.1,.16))*rm*uRimK*${opt.rim.toFixed(2)};` : ''}
        ${opt.fragment ?? ''}
        ${opt.alive ? 'gl_FragColor.rgb+=uGlow;' : `float L=lifeAt(vLW); float g=dot(gl_FragColor.rgb,vec3(.3,.59,.11));
        vec3 dead=mix(vec3(g),gl_FragColor.rgb,.16)*vec3(.7,.76,1.12)+vec3(.008,.01,.03);
        gl_FragColor.rgb=mix(dead,gl_FragColor.rgb+uGlow*(.75+.25*sin(uTime*1.3+vLW.x*.4)),L);
        gl_FragColor.rgb+=vec3(1.4,1.,.5)*waveAt(vLW);`}`);
    if (opt.head) s.fragmentShader = s.fragmentShader.replace('void main() {', opt.head[0] + '\nvoid main() {\n' + opt.head[1]);
  };
  m.customProgramCacheKey = () => JSON.stringify([LOOK.lite, opt.std, opt.detail, opt.wind, opt.grow, opt.billboard, opt.field, opt.hole, opt.alive, opt.rim, opt.bend, opt.flat, opt.sss, opt.shake, opt.clothUV, opt.fragment, opt.head, String(opt.vertex ?? '')]);
  if (opt.billboard) { const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: opt.map, alphaTest: 0.42 }); d.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); patchVertex(s, opt, false); }; d.customProgramCacheKey = () => 'leafdepth' + opt.grow + opt.shake + String(opt.vertex ?? ''); m.userData.depth = d; }
  return m;
}
const C = new THREE.Color();
export function paint(g, col) {
  g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); g.computeVertexNormals();
  const p = g.attributes.position, a = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { typeof col === 'function' ? col(p.getX(i), p.getY(i), p.getZ(i), C) : C.set(col); C.toArray(a, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
export function paintSmooth(g, col) { const g2 = g.index ? g.toNonIndexed() : g; const n = g2.attributes.normal.clone(); const out = paint(g2, col); out.setAttribute('normal', n); return out; }
export const merge = (list) => mergeGeometries(list, false);
export const xf = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
export function limb(pts, r0, r1, seg = 10, sides = 8) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), fr = c.computeFrenetFrames(seg), pos = [], idx = [];
  for (let i = 0; i <= seg; i++) { const t = i / seg, p = c.getPointAt(t), r = r0 + (r1 - r0) * t; for (let j = 0; j <= sides; j++) { const a = j / sides * Math.PI * 2, n = fr.normals[i], b = fr.binormals[i]; pos.push(p.x + (n.x * Math.cos(a) + b.x * Math.sin(a)) * r, p.y + (n.y * Math.cos(a) + b.y * Math.sin(a)) * r, p.z + (n.z * Math.cos(a) + b.z * Math.sin(a)) * r); if (i < seg && j < sides) { const k = i * (sides + 1) + j, w = sides + 1; idx.push(k, k + 1, k + w, k + 1, k + w + 1, k + w); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export const haloTex = canvasTex(128, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.16, 'rgba(255,255,255,.5)'); r.addColorStop(0.45, 'rgba(255,255,255,.08)'); r.addColorStop(0.75, 'rgba(255,255,255,.01)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
/** Гало гасне, коли підходить до камери ближче ~3 м: воно не закриває мордочку героя й не дає ватної плями на екрані. */
function fadeNear(m) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHD;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvHD=-mvPosition.z;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHD;').replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\ndiffuseColor.a*=smoothstep(.8,3.,vHD);');
  };
  m.customProgramCacheKey = () => 'halo-near';
  return m;
}
export function halo(color, size, opacity = 1) { const s = new THREE.Sprite(fadeNear(new THREE.SpriteMaterial({ map: haloTex, color, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))); s.scale.setScalar(size); s.userData.base = size; HALOS.add(s); return s; }
export const shader = (o) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, ...o, uniforms: { ...U, ...o.uniforms } });
