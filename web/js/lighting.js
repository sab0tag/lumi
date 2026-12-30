// Світло: місяць уночі, сонце від третього каменя, повільний рух сонця після фіналу, тіні довкола героя.
import * as THREE from 'three';
import { U } from './gfx.js';
import { lerp, smooth } from './world.js';
const C = (h) => new THREE.Color(h), MOON = new THREE.Vector3(-0.5, 0.42, -0.76).normalize();
const NIGHT = { sky: C('#3b4686'), gnd: C('#14102b'), sun: C('#b9d0ff'), fog: C(0).setRGB(0.07, 0.065, 0.17), mist: C(0).setRGB(0.1, 0.1, 0.24), rim: C('#5fb7c9') }, DAY = { sky: C('#bcd6ff'), gnd: C('#7f8b4a'), sun: C('#ffd9a0'), low: C('#ffa764'), fog: C(0).setRGB(0.62, 0.68, 0.74), mist: C(0).setRGB(0.72, 0.6, 0.48), high: 0.44, dens: 0.0044 };
/** Долина: чисте блакитне повітря вдень і рожево-золоте, коли сонце низько. */
export const VALE = { ...DAY, low: C('#ff9d55'), sun: C('#ffe3b8'), fog: C(0).setRGB(0.5, 0.68, 0.86), mist: C(0).setRGB(0.68, 0.76, 0.8), fogLow: C(0).setRGB(0.88, 0.6, 0.5), mistLow: C(0).setRGB(0.95, 0.62, 0.42), skyLow: C('#e8b9c8'), high: 0.62, dens: 0.0036 };
export class Lighting {
  constructor(scene, post, day = DAY) {
    this.post = post; this.day = { fogLow: day.fog, mistLow: day.mist, skyLow: day.sky, ...day }; scene.fog = new THREE.FogExp2(0xffffff, 0.006); this.fog = scene.fog; this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); const s = this.sun = new THREE.DirectionalLight(0xffffff, 1); s.castShadow = true; Object.assign(s.shadow.camera, { near: 1, far: 190 }); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.045; s.shadow.radius = 2.2; const rim = this.rim = new THREE.DirectionalLight(0xffffff, 0); rim.position.set(0.55, 0.3, 0.78); scene.add(this.hemi, s, s.target, rim); this.sc = 0; this.k = new THREE.Color(); this.v = new THREE.Vector3(); this.r = new THREE.Vector3(); this.uv = new THREE.Vector3(); this._bloom0 = post?.s?.bloomP?.value?.clone?.() ?? null; this._aoK0 = post?.s?.aoK?.value ?? 1; this._atmo = null; this._atmoC = null; this._atmoOn = false;
  }
  size(n) { const m = this.sun.shadow; if (m.mapSize.x === n) return; m.mapSize.setScalar(n); m.map?.dispose(); m.map = null; }
  /** e — світанок 0..1, t — час, c — центр тіней, wide — охопити всю долину. */
  /** rest — гравець стоїть і дивиться: сонце поволі сідає. */
  /** Кешує кольори профілю атмосфери (лише коли сам об'єкт профілю змінився). */
  _atmoColors(atmo) {
    if (this._atmo !== atmo) { this._atmo = atmo; this._atmoC = { sun: C(atmo.sun), sky: C(atmo.sky), ground: C(atmo.ground), fog: C(atmo.fog), mist: C(atmo.mist), ray: C(atmo.ray) }; }
    return this._atmoC;
  }
  update(e, t, c, wide, free, rest = 0, atmo = null) {
    const DAY = this.day, up = smooth(0.4, 1, e), day = U.uDay.value, a = -0.86 + (free * Math.sin(t * 0.011) * 0.4) * (1 - rest) + (1 - up) * 0.25, h = lerp(lerp(0.12, DAY.high, up) + free * (0.06 - 0.3 * smooth(0.55, 1, Math.sin(t * 0.0105 - 0.6))), 0.105, rest), low = smooth(0.4, 0.13, h); day.set(-Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h));
    const sunOn = smooth(0.42, 0.48, e), moonOn = 1 - smooth(0.36, 0.42, e), isDay = sunOn > 0, dir = isDay ? day : MOON; U.uSun.value.copy(dir); U.uLow.value = low * smooth(0.4, 0.7, e);
    this.sun.color.copy(isDay ? this.k.lerpColors(DAY.low, DAY.sun, 1 - low) : NIGHT.sun); this.sun.intensity = isDay ? sunOn * lerp(2.2, 4.1, up) : moonOn * 2.6;
    const ac = atmo ? this._atmoColors(atmo) : null;
    if (atmo) { this.sun.color.lerp(ac.sun, 0.65); this.sun.intensity *= atmo.sunI; }
    U.uSunC.value.copy(this.sun.color).multiplyScalar(this.sun.intensity * 0.33);
    this.hemi.color.lerpColors(NIGHT.sky, this.k.lerpColors(DAY.sky, DAY.skyLow, low * 0.7), e); this.hemi.groundColor.lerpColors(NIGHT.gnd, DAY.gnd, e); this.hemi.intensity = lerp(0.62, 1.75, e); this.sun.shadow.radius = lerp(1, 2.2, e); this.rim.color.copy(NIGHT.rim); this.rim.intensity = moonOn * (1 - e) * 0.45; this.fog.color.lerpColors(NIGHT.fog, this.k.lerpColors(DAY.fog, DAY.fogLow, low), e); this.fog.density = lerp(0.0085, DAY.dens, e);
    if (atmo) { this.hemi.color.lerp(ac.sky, 0.55); this.hemi.groundColor.lerp(ac.ground, 0.5); this.hemi.intensity *= atmo.hemiI; this.fog.color.lerp(ac.fog, 0.6); this.fog.density = atmo.fogDensity; }
    const p = this.post.s; p.mist.value.lerpColors(NIGHT.mist, this.k.lerpColors(DAY.mist, DAY.mistLow, low), e); p.mistK.value = lerp(0.18, 0.3, e) * (1 - 0.25 * low); p.rayC.value.copy(this.sun.color).multiplyScalar(isDay ? lerp(0.55, 0.42, up) * sunOn : 0.14 * moonOn); this.post.rayK = isDay ? 1 : 0.55;
    if (atmo) {
      p.mist.value.lerp(ac.mist, 0.6); p.mistK.value = atmo.mistK; p.rayC.value.lerp(ac.ray, 0.5); this.post.rayK = atmo.rayK;
      if (atmo.bloom) p.bloomP.value.set(atmo.bloom[0], atmo.bloom[1], atmo.bloom[2]); else if (this._bloom0) p.bloomP.value.copy(this._bloom0); p.aoK.value = atmo.aoK; this._atmoOn = true;
    } else if (this._atmoOn) { if (this._bloom0) p.bloomP.value.copy(this._bloom0); p.aoK.value = this._aoK0; this._atmo = null; this._atmoC = null; this._atmoOn = false; }
    // тінь прив'язана до сітки текселів, тож краї не мерехтять під час руху
    const sc = wide ? 62 : 25, cam = this.sun.shadow.camera; if (this.sc !== sc) { this.sc = sc; Object.assign(cam, { left: -sc, right: sc, top: sc, bottom: -sc }); cam.updateProjectionMatrix(); }
    const s = sc * 2 / this.sun.shadow.mapSize.x, r = this.r.set(dir.z, 0, -dir.x).normalize(), u = this.uv.crossVectors(dir, r), T = this.sun.target.position.set(c.x, c.y, c.z), x = T.dot(r), y = T.dot(u); T.addScaledVector(r, Math.round(x / s) * s - x).addScaledVector(u, Math.round(y / s) * s - y); this.sun.position.copy(T).addScaledVector(dir, 95); this.sun.target.updateMatrixWorld();
  }
}
