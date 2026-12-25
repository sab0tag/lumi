// Небо, рельєф, острівці, водоспади, потоки, пилок у повітрі. Збирає сцену докупи.
import * as THREE from 'three';
import { U, LIFE, mat, paint, paintSmooth, merge, xf, shader } from './gfx.js';
import * as W from './world.js';
import * as N from './nature.js';
import { buildMaps, grassColor, grassField } from './environment.js';
import { createWater } from './water.js';
import { buildLand } from './valley-view.js';
const { instanced, blob, leafCloud } = N, { rng, noise, smooth } = W, col = (h) => new THREE.Color(h);
function ground() {
  const rings = 144, segs = 340, pos = [], idx = [];
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= segs; j++) {
    const a = j / segs * Math.PI * 2, r = W.edge(a) * (i / rings) * 0.9999, x = Math.cos(a) * r, z = Math.sin(a) * r, y = W.terrainRaw(x, z);
    pos.push(x, y, z);
  }
  // діагональ кожної клітинки йде вздовж схилу, інакше на стінах видно зубці
  const Y = (k) => pos[k * 3 + 1], w = segs + 1; for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) { const k = i * w + j; if (Math.abs(Y(k + 1) - Y(k + w)) <= Math.abs(Y(k) - Y(k + w + 1))) idx.push(k, k + 1, k + w, k + 1, k + w + 1, k + w); else idx.push(k, k + 1, k + w + 1, k, k + w + 1, k + w); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat({ std: true, vc: false, detail: 'ground', rough: 0.95 })); m.receiveShadow = true; m.renderOrder = 4; return m; // після трави й дерев, щоб не малювати закрите
}
/** Скелястий низ острова: ребра, уступи порід і кілька нижніх шпилів, а не рівний конус. */
function underside(radius, topY, depth, segs, rings, seed) {
  const pos = [], idx = [], spikes = [0, 1, 2].map((k) => { const a = seed * 1.7 + k * 2.1 + noise(seed, k) * 1.2; return [Math.cos(a), Math.sin(a), 0.45 + 0.35 * noise(seed + 9, k * 3)]; });
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= segs; j++) {
    const a = j / segs * Math.PI * 2, t = i / rings, cx = Math.cos(a), cz = Math.sin(a), n = noise(cx * 3 + seed + 10, cz * 3 + t * 4 + 10), n2 = noise(cx * 9 + seed + 20, cz * 9 + t * 9 + 20), rib = noise(cx * 5 + seed + 40, cz * 5 + 40), led = t * 7 + n * 1.5, st = (Math.floor(led) + smooth(0.55, 1, led % 1)) / 7 - t;
    const r = radius(a) * (i === 0 ? 1 : Math.max(0, Math.pow(1 - t, 0.72) * (0.76 + n * 0.3 + (rib - 0.5) * 0.36 * smooth(0, 0.3, t)) - st * 0.5 + 0.03 * (n2 - 0.5)) * smooth(1, 0.985, t)); let drop = 0; for (const [sx, sz, l] of spikes) drop += l * Math.pow(Math.max(0, cx * sx + cz * sz), 6) * Math.sin(Math.min(1, t * 1.15) * 3.1416);
    pos.push(cx * r, topY(cx * radius(a), cz * radius(a)) - (t + drop * 0.42) * depth * (0.7 + n * 0.45) + (i ? (n2 - 0.5) * depth * 0.05 : 0), cz * r);
    if (i < rings && j < segs) { const k = i * (segs + 1) + j, w = segs + 1; idx.push(k, k + 1, k + w, k + 1, k + w + 1, k + w); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const a = col('#ffffff'), b = col('#7d7a9a'), moss = col('#a9c96a'); return paintSmooth(g, (x, y, z, c) => { c.copy(a).lerp(b, smooth(0, -depth * 0.9, y - topY(x, z) * 0.2)); if (y > topY(x, z) - depth * 0.05) c.lerp(moss, 0.7); });
}
function islets(root) {
  const geos = [], tops = [];
  for (const o of W.ISLETS) {
    const R = (a) => W.isletRim(o, a), N = 9, S = 48, pos = [], idx = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= S; j++) { const a = j / S * 6.28319, q = R(a) * i / N * 0.999, x = Math.cos(a) * q, z = Math.sin(a) * q; pos.push(x, W.isletTop(o, x + o.x, z + o.z) - o.y, z); if (i < N && j < S) { const k = i * (S + 1) + j, w = S + 1; idx.push(k, k + 1, k + w, k + 1, k + w + 1, k + w); } }
    const top = new THREE.BufferGeometry(); top.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); top.setIndex(idx); top.computeVertexNormals(); tops.push(xf(paintSmooth(top, (x, y, z, c) => grassColor(x + o.x, z + o.z, c)), o.x, o.y, o.z));
    geos.push(xf(underside(R, () => 0.02, o.r * 1.8, 60, 18, o.x), o.x, o.y, o.z));
  }
  const tm = new THREE.Mesh(merge(tops), mat({ std: true, detail: 'soft' })); tm.receiveShadow = true; root.add(tm);
  const m = new THREE.Mesh(merge(geos), mat({ std: true, detail: 'cliff' })); m.receiveShadow = true; root.add(m);
  // далекі острови на обрії
  const r = rng(5), far = W.FAR; for (let i = 0; i < far.length * 4; i++) r(); // ті самі випадкові числа, що й раніше: листя не змінюється
  const rim = (a, s) => 1 + 0.07 * Math.sin(a * 2 + s) + 0.05 * Math.sin(a * 5 + s), cap = (s) => { const g = new THREE.SphereGeometry(1, 36, 8, 0, 6.2832, 0, Math.PI / 2).scale(1, W.FAR_CAP, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), k = rim(Math.atan2(z, x), s) * 1.01, e = Math.hypot(x, z) > 0.995; p.setXYZ(i, x * k, p.getY(i) - (e ? 0.05 : 0), z * k); } g.computeVertexNormals(); return g; };
  const forms = [3, 11, 27].map((seed, k) => merge([paintSmooth(cap(seed), (x, y, z, c) => c.set('#5f8f3c').lerp(col('#9fb550'), noise(x * 3 + seed, z * 3))), underside((a) => rim(a, seed), () => 0, [1.9, 1.35, 2.5][k], 36, 12, seed)])), lv = [], bl = [], C2 = [['#2c5a26', '#93b84a'], ['#e78ab2', '#ffdbe8'], ['#3a6a2a', '#a9c052'], ['#c9812e', '#f7cb62']];
  far.forEach((o, i) => { for (let k = 0, n = 3 + i % 4; k < n; k++) { const a = o.a + k * 2.4, d = (0.15 + 0.17 * k) * o.s, big = k === i % n ? 1.5 : 0.85, h = C2[(k + i) % 4], x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d, y = o.y + W.FAR_CAP * o.s * Math.sqrt(1 - (d / o.s) ** 2), R = 0.17 * o.s * big; for (let q = 0; q < 3; q++) blob((k + i) % 4 === 1 ? bl : lv, r, x + Math.cos(q * 2.1 + a) * R * 0.6, y + R * (1.35 + q * 0.35), z + Math.sin(q * 2.1 + a) * R * 0.6, R * (1 - q * 0.17), 9, R * 1.25, ...h); } });
  leafCloud(root, bl, { grow: 0.8, size: 400, tex: 'blossom', shadow: false });
  leafCloud(root, lv, { grow: 0.8, size: 400, shadow: false });
  forms.forEach((g, k) => root.add(instanced(g, mat({ std: true, detail: 'cliff', rough: 1 }), far.filter((_, i) => i % 3 === k), (o, d) => { d.position.set(o.x, o.y, o.z); d.scale.setScalar(o.s); d.rotation.y = o.a; })));
}

function falls(root) {
  const g = []; for (const o of W.ISLETS.filter((k) => k.fall)) for (const [a, w] of [[Math.atan2(-o.z, -o.x) + 0.55, 2.2], [Math.atan2(-o.z, -o.x) - 0.5, 1.1]]) {
    const p = new THREE.PlaneGeometry(w, 34, 6, 20).translate(0, -17, 0), q = p.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i); q.setZ(i, 1.3 * (1 - Math.exp(y * 0.5))); }
    g.push(xf(p, o.x + Math.cos(a) * W.isletRim(o, a) * 0.97, o.y + 0.1, o.z + Math.sin(a) * W.isletRim(o, a) * 0.97, 0, Math.PI / 2 - a, 0));
  }
  g.forEach((k) => k.computeVertexNormals());
  root.add(new THREE.Mesh(merge(g), shader({ side: THREE.DoubleSide, vertexShader: 'varying vec2 u;varying vec3 w;void main(){u=uv;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: `${LIFE}varying vec2 u;varying vec3 w;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){float s=n(vec2(u.x*13.,u.y*7.+uTime*1.5))*.6+n(vec2(u.x*27.,u.y*16.+uTime*2.6))*.4;float a=smoothstep(0.,.18,u.x)*smoothstep(1.,.82,u.x)*smoothstep(0.,.55,u.y)*(.35+.65*s)*mix(.25,1.,uDawn);gl_FragColor=vec4(mix(vec3(.45,.75,.95),vec3(1.),smoothstep(.35,.75,s)),a*.9);}` })));
}
function updrafts(root) {
  return W.UPDRAFTS.map((u) => {
    const h = u.top - u.y0, on = { value: 0 }, m = new THREE.Mesh(new THREE.CylinderGeometry(u.r * 1.1, u.r * 0.85, h, 28, 1, true).translate(0, h / 2, 0), shader({ side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uOn: on, uH: { value: h } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float uTime,uOn,uH;varying vec2 u;float h(float n){return fract(sin(n*91.7)*4375.5);}
      void main(){float a=0.;for(int k=0;k<2;k++){float q=14.+float(k)*9.,x=u.x*q+u.y*(1.5+float(k)),c=floor(x),f=abs(fract(x)-.5)*2.,s=fract(u.y*uH*.045-uTime*(.22+.2*h(c+float(k)*7.))+h(c));a+=smoothstep(.55,0.,f)*smoothstep(0.,.5,s)*smoothstep(1.,.72,s)*step(.35,h(c+3.));}
      a*=smoothstep(0.,.1,u.y)*smoothstep(1.,.6,u.y);a=a*.2+.05*smoothstep(0.,.1,u.y)*smoothstep(1.,.3,u.y);gl_FragColor=vec4(vec3(1.,.95,.8)*a*uOn,1.);}` }));
    m.position.set(u.x, u.y0, u.z); root.add(m); return { u, on };
  });
}
function sky(root) {
  const s = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 20), shader({ side: THREE.BackSide, depthTest: true, transparent: false, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: `uniform float uTime,uDawn,uLow;uniform vec3 uDay;varying vec3 d;
    float h(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5);}float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
    float fb(vec3 p){return n(p)*.5+n(p*2.1)*.27+n(p*4.3)*.15+n(p*8.7)*.08;}
    void main(){vec3 v=normalize(d);float y=v.y;
      vec3 night=mix(mix(vec3(.36,.24,.42),vec3(.13,.12,.34),smoothstep(-.02,.32,y)),vec3(.03,.035,.14),smoothstep(.25,.85,y));
      float lo=uLow,gl=pow(max(dot(normalize(v.xz+1e-4),normalize(uDay.xz)),0.),2.);vec3 day=mix(mix(mix(vec3(.66,.83,.95),mix(vec3(.93,.6,.6),vec3(1.,.62,.3),gl),lo),mix(vec3(.3,.58,.9),vec3(.62,.5,.72),lo),smoothstep(-.02,.3,y)),mix(vec3(.07,.27,.66),vec3(.2,.24,.56),lo),smoothstep(.16,.9,y));
      vec3 c=mix(night,day,uDawn);
      vec3 sd=uDay;float s=max(dot(v,sd),0.);c+=mix(vec3(.25,.12,.2),vec3(1.,.66,.3),uDawn)*(pow(s,7.)*.2+pow(s,70.)*.4)+vec3(5.,3.9,2.4)*smoothstep(.9978,.9988,s)*uDawn;
      vec3 q=floor(v*170.);float st=step(.9965,h(q))*smoothstep(.75,.1,length(fract(v*170.)-.5))*smoothstep(.02,.3,y);c+=st*(.6+.4*sin(uTime*2.+h(q+1.)*40.))*(1.-uDawn)*1.4;
      vec3 md=normalize(vec3(-.5,.42,-.76));float m=dot(v,md),R=.968;if(m>R){vec3 l=(v-md*m)/sqrt(1.-R*R);float cr=fb(l*3.2+4.);float ed=smoothstep(R,R+.0016,m);vec3 mc=mix(vec3(.62,.82,.8),vec3(.95,1.,.94),smoothstep(.3,.7,cr))*(.72+.4*dot(normalize(l+vec3(0,0,.4)),normalize(sd)));c=mix(c,mc,ed*mix(.92,.4,uDawn));}c+=vec3(.3,.5,.55)*pow(max(m,0.),18.)*.28*(1.-.7*uDawn);
      float cl=smoothstep(.46,.72,fb(vec3(v.x/(abs(y)+.22)*1.3+uTime*.006,v.z/(abs(y)+.22)*1.3,uTime*.008)))*smoothstep(.0,.2,y);c=mix(c,mix(vec3(.34,.28,.52),mix(vec3(1.,.99,.98),mix(vec3(.95,.62,.62),vec3(1.,.74,.45),gl),lo),uDawn),cl*mix(.55,.8,uDawn));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }` })); s.frustumCulled = false; s.renderOrder = 5; root.add(s); // останнім: лише там, де нічого не затуляє

  // море хмар під островом
  const r = rng(12), puffs = []; for (let i = 0; i < 260; i++) { const a = r() * 6.283, d = 74 + Math.pow(r(), 1.3) * 230; puffs.push([Math.cos(a) * d, -38 + r() * 9 + (d < 110 ? -5 : 0), Math.sin(a) * d, 9 + r() * 15 + d * 0.035, r()]); }
  for (let i = 0; i < 70; i++) { const a = r() * 6.283, d = r() * 95; puffs.push([Math.cos(a) * d, -46, Math.sin(a) * d, 18, r()]); }
  for (let i = 0; i < 20; i++) { const a = r() * 6.283, d = 190 + r() * 90, y = 28 + r() * 60; for (let k = 0; k < 5; k++) puffs.push([Math.cos(a + k * 0.045) * d, y + (k % 2) * 3, Math.sin(a + k * 0.045) * d, 7 + (2 - Math.abs(k - 2)) * 4, r()]); }
  puffs.sort((a, b) => Math.hypot(a[0], a[2]) - Math.hypot(b[0], b[2])); const cmat = shader({ transparent: false, depthWrite: true, vertexShader: `uniform float uTime;varying vec3 n,w;varying float dist;void main(){vec4 o=instanceMatrix*vec4(0.,0.,0.,1.);float s=length(instanceMatrix[0].xyz);vec3 p=normalize(position);p*=1.+.13*sin(p.x*5.+o.x)+.1*sin(p.y*6.+p.z*7.+o.z+uTime*.1);n=normalize(p);w=o.xyz+p*vec3(s*1.45,s*.62,s*1.15);w.x+=sin(uTime*.05+o.z*.1)*3.;vec4 m=viewMatrix*vec4(w,1.);dist=-m.z;gl_Position=projectionMatrix*m;}`, fragmentShader: `uniform sampler2D uNoise;uniform vec3 uDay;uniform float uDawn,uLow;varying vec3 n,w;varying float dist;void main(){float q=texture2D(uNoise,w.xz*.011+w.y*.017).r*.6+texture2D(uNoise,w.xz*.037-w.y*.03).r*.4;float l=smoothstep(-.4,1.,mix(n.y+n.x*.3-n.z*.2,dot(n,uDay)*.8+n.y*.35,uLow)+(q-.5)*1.1);vec3 c=mix(mix(vec3(.12,.1,.27),vec3(.42,.33,.58),l),mix(mix(vec3(.6,.72,.92),vec3(1.,.99,.97),l),mix(vec3(.38,.27,.46),vec3(.86,.52,.36),l),uLow),uDawn);vec3 f=mix(vec3(.36,.24,.42),mix(vec3(.72,.86,.96),vec3(.72,.46,.42),uLow),uDawn);float b=smoothstep(-30.,-42.,w.y);c=mix(c,f,max(smoothstep(90.,330.,dist)*.85,b*.6));gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    }` }), cput = (p, d) => { d.position.set(p[0], p[1], p[2]); d.scale.setScalar(p[3]); }; const near = instanced(new THREE.IcosahedronGeometry(1, 2), cmat, puffs.slice(0, 150), cput); near.userData.dry = true; root.add(near, instanced(new THREE.IcosahedronGeometry(1, 1), cmat, puffs.slice(150), cput));
  const fl = new THREE.Mesh(new THREE.CircleGeometry(780, 64).rotateX(-Math.PI / 2).translate(0, -43, 0), shader({ transparent: false, depthWrite: true, vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float uDawn,uLow;void main(){gl_FragColor=vec4(mix(vec3(.36,.24,.42),mix(vec3(.72,.86,.96),vec3(.72,.46,.42),uLow),uDawn),1.);\n#include <colorspace_fragment>\n}` })); root.add(fl);
}
function motes(root) {
  const r = rng(3), n = 420, p = new Float32Array(n * 3), k = new Float32Array(n * 2); for (let i = 0; i < n; i++) { p.set([r() * 50, r() * 16, r() * 50], i * 3); k.set([r(), i % 3 === 0 ? 1 : 0], i * 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 2));
  const m = new THREE.Points(g, shader({ vertexShader: `${LIFE}uniform vec3 uPlayer;attribute vec2 k;varying float a,pet,rot;varying vec3 c;void main(){pet=k.y;vec3 q=position;q.y-=pet*uTime*(.7+k.x*.5);q.x+=sin(uTime*.4+k.x*40.)*1.5+pet*uTime*.8;q.z+=cos(uTime*.33+k.x*30.)*1.5;vec3 b=uPlayer-vec3(25.,3.,25.);vec3 w=b+mod(q-b,vec3(50.,16.,50.));vec3 dp=w-uPlayer-vec3(0.,.8,0.);float pr=smoothstep(3.,.2,length(dp));w+=normalize(dp+.001)*pr*1.9;float L=lifeAt(w);vec4 m=viewMatrix*vec4(w,1.);gl_Position=projectionMatrix*m;rot=uTime*(1.+k.x)+k.x*20.;
    a=(pet>.5?L*.9:(.3+.5*L+pr*1.5)*(.5+.5*sin(uTime*(1.+k.x*2.)+k.x*50.))*mix(1.,.42,uDawn))*smoothstep(25.,18.,distance(w.xz,uPlayer.xz));c=pet>.5?vec3(1.,.62,.78):mix(vec3(.6,.75,1.),vec3(1.,.85,.45),L);gl_PointSize=min(26.,(pet>.5?62.:mix(85.,38.,uDawn))*(.7+k.x*.7)/-m.z);}`, fragmentShader: `varying float a,pet,rot;varying vec3 c;void main(){vec2 u=gl_PointCoord*2.-1.;float v;if(pet>.5){u=mat2(cos(rot),sin(rot),-sin(rot),cos(rot))*u;v=smoothstep(1.,.85,length(vec2(u.x,u.y*(1.7+.9*sin(rot*1.3)))));}else{float d=length(u);v=smoothstep(1.,0.,d)*.4+smoothstep(.35,.1,d);}if(v*a<.02)discard;gl_FragColor=vec4(c,v*a);
    #include <colorspace_fragment>
    }` })); m.frustumCulled = false; root.add(m); return m;
}
/** Стовп світла-дороговказ: видно здалеку, вгорі розчиняється. Трохи затуляє небо, тож лишається золотим і на світлому. */
export function createBeam(r, h, color, power) {
  const on = { value: 0 }, m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24, 1, true).translate(0, h / 2, 0), shader({ side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uOn: on, uC: { value: new THREE.Color(color) }, uPow: { value: power } }, vertexShader: 'varying vec2 u;varying vec3 n,e;void main(){u=uv;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-p.xyz;gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform float uTime,uOn,uPow;uniform vec3 uC;varying vec2 u;varying vec3 n,e;void main(){float f=abs(dot(normalize(n.xz),normalize(e.xz)));float a=f*f*(1.-u.y)*smoothstep(0.,.02,u.y)*(.85+.15*sin(uTime*1.7-u.y*18.));a*=uPow*uOn;gl_FragColor=vec4(uC*a*1.15,min(1.,a));}' }));
  m.visible = false; return { m, on };
}
export function buildScenery(scene, G) {
  const root = new THREE.Group(), dry = []; scene.add(root); buildMaps(); const unseen = (f) => { const n = root.children.length, r = f(); dry.push(...root.children.slice(n)); return r; }; // dry — чого у дзеркалі озера не видно
  sky(root); root.add(ground());
  unseen(() => root.add(new THREE.Mesh(underside(W.edge, (x, z) => { const k = Math.hypot(x, z), e = W.edge(Math.atan2(z, x)) * 0.9999 / (k || 1); return W.terrainRaw(x * e, z * e); }, 46, 340, 26, 1), mat({ std: true, detail: 'cliff' }))));
  islets(root); const shade = N.trees(root, G), tree = N.worldTree(root, G, shade); N.shadeProxies(root, shade); unseen(() => { N.plants(root, G); N.mushrooms(root, G); N.houses(root, G); });
  const land = buildLand(root, G);
  const grass = grassField(); root.add(grass);
  falls(root); const st = N.stones(root, G), water = createWater(), pads = N.lilies(root); root.add(water.m); const up = unseen(() => updrafts(root)), dust = motes(root);
  dry.push(...land.dry); for (const o of root.children) if (o.userData.dry || o.userData.full && Math.hypot(o.boundingSphere.center.x - W.POND.x, o.boundingSphere.center.z - W.POND.z) - o.boundingSphere.radius > 42) dry.push(o);
  return { root, land, tree, stones: st, water, pads, updrafts: up, grass, dust, dry: [...new Set(dry)] };
}
