// Кінематографічна обробка кадру: AO, сонячні промені, світіння, наземний туман, тон і віньєтка.
import * as THREE from 'three';
import { U } from './gfx.js';
const V = 'varying vec2 u;void main(){u=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', H = THREE.HalfFloatType;
const COMMON = `varying vec2 u;uniform sampler2D tC,tD;uniform vec2 px;uniform mat4 iP,iV;uniform vec2 nf;float lin(float d){return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));}vec3 vp(vec2 q){float d=texture2D(tD,q).r;vec4 p=iP*vec4(vec3(q,d)*2.-1.,1.);return p.xyz/p.w;}float ign(vec2 p){return fract(52.98*fract(dot(p,vec2(.0671,.00584))));}\n`;
const pass = (f, u, defines = {}) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: COMMON + f, uniforms: u, depthTest: false, depthWrite: false, defines });
export class Post {
  /** grade — власна кольорокорекція замість ігрової (прототипи). */
  constructor(gl, grade) {
    this.gl = gl; this._v = new THREE.Vector3(); this._d = new THREE.Vector3(); this._i = {}; this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const s = this.s = { tC: { value: null }, tD: { value: null }, tB: { value: null }, tR: { value: null }, tA: { value: null }, px: { value: new THREE.Vector2() }, iP: { value: new THREE.Matrix4() }, iV: { value: new THREE.Matrix4() }, nf: { value: new THREE.Vector2() }, sun: { value: new THREE.Vector3() }, ray: { value: 0 }, rayC: { value: new THREE.Color() }, mist: { value: new THREE.Color() }, mistK: { value: 0.3 }, bloomP: { value: new THREE.Vector3(1.15, 2.4, 0.55) }, aoK: { value: 1 }, dir: { value: new THREE.Vector2() }, step: { value: 0 }, eye: { value: new THREE.Vector3() }, focus: { value: 0 }, uSun: U.uSun, uTime: U.uTime, uNoise: U.uNoise, uDawn: U.uDawn };
    this.bright = pass(`uniform vec3 sun,bloomP;uniform float ray;void main(){vec3 c=vec3(0.);float sk=0.;for(int i=0;i<4;i++){vec2 q=u+(vec2(i&1,i>>1)-.5)*px*2.;vec3 k=min(texture2D(tC,q).rgb,vec3(4.));c+=k;sk+=step(.99999,texture2D(tD,q).r)*min(1.5,dot(k,vec3(.4)));}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(bloomP.x,bloomP.y,l),sk*.25*smoothstep(.75,.0,distance((u-sun.xy)*vec2(px.y/px.x,1.),vec2(0.))));}`, s);
    this.blur = pass(`uniform vec2 dir;void main(){vec3 c=texture2D(tC,u).rgb*.2;for(int i=1;i<5;i++){vec2 o=dir*px*(float(i)*2.-.5);float w=.2*exp(-float(i*i)*.13);c+=(texture2D(tC,u+o).rgb+texture2D(tC,u-o).rgb)*w;}gl_FragColor=vec4(c*.72,1.);}`, s);
    this.radial = pass(`uniform vec3 sun;void main(){vec2 d=(sun.xy-u)*STEP;float a=0.,w=1.,t=0.;vec2 q=u+d*ign(gl_FragCoord.xy)*JIT;for(int i=0;i<12;i++){vec2 e=clamp(q,0.,1.);a+=texture2D(tC,e).CH*w;t+=w;w*=.93;q+=d;}gl_FragColor=vec4(a/t);}`, s, { STEP: '.065', CH: 'a', JIT: '1.' });
    this.radial2 = this.radial.clone(); this.radial2.uniforms = s; this.radial2.defines = { STEP: '.0075', CH: 'r', JIT: '0.' };
    this.ao = pass(`void main(){float d0=texture2D(tD,u).r;if(d0>.9999){gl_FragColor=vec4(1.);return;}vec3 p=vp(u);if(-p.z>70.){gl_FragColor=vec4(1.);return;}vec3 a=vp(u+vec2(px.x,0.))-p,b=p-vp(u-vec2(px.x,0.)),c=vp(u+vec2(0.,px.y))-p,e=p-vp(u-vec2(0.,px.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e));
      float o=0.,r=min(.16,.55/-p.z),j=ign(gl_FragCoord.xy)*6.283;for(int i=0;i<10;i++){float f=(float(i)+.5)/10.,t=j+float(i)*2.4;vec3 v=vp(u+vec2(cos(t),sin(t)*px.y/px.x)*r*f)-p;float l=length(v);o+=max(0.,dot(v/max(l,.001),n)-.12)*smoothstep(1.5,.2,l);}gl_FragColor=vec4(clamp(1.-o*.2,0.,1.));}`, s);
    this.aoBlur = pass(`void main(){float z=lin(texture2D(tD,u).r),a=0.,w=0.;for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){vec2 q=u+(vec2(x,y)-.5)*px;float k=max(.02,1.-abs(lin(texture2D(tD,q).r)-z)*2.5);a+=texture2D(tC,q).r*k;w+=k;}gl_FragColor=vec4(a/w);}`, s);
    this.out = pass(`uniform sampler2D tB,tR,tA,uNoise;uniform vec3 rayC,mist,uSun,eye,bloomP;uniform float ray,mistK,uTime,uDawn,aoK;
      void main(){vec3 c=texture2D(tC,u).rgb;float d=texture2D(tD,u).r;vec3 p=vp(u);float D=length(p);vec3 w=(iV*vec4(p,1.)).xyz,v=normalize(w-eye);
      #ifdef AO
        float ao=texture2D(tA,u).r;c*=mix(vec3(1.),mix(vec3(.2,.21,.24),vec3(1.),ao),smoothstep(75.,30.,D)*aoK);
      #endif
      if(d<.99999){float n=texture2D(uNoise,w.xz*.012+uTime*.004).r*.7+texture2D(uNoise,w.xz*.03-uTime*.006).r*.5;float m=(1.-exp(-max(0.,D-14.)*.02))*smoothstep(14.,38.,D)*exp(-max(0.,w.y+.5)*.3)*smoothstep(.3,.85,n)*step(-14.,w.y);float s=pow(max(0.,dot(v,uSun)),6.);c=mix(c,mist+rayC*s*.6,clamp(m*mistK*1.6,0.,.75));c+=rayC*s*(1.-exp(-D*.012))*.22;}
      #ifdef RAYS
        c+=rayC*texture2D(tR,u).r*ray;
      #endif
      #ifdef BLOOM
        c+=texture2D(tB,u).rgb*bloomP.z;
      #endif
      ${grade ?? `c*=mix(1.12,.98,uDawn);vec3 k=max(c-.55,0.);c=min(c,.55)+.45*(1.-exp(-k/.45));float g=dot(c,vec3(.3,.59,.11));c=mix(vec3(g),c,1.07);c=mix(c*vec3(.93,.95,1.07),c*vec3(1.05,1.,.93),smoothstep(.0,.65,g));
      vec2 q=(u-.5);c*=1.-dot(q,q)*.5;`}c=max(c,0.);c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));gl_FragColor=vec4(c+(ign(gl_FragCoord.xy)-.5)/255.,1.);}`, s);
  }
  configure(q, w, h) {
    this.q = q; for (const k of ['main', 'A', 'B', 'C', 'R', 'R2', 'O', 'O2']) this[k]?.dispose(); const rt = (a, b, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, a | 0), Math.max(1, b | 0), { type: H, depthBuffer: false, ...o });
    const D = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.main = rt(w, h, { depthBuffer: true, depthTexture: D, samples: q.msaa }); this.A = rt(w / 4, h / 4); this.B = rt(w / 4, h / 4); this.C = rt(w / 4, h / 4); this.R = rt(w / 4, h / 4); this.R2 = rt(w / 4, h / 4); this.O = rt(w / 2, h / 2, { type: THREE.UnsignedByteType }); this.O2 = rt(w / 2, h / 2, { type: THREE.UnsignedByteType });
    this.out.defines = { ...(q.ao ? { AO: 1 } : {}), ...(q.rays ? { RAYS: 1 } : {}), ...(q.bloom ? { BLOOM: 1 } : {}) }; this.out.needsUpdate = true;
  }
  run(m, src, dst) { const s = this.s; s.tC.value = src.texture; s.px.value.set(1 / (dst?.width ?? this.main.width), 1 / (dst?.height ?? this.main.height)); this.quad.material = m; this.gl.setRenderTarget(dst); this.gl.render(this.scene, this.cam); }
  render(scene, cam) {
    const { gl, s, q } = this; gl.setRenderTarget(this.main); gl.render(scene, cam); const info = Object.assign(this._i, gl.info.render);
    s.tD.value = this.main.depthTexture; s.iP.value.copy(cam.projectionMatrixInverse); s.iV.value.copy(cam.matrixWorld); s.nf.value.set(cam.near, cam.far); s.eye.value.copy(cam.position);
    const v = this._v.copy(cam.position).addScaledVector(U.uSun.value, 300).project(cam), dot = U.uSun.value.dot(cam.getWorldDirection(this._d)); s.sun.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, 0); const on = Math.max(0, Math.min(1, (dot - 0.15) * 2.2)); s.ray.value = this.rayK * on;
    const sh = gl.shadowMap.autoUpdate; gl.shadowMap.autoUpdate = false;
    if (q.rays || q.bloom) this.run(this.bright, this.main, this.A);
    if (q.bloom) { s.dir.value.set(1, 0); this.run(this.blur, this.A, this.B); s.dir.value.set(0, 1); this.run(this.blur, this.B, this.C); s.tB.value = this.C.texture; }
    if (q.rays && on > 0) { this.run(this.radial, this.A, this.R); this.run(this.radial2, this.R, this.R2); } s.tR.value = this.R2.texture;
    if (q.ao) { this.run(this.ao, this.main, this.O); this.run(this.aoBlur, this.O, this.O2); s.tA.value = this.O2.texture; }
    this.run(this.out, this.main, null); gl.shadowMap.autoUpdate = sh; this.info = info;
  }
}
Post.prototype.rayK = 1;
