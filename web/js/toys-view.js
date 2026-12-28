// Вигляд іграшок прогулянки: кульбаби з пухом, дзвоники, калюжі. Логіка — у toys.js.
import * as THREE from 'three';
import * as W from './world.js';
import { mat, shader, canvasTex, paint, paintSmooth, limb } from './gfx.js';
import { BELLS, PUDDLES, DANDELIONS } from './toys.js';
const { smooth, clamp } = W, TAU = Math.PI * 2, DAY = 'vec3 day=uSunC*.42+.25;';
const HUES = ['#ff8f86', '#ffb066', '#ffe07a', '#9fe08a', '#7fd6d8', '#8fb4ff', '#b79bff', '#f5a3dc'];
/** Зонтик насінини: тонке стебельце й пучок волосків. */
const seed = (g, x, y, a, l) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -l); g.stroke(); for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(0, -l); g.lineTo(Math.sin(i * 0.3) * l * 0.5, -l - Math.cos(i * 0.3) * l * 0.42); g.stroke(); } g.restore(); };
const headTex = () => canvasTex(256, (g, s) => {
  const c = s / 2, r = g.createRadialGradient(c, c, 0, c, c, c); r.addColorStop(0, 'rgba(255,255,255,.5)'); r.addColorStop(0.62, 'rgba(255,255,255,.34)'); r.addColorStop(0.9, 'rgba(255,255,255,.1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s);
  g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.62)'; g.lineWidth = 1.5; const q = W.rng(8); for (let i = 0; i < 74; i++) seed(g, c, c, i * 2.39996, (0.3 + 0.7 * Math.sqrt((i + 0.5) / 74)) * (78 + q() * 12));
});
const seedTex = () => canvasTex(64, (g) => { g.lineCap = 'round'; g.strokeStyle = '#fff'; g.lineWidth = 3; seed(g, 32, 58, 0, 32); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(32, 57, 3, 5, 0, 0, TAU); g.fill(); });
const inst = (geo, m, n, parent) => { const o = new THREE.InstancedMesh(geo, m, n); o.frustumCulled = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); parent.add(o); return o; };

export function createToys() {
  const root = new THREE.Group(), o = new THREE.Object3D(), tmp = new THREE.Color(), up = new THREE.Vector3();
  // кульбаби: стебло, жовтувате осердя й пухнаста куля, завжди повернута до камери
  const nd = DANDELIONS.length, green = mat({ alive: true, sss: 0.4 }), stalk = inst(paint(new THREE.CylinderGeometry(0.014, 0.022, 1, 5, 1, true).translate(0, 0.5, 0), '#6d9a45'), green, nd, root), core = inst(paint(new THREE.IcosahedronGeometry(0.048, 1), '#b99a63'), mat({ alive: true }), nd, root);
  const full = new THREE.InstancedBufferAttribute(new Float32Array(nd).fill(1), 1).setUsage(THREE.DynamicDrawUsage), quad = new THREE.PlaneGeometry(1, 1); quad.setAttribute('full', full);
  const heads = inst(quad, shader({ uniforms: { map: { value: headTex() } }, vertexShader: 'attribute float full;varying vec2 u;varying float a;void main(){u=uv;vec4 m=viewMatrix*vec4(instanceMatrix[3].xyz,1.);a=min(1.,full*1.6)*smoothstep(60.,42.,-m.z);m.xy+=position.xy*.56*full*length(instanceMatrix[0].xyz);m.z+=.05;gl_Position=projectionMatrix*m;}', fragmentShader: `uniform sampler2D map;uniform vec3 uSunC;varying vec2 u;varying float a;void main(){float k=texture2D(map,u).a*a;if(k<.01)discard;${DAY}gl_FragColor=vec4(vec3(1.,1.,1.02)*day*mix(1.,1.5,u.y),k);}` }), nd, root);
  // насіння летить за вітром
  const N = 260, sp = new Float32Array(N * 3), sa = new Float32Array(N * 2), S = Array.from({ length: N }, () => ({ l: 0, m: 1, vx: 0, vy: 0, vz: 0, ph: 0 })), sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('a', new THREE.BufferAttribute(sa, 2)); let si = 0;
  const seeds = new THREE.Points(sg, shader({ uniforms: { map: { value: seedTex() } }, vertexShader: 'attribute vec2 a;varying vec2 v;void main(){v=a;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=a.x>0.?clamp(150./-m.z,3.,46.):0.;}', fragmentShader: `uniform sampler2D map;uniform vec3 uSunC;varying vec2 v;void main(){vec2 p=gl_PointCoord-.5;float c=cos(v.y),s=sin(v.y);p=vec2(c*p.x-s*p.y,s*p.x+c*p.y)+.5;float k=texture2D(map,vec2(p.x,1.-p.y)).a*v.x;if(k<.02)discard;${DAY}gl_FragColor=vec4(vec3(1.,.985,.95)*day,k);}` })); seeds.frustumCulled = false; root.add(seeds);
  // дзвоники: дугасте стебло стоїть, чашечка гойдається на ньому
  const nb = BELLS.length, H = 1.02, X = 0.2, cup = [[0.012, 0], [0.07, -0.02], [0.115, -0.09], [0.132, -0.19], [0.158, -0.27], [0.205, -0.33]].map(([x, y]) => new THREE.Vector2(x, y));
  const stems = inst(paint(limb([[0, 0, 0], [0.01, 0.45, 0], [0.03, 0.86, 0], [0.11, 1.06, 0], [X, H, 0]], 0.024, 0.012, 9, 4), '#5f9440'), green, nb, root);
  const cups = inst(paintSmooth(new THREE.LatheGeometry(new THREE.SplineCurve(cup).getPoints(7), 14), (x, y, z, c) => c.setScalar(0.66 + 0.5 * smooth(0, -0.33, y))), mat({ alive: true, side: THREE.DoubleSide, sss: 0.7, rim: 0.3 }), nb, root), tongues = inst(paint(new THREE.SphereGeometry(0.036, 8, 6).translate(0, -0.33, 0), '#ffd870'), mat({ alive: true, glow: '#4a3208' }), nb, root);
  // калюжі повторюють рельєф, край нерівний, від лапок розбігаються кола
  const pos = [], rim = [], idx = [], RN = 7, AN = 28; for (const q of PUDDLES) { const b = pos.length / 3; for (let i = 0; i <= RN; i++) for (let j = 0; j < AN; j++) { const a = j / AN * TAU, wob = 1 + 0.16 * Math.sin(a * 2 + q.a) + 0.08 * Math.sin(a * 5 + q.a * 2), r = i / RN * q.r * wob, x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r; pos.push(x, W.terrainRaw(x, z) + 0.045, z); rim.push(i / RN); if (i < RN) { const k = b + i * AN + j, n = b + i * AN + (j + 1) % AN; idx.push(k, n, k + AN, n, n + AN, k + AN); } } }
  const drops = Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -99, 0)); let di = 0; const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); pg.setAttribute('rim', new THREE.Float32BufferAttribute(rim, 1)); pg.setIndex(idx);
  const pools = new THREE.Mesh(pg, shader({ uniforms: { drops: { value: drops } }, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'attribute float rim;varying vec3 p;varying float e;void main(){p=position;e=rim;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: `uniform vec4 drops[8];uniform float uTime;uniform vec3 uCam,uSun,uSunC;uniform sampler2D uGrad;varying vec3 p;varying float e;
    void main(){float a=smoothstep(1.,.8,e);vec2 g=(texture2D(uGrad,p.xz*.11+uTime*.012).rg-.5)*.5;float w=0.;
    for(int i=0;i<8;i++){vec4 d=drops[i];float t=uTime-d.z;if(t<1.6){vec2 q=p.xz-d.xy;float l=length(q)+.001,x=(l-t*1.5)*9.,f=exp(-x*x*.35)*(1.-t/1.6)*d.w;g+=q/l*sin(x*1.6)*f*.9;w+=f;}}
    vec3 n=normalize(vec3(g.x,1.,g.y)),v=normalize(uCam-p);float fr=.12+.88*pow(1.-max(0.,dot(n,v)),3.);${DAY}
    vec3 r=reflect(-v,n),sky=mix(vec3(.62,.86,1.05),vec3(.1,.36,.85),smoothstep(.0,.6,r.y))*day,c=mix(vec3(.03,.13,.22)*day,sky,min(1.,fr+.25))+uSunC*pow(max(0.,dot(r,normalize(uSun))),180.)*1.2+w*.22*day;
    c=mix(c,vec3(.12,.08,.05)*day,smoothstep(.72,.92,e)*.55);gl_FragColor=vec4(c,a*.93);}` })); pools.frustumCulled = false; pools.renderOrder = 1; root.add(pools);

  function draw(P, t) {
    DANDELIONS.forEach((f, i) => { // стебло хитає вітер, а Лумі відхиляє його від себе
      const dx = f.x - P.x, dz = f.z - P.z, d = Math.hypot(dx, dz), k = Math.abs(P.y - f.y) < 1.5 ? smooth(1.2, 0.3, d) * 0.7 : 0, ax = Math.sin(t * 1.1 + f.ph) * 0.07 + dx / (d + 0.1) * k, az = Math.cos(t * 0.9 + f.ph) * 0.06 + dz / (d + 0.1) * k;
      o.rotation.set(az, 0, -ax); o.position.set(f.x, f.y - 0.03, f.z); o.scale.set(1, f.h, 1); o.updateMatrix(); stalk.setMatrixAt(i, o.matrix); up.set(0, f.h, 0).applyEuler(o.rotation); o.position.add(up); o.scale.setScalar(f.s); o.updateMatrix(); core.setMatrixAt(i, o.matrix); heads.setMatrixAt(i, o.matrix); full.setX(i, f.full);
    });
    BELLS.forEach((b, i) => {
      const yaw = b.i * 2.4 + b.row, s = 0.86 + ((b.i * 37) % 10) * 0.022, idle = Math.sin(t * 1.3 + b.i) * 0.05, sw = Math.sin((1 - b.ring) * 26) * b.ring * b.ring * 0.85;
      o.position.set(b.x, b.y - 0.03, b.z); o.rotation.set(b.dz * sw * 0.14, yaw, -b.dx * sw * 0.14); o.scale.setScalar(s); o.updateMatrix(); stems.setMatrixAt(i, o.matrix); up.set(X, H, 0).applyMatrix4(o.matrix); o.position.copy(up); o.rotation.set(b.dz * sw + idle, 0, -b.dx * sw + idle); o.updateMatrix(); cups.setMatrixAt(i, o.matrix); o.rotation.x *= 1.35; o.rotation.z *= 1.35; o.updateMatrix(); tongues.setMatrixAt(i, o.matrix); cups.setColorAt(i, tmp.set(HUES[b.i % 8]).multiplyScalar(1 + b.ring * b.ring * 0.7));
    });
    for (const m of [stalk, core, heads, stems, cups, tongues]) m.instanceMatrix.needsUpdate = true; full.needsUpdate = cups.instanceColor.needsUpdate = true;
  }
  draw({ x: 0, y: -99, z: 0 }, 0);
  return { root, draw,
    /** Пух злітає туди, куди біжить Лумі, а далі його несе вітер. */
    blow(f, dx, dz, v) { for (let i = 0; i < 22; i++) { const k = si++ % N, a = Math.random() * TAU, u = Math.random() * 2 - 1, q = Math.sqrt(1 - u * u), l = 4 + Math.random() * 3.5; sp.set([f.x + Math.cos(a) * q * 0.2 * f.s, f.y + f.h + u * 0.2 * f.s, f.z + Math.sin(a) * q * 0.2 * f.s], k * 3); Object.assign(S[k], { l, m: l, ph: Math.random() * TAU, vx: Math.cos(a) * q * 1.1 + dx * (0.5 + v * 0.22), vy: 1 + Math.random() * 1.1, vz: Math.sin(a) * q * 1.1 + dz * (0.5 + v * 0.22) }); } },
    drop(x, z, k, t) { drops[di++ % 8].set(x, z, t, clamp(k, 0.3, 1.3)); },
    clear() { for (const s of S) s.l = 0; for (const d of drops) d.z = -99; },
    step(dt, t) { const f = Math.exp(-1.3 * dt); S.forEach((s, k) => { if (s.l <= 0) { sa[k * 2] = 0; return; } s.l -= dt; const w = 0.55 + 0.35 * Math.sin(t * 0.7 + s.ph); s.vx = s.vx * f + w * (1 - f); s.vz = s.vz * f + 0.3 * Math.sin(t + s.ph) * (1 - f); s.vy = s.vy * f + (0.3 + 0.25 * Math.sin(t * 1.7 + s.ph)) * (1 - f); sp[k * 3] += s.vx * dt; sp[k * 3 + 1] += s.vy * dt; sp[k * 3 + 2] += s.vz * dt; sa[k * 2] = Math.min(1, s.l / 1.5) * 0.95; sa[k * 2 + 1] = Math.sin(t * 1.4 + s.ph) * 0.45; }); sg.attributes.position.needsUpdate = sg.attributes.a.needsUpdate = true; },
  };
}
