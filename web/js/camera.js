// Камера: пружне стеження, нахил на швидкості, від'їзд у польоті, увага до важливого, без проходження крізь світ.
import * as THREE from 'three';
import * as W from './world.js';
const { damp, clamp, smooth, lerp } = W, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export class CameraRig {
  constructor(cam, calm, world = W) { this.W = world; this.cam = cam; this.calm = calm; this.yaw = Math.PI; this.pitch = 0.2; this.dist = 6.4; this.look = new THREE.Vector3(); this.pos = new THREE.Vector3(0, 20, 80); this.cut = true; this.roll = 0; this.fov = 0; this.dip = 0; this.dipV = 0; this.d = 6; this.up = 0; this.foc = 0; this.lead = new THREE.Vector3(); this.fp = { x: 0, y: 0, z: 0 }; }
  land(v) { this.dipV -= Math.min(v, 18) * 0.09; }
  blocked(x, y, z) { return y < this.W.groundAt(x, z, y + 1.5).h + 0.35 || this.W.SOLIDS.some((s) => s.r > 0.6 && y < s.top && y > s.y0 && Math.hypot(x - s.x, z - s.z) < W.girth(s, y) + 0.25); }
  title(t) { const a = 0.35 + Math.sin(t * 0.06) * 0.35; this.pos.set(Math.sin(a) * 50, 10.5 + Math.sin(t * 0.1) * 1.5, Math.cos(a) * 58); this.look.set(0, 11, -8); }
  finale(dt, k) { const q = smooth(0, 13, k), a = 0.5 + q * 1.5, r = 24 + q * 44, e = 1 - Math.exp(-1.6 * dt); this.pos.lerp(new THREE.Vector3(Math.sin(a) * r, 7 + q * 22, W.TREE.z + Math.cos(a) * r), e); const g = W.groundAt(this.pos.x, this.pos.z, this.pos.y + 2).h; if (this.pos.y < g + 0.6) this.pos.y = g + 0.6; this.look.lerp(new THREE.Vector3(0, 15, W.TREE.z), 1 - Math.exp(-2.5 * dt)); }
  /** p — персонаж; o: {input, duet, wake, focus} */
  follow(dt, p, { input: I, duet, wake, focus, talk = null }) {
    this.yaw += I.yaw; this.pitch = clamp(this.pitch + I.pitch, -0.45, 1.25); this.dist = clamp(this.dist + I.zoom, 3.2, 13); I.yaw = I.pitch = I.zoom = 0; I.drag -= dt;
    const sp = Math.hypot(p.vx, p.vz), fast = this.calm ? 0 : smooth(9, 20, sp), fly = p.gliding ? 1 : 0;
    if (I.drag <= 0 && sp > 2 && !duet) { const d = wrap(p.yaw - this.yaw); if (Math.abs(d) < 2.5) this.yaw += d * (1 - Math.exp(-dt * (fly ? 1.6 : 0.55 + sp * 0.04))); this.pitch = damp(this.pitch, fly ? 0.27 + clamp(-p.vy * 0.018, -0.12, 0.2) : 0.2 + clamp(-(p.tiltX * Math.sin(p.yaw) + p.tiltZ * Math.cos(p.yaw)) * 0.25, -0.16, 0.2), 0.7, dt); }
    let y = this.yaw, pt = this.pitch, ds = this.dist * (1 + 0.32 * fly + 0.14 * smooth(6, 26, p.above) * fly + 0.12 * fast), side = 0;
    if (duet !== null) { const s = duet === 3 ? W.TREE : W.STONES[duet]; y = Math.atan2(s.x - p.x, s.z - p.z) + 0.5; this.yaw += wrap(y - this.yaw) * (1 - Math.exp(-2 * dt)); y = this.yaw; pt = duet === 3 ? -0.12 : 0.12; ds = duet === 3 ? 9 : 6.2; side = 0.7; }
    // розмова: стаємо збоку, щоб було видно обличчя; рух або огляд одразу повертають камеру гравцеві
    if (talk && I.drag <= 0 && sp < 1 && Math.hypot(talk.x - p.x, talk.z - p.z) > 0.3) { const d = wrap(Math.atan2(talk.x - p.x, talk.z - p.z) - this.yaw), a = d < 0 ? d + 0.62 : d - 0.62, e = 1 - Math.exp(-(this.calm ? 9 : 2.4) * dt); this.yaw += a * e; this.pitch += (0.2 - this.pitch) * e; } if (talk) ds = Math.min(ds, 4.6);
    if (wake > 0) { ds = lerp(ds, 3.1, wake); pt = lerp(pt, 0.04, wake); }
    // важливе поруч: камера трохи наближається й повертає погляд
    this.foc = damp(this.foc, focus && !duet && !fly ? 1 : 0, 1.8, dt); if (focus) this.fp = focus; ds *= 1 - 0.16 * this.foc; this.sd = this.cut ? ds : damp(this.sd, ds, 2.2, dt); this.sp = this.cut ? pt : damp(this.sp, pt, 8, dt); pt = this.sp;
    // погляд трохи випереджає рух
    this.lead.x = damp(this.lead.x, p.vx * 0.09, 2.4, dt); this.lead.z = damp(this.lead.z, p.vz * 0.09, 2.4, dt); this.dipV += (-this.dip * 120 - this.dipV * 15) * dt; this.dip = clamp(this.dip + this.dipV * dt, -0.3, 0.2);
    const f = 0.16 * this.foc, tx = lerp(p.x + this.lead.x, this.fp.x, f), ty = lerp(p.y + 1.3 + side * 0.3, this.fp.y + 1.2, f), tz = lerp(p.z + this.lead.z, this.fp.z, f), L = this.look, c = this.cut; L.set(c ? tx : damp(L.x, tx, 11, dt), c ? ty : damp(L.y, ty, p.grounded ? 7 : 10, dt), c ? tz : damp(L.z, tz, 11, dt));
    let k = this.sd; const cp = Math.cos(pt), q = (d) => [L.x - Math.sin(y) * cp * d, L.y + Math.sin(pt) * d, L.z - Math.cos(y) * cp * d]; for (let d = 1; d <= this.sd; d += 0.35) if (this.blocked(...q(d))) { k = Math.max(1.4, d - 0.45); break; }
    this.d = c ? k : k < this.d ? damp(this.d, k, 14, dt) : damp(this.d, k, 2.6, dt); this.pos.set(...q(this.d)); this.pos.y += this.calm ? 0 : this.dip; const g = this.W.groundAt(this.pos.x, this.pos.z, this.pos.y + 1.5).h; if (this.pos.y < g + 0.35) this.pos.y = g + 0.35; this.cut = false;
    this.fov = damp(this.fov, 7 * fast + 3 * fly * (this.calm ? 0 : 1) - 4 * this.foc, 2.5, dt); this.roll = damp(this.roll, this.calm ? 0 : p.gliding ? p.bank * -0.16 : p.bank * -0.05, 4, dt);
  }
  apply(dt, base, portraitDuet, talk = false) {
    const { cam } = this; this.up = damp(this.up, portraitDuet ? 0.2 : talk ? 0.2 : 0, 4, dt); if (this.up > 0.002) cam.setViewOffset(innerWidth, innerHeight, 0, innerHeight * this.up, innerWidth, innerHeight); else if (cam.view?.enabled) cam.clearViewOffset();
    const f = base + this.fov; if (Math.abs(cam.fov - f) > 0.02) { cam.fov = f; cam.updateProjectionMatrix(); } cam.position.copy(this.pos); cam.lookAt(this.look); if (this.roll) cam.rotateZ(this.roll);
  }
}
