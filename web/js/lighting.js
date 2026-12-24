// Світло: місяць уночі, сонце від третього каменя, повільний рух сонця після фіналу, тіні довкола героя.
import * as THREE from 'three';
import { U } from './gfx.js';
import { lerp, smooth } from './world.js';
const C = (h) => new THREE.Color(h), MOON = new THREE.Vector3(-0.5, 0.42, -0.76).normalize();
const NIGHT = { sky: C('#7f8fe0'), gnd: C('#3c3560'), sun: C('#a9c4ff'), fog: C(0).setRGB(0.2, 0.17, 0.34), mist: C(0).setRGB(0.2, 0.2, 0.42) }, DAY = { sky: C('#bcd6ff'), gnd: C('#7f8b4a'), sun: C('#ffd9a0'), low: C('#ffa764'), fog: C(0).setRGB(0.62, 0.68, 0.74), mist: C(0).setRGB(0.72, 0.6, 0.48) };
export class Lighting {
  constructor(scene, post) {
    this.post = post; scene.fog = new THREE.FogExp2(0xffffff, 0.006); this.fog = scene.fog; this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); const s = this.sun = new THREE.DirectionalLight(0xffffff, 1); s.castShadow = true; Object.assign(s.shadow.camera, { near: 1, far: 190 }); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.045; s.shadow.radius = 2.2; scene.add(this.hemi, s, s.target); this.sc = 0; this.k = new THREE.Color(); this.v = new THREE.Vector3(); this.r = new THREE.Vector3(); this.uv = new THREE.Vector3();
  }
  size(n) { const m = this.sun.shadow; if (m.mapSize.x === n) return; m.mapSize.setScalar(n); m.map?.dispose(); m.map = null; }
  /** e — світанок 0..1, t — час, c — центр тіней, wide — охопити всю долину. */
  update(e, t, c, wide, free) {
    const up = smooth(0.4, 1, e), day = U.uDay.value, a = -0.86 + free * Math.sin(t * 0.011) * 0.4 + (1 - up) * 0.25, h = lerp(0.12, 0.44, up) + free * Math.sin(t * 0.008) * 0.12; day.set(-Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h));
    const sunOn = smooth(0.42, 0.48, e), moonOn = 1 - smooth(0.36, 0.42, e), isDay = sunOn > 0, dir = isDay ? day : MOON; U.uSun.value.copy(dir);
    this.sun.color.copy(isDay ? this.k.lerpColors(DAY.low, DAY.sun, smooth(0.15, 0.4, h)) : NIGHT.sun); this.sun.intensity = isDay ? sunOn * lerp(2.2, 4.1, up) : moonOn * 2.1; U.uSunC.value.copy(this.sun.color).multiplyScalar(this.sun.intensity * 0.33);
    this.hemi.color.lerpColors(NIGHT.sky, DAY.sky, e); this.hemi.groundColor.lerpColors(NIGHT.gnd, DAY.gnd, e); this.hemi.intensity = lerp(1.35, 1.75, e); this.fog.color.lerpColors(NIGHT.fog, DAY.fog, e); this.fog.density = lerp(0.0075, 0.0044, e);
    const p = this.post.s; p.mist.value.lerpColors(NIGHT.mist, DAY.mist, e); p.mistK.value = lerp(0.55, 0.42, e); p.rayC.value.copy(this.sun.color).multiplyScalar(isDay ? lerp(0.55, 0.42, up) * sunOn : 0.14 * moonOn); this.post.rayK = isDay ? 1 : 0.55;
    // тінь прив'язана до сітки текселів, тож краї не мерехтять під час руху
    const sc = wide ? 62 : 25, cam = this.sun.shadow.camera; if (this.sc !== sc) { this.sc = sc; Object.assign(cam, { left: -sc, right: sc, top: sc, bottom: -sc }); cam.updateProjectionMatrix(); }
    const s = sc * 2 / this.sun.shadow.mapSize.x, r = this.r.set(dir.z, 0, -dir.x).normalize(), u = this.uv.crossVectors(dir, r), T = this.sun.target.position.set(c.x, c.y, c.z), x = T.dot(r), y = T.dot(u); T.addScaledVector(r, Math.round(x / s) * s - x).addScaledVector(u, Math.round(y / s) * s - y); this.sun.position.copy(T).addScaledVector(dir, 95); this.sun.target.updateMatrixWorld();
  }
}
