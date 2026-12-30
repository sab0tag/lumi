// Рух персонажа по землі та в стрибку. Політ — у flight.js. Без Three.js.
import { MOVE as M, SURFACE } from './config.js';
import * as VALLEY from './world.js';
const { damp, clamp, POND } = VALLEY;
import { stepGlide } from './flight.js';

/** W — світ із groundAt, surfaceAt, SOLIDS, UPDRAFTS, POND, SPAWN; типово долина. */
export function createPlayer(W = VALLEY) {
  const { SPAWN } = W, h = W.groundAt(SPAWN.x, SPAWN.z).h;
  return { x: SPAWN.x, y: h, z: SPAWN.z, vx: 0, vy: 0, vz: 0, yaw: Math.PI, bank: 0, roll: 0, air: 0, grounded: true, gliding: false, wasGliding: false, diving: false, swimming: false, sliding: false,
    beats: 0, maxBeats: 0, coyote: 0, buffer: 0, airT: 0, groundT: 0, flapT: 9, landT: 9, landV: 0, recover: 0, prep: 0, inDraft: false,
    surf: 'grass', slope: 0, tiltX: 0, tiltZ: 0, ax: 0, az: 0, above: 0, safe: { x: SPAWN.x, y: h, z: SPAWN.z } };
}
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const surface = (x, z, y, W = VALLEY) => {
  const { POND } = W, g = W.groundAt(x, z, y), wet = Math.hypot(x - POND.x, z - POND.z) < POND.r + 4 && y < 3;
  const float = POND.now - 0.62;
  return wet && float > g.h ? { h: float, kind: 'water' } : g;
};
POND.now = -4; // поточний рівень води; наповнюється після пробудження Каменя Води

/** Один крок симуляції. input: {x, z, jump (натиснуто зараз), hold, sprint (біг), dive (піке в ширянні)}. Повертає список подій. */
export function stepPlayer(p, input, dt, awakened, W = VALLEY) {
  const { groundAt, surfaceAt, SOLIDS, UPDRAFTS } = W;
  const ev = [], mag = Math.min(1, Math.hypot(input.x, input.z)), has = mag > 0.08, ox0 = p.vx, oz0 = p.vz;
  p.buffer = input.jump ? M.buffer : p.buffer - dt;
  p.coyote = p.grounded && !p.sliding ? M.coyote : p.coyote - dt;
  p.flapT += dt; p.landT += dt; p.recover = Math.max(0, p.recover - dt);

  // присід → поштовх; у повітрі — помах
  const leap = () => { p.vy = M.jump; p.grounded = false; p.coyote = 0; p.airT = 0; p.prep = 0; ev.push('jump'); };
  if (p.prep > 0) { p.prep -= dt; if (p.prep <= 0) leap(); }
  else if (p.buffer > 0) {
    if (p.coyote > 0) { p.buffer = 0; if (p.grounded) { p.prep = M.prep; ev.push('crouch'); } else leap(); }
    else if (input.jump && p.beats > 0) {
      p.beats--; p.vy = Math.max(p.vy, 0) * 0.25 + M.flap; p.flapT = 0; p.buffer = 0; p.air += M.flapForward;
      p.vx += Math.sin(p.yaw) * M.flapForward; p.vz += Math.cos(p.yaw) * M.flapForward; ev.push('flap');
    }
  }
  p.wasGliding = p.gliding; p.gliding = !p.grounded && input.hold && p.vy < 1.5 && p.airT > 0.18 || (p.wasGliding && !p.grounded && input.hold);
  const floor = surface(p.x, p.z, p.y, W).h; p.above = Number.isFinite(floor) ? p.y - floor : 40;

  const want = has ? Math.atan2(input.x, input.z) : p.yaw;
  if (p.gliding) stepGlide(p, input, dt, has, want, p.above);
  else {
    // тіло розвертається плавно: що швидший біг, то ширша дуга
    const sp = Math.hypot(p.vx, p.vz), dyaw = has ? wrap(want - p.yaw) * (1 - Math.exp(-M.turn * (1 - 0.38 * clamp(sp / M.sprint)) * (p.grounded ? 1 : 0.55) * dt)) : 0;
    p.yaw = wrap(p.yaw + dyaw); p.roll = damp(p.roll, clamp(dyaw / dt * sp * 0.011, -0.34, 0.34), 9, dt); p.diving = false;
    if (!p.sliding) {
      const s = p.grounded ? SURFACE[p.surf] : SURFACE.grass, grade = p.grounded ? p.tiltX * Math.sin(want) + p.tiltZ * Math.cos(want) : 0;
      const hill = clamp(1 - (grade > 0 ? grade * M.uphill : grade * M.downhill), 0.6, 1.18), tired = p.recover > 0 ? M.landSlow : 1;
      const v = (input.sprint ? M.sprint : M.run) * mag * s.speed * hill * tired, tx = has ? Math.sin(want) * v : 0, tz = has ? Math.cos(want) * v : 0;
      // сила обмежена, тому є розгін, інерція й гальмівний шлях
      const dx = tx - p.vx, dz = tz - p.vz, d = Math.hypot(dx, dz), slow = tx * p.vx + tz * p.vz < sp * sp * 0.6, lim = p.grounded ? (slow ? M.brake : M.accel) * s.grip : has ? M.airAccel : 3;
      const a = Math.min(d * M.response, lim) * dt, k = d > 1e-5 ? Math.min(1, a / d) : 0; p.vx += dx * k; p.vz += dz * k;
    }
  }
  p.bank = damp(p.bank, -p.roll, 14, dt);

  // вертикаль
  if (!p.grounded && !p.gliding) p.vy -= M.gravity * dt * (p.vy > 0 && input.hold ? 0.78 : 1);
  p.vy = Math.max(p.vy, -M.maxFall); p.inDraft = false;
  UPDRAFTS.forEach((u) => {
    if (awakened < u.after || Math.hypot(p.x - u.x, p.z - u.z) > u.r || p.y > u.top + 1 || p.y < u.y0 - 2) return;
    p.inDraft = true;
    if (p.grounded && !input.hold) return;
    p.grounded = false; p.prep = 0; p.airT = Math.max(p.airT, 0.2);
    p.vy = damp(p.vy, M.updraft * clamp((u.top - p.y) / 5, 0.02, 1), 5, dt); p.beats = p.maxBeats;
  });

  // крок із ковзанням уздовж крутих схилів
  const tryMove = (dx, dz) => {
    const nx = p.x + dx, nz = p.z + dz, g = surface(nx, nz, p.y, W), rise = g.h - p.y, run = Math.hypot(dx, dz);
    if (rise > 0.03 && rise > run * M.maxSlope && rise > (p.grounded ? 0.03 : -1)) return false;
    p.x = nx; p.z = nz; return true;
  };
  // На великій швидкості або низькому FPS одна дискретна перевірка пропускала тонкий стовбур:
  // герой опинявся за ним і його виштовхувало на протилежний бік. Розбиваємо лише довгий крок
  // (звичайний кадр 60 Гц лишається одним кроком), зберігаючи той самий контакт і ковзання вздовж схилу.
  const travel = Math.hypot(p.vx, p.vz) * dt, pieces = Math.max(1, Math.ceil(travel / 0.4));
  for (let k = 0; k < pieces; k++) {
    const dx = p.vx * dt / pieces, dz = p.vz * dt / pieces;
    if (!tryMove(dx, dz)) { const a = tryMove(dx, 0), b = tryMove(0, dz); if (!a) p.vx *= 0.5; if (!b) p.vz *= 0.5; }
    for (const s of SOLIDS) {
      if (p.y > s.top || p.y < s.y0) continue;
      const ox = p.x - s.x, oz = p.z - s.z, d = Math.hypot(ox, oz), min = (W.girth ?? VALLEY.girth)(s, p.y) + 0.42;
      if (d < min) { const q = d || 1, nx = ox / q, nz = oz / q, into = p.vx * nx + p.vz * nz; p.x = s.x + nx * min; p.z = s.z + nz * min; if (into < 0) { p.vx -= nx * into; p.vz -= nz * into; if (p.gliding) p.air = Math.max(5, p.air + into * 0.5); if (into < -5) ev.push('bump'); } }
    }
  }

  p.y += p.vy * dt;
  const g = surface(p.x, p.z, p.y + (p.grounded ? 0.3 : 0.05) + Math.max(0, -p.vy * dt), W);
  if (p.grounded) {
    if (g.h < p.y - M.stepUp) { p.grounded = false; p.airT = 0; p.vy = 0; } else { p.y = g.h; p.vy = 0; }
  } else if (p.vy <= 0 && p.y <= g.h) {
    const v = -p.vy; p.y = g.h; p.landV = v;
    if (g.kind === 'cap') { p.vy = M.bounce; p.beats = p.maxBeats; p.airT = 0; p.gliding = false; ev.push('bounce'); }
    else { p.grounded = true; p.vy = 0; p.landT = 0; p.groundT = 0; if (g.kind !== 'water') p.recover = clamp((v - M.landFrom) * 0.022, 0, M.landMax); const keep = 1 - p.recover; p.vx *= keep; p.vz *= keep; if (v > 3) ev.push(g.kind === 'water' ? 'splash' : 'land'); }
  }
  p.swimming = p.grounded && g.kind === 'water';
  // нахил поверхні; на прямовисному схилі не втриматися: зісковзуємо вниз і не можемо відштовхнутися
  p.sliding = false;
  if (p.grounded) {
    p.surf = surfaceAt(p.x, p.z, p.y, g.kind); let tx = 0, tz = 0;
    if (g.kind === 'grass') {
      const e = 0.35, hx = groundAt(p.x + e, p.z, p.y + 1).h - groundAt(p.x - e, p.z, p.y + 1).h, hz = groundAt(p.x, p.z + e, p.y + 1).h - groundAt(p.x, p.z - e, p.y + 1).h, q = Math.hypot(hx, hz), s = q / (2 * e);
      if (Number.isFinite(s)) { tx = clamp(hx / (2 * e), -1.6, 1.6); tz = clamp(hz / (2 * e), -1.6, 1.6); if (s > M.maxSlope + 0.2) { p.sliding = true; p.vx = damp(p.vx, -hx / q * 7, 12, dt); p.vz = damp(p.vz, -hz / q * 7, 12, dt); p.coyote = 0; p.prep = 0; } }
    }
    p.tiltX = damp(p.tiltX, tx, 12, dt); p.tiltZ = damp(p.tiltZ, tz, 12, dt);
    p.groundT += dt; p.airT = 0; p.gliding = false;
    if (p.groundT > M.rechargeDelay && !p.sliding) p.beats = p.maxBeats;
    if (g.kind === 'grass' && !g.far && !p.sliding) { const r = Math.hypot(p.vx, p.vz) * 0.25 + 1; if (Number.isFinite(groundAt(p.x + Math.sin(p.yaw) * r, p.z + Math.cos(p.yaw) * r, p.y + 2).h)) p.safe = { x: p.x, y: p.y, z: p.z }; }
  } else { p.airT += dt; p.tiltX = damp(p.tiltX, 0, 5, dt); p.tiltZ = damp(p.tiltZ, 0, 5, dt); }
  p.ax = damp(p.ax, (p.vx - ox0) / dt, 12, dt); p.az = damp(p.az, (p.vz - oz0) / dt, 12, dt);
  if (p.y < M.voidY) { Object.assign(p, { x: p.safe.x, y: p.safe.y + 9, z: p.safe.z, vx: 0, vy: -1, vz: 0, grounded: false, gliding: false, prep: 0, airT: 1 }); p.beats = p.maxBeats; ev.push('caught'); }
  return ev;
}
