// Рух персонажа: біг, стрибок, планерування, помахи, потоки. Без Three.js.
import { MOVE as M } from './config.js';
import { groundAt, SOLIDS, UPDRAFTS, POND, SPAWN, damp, clamp } from './world.js';

export function createPlayer() {
  const h = groundAt(SPAWN.x, SPAWN.z).h;
  return { x: SPAWN.x, y: h, z: SPAWN.z, vx: 0, vy: 0, vz: 0, yaw: Math.PI, bank: 0, grounded: true, gliding: false, swimming: false, sliding: false,
    beats: 0, maxBeats: 0, coyote: 0, buffer: 0, airT: 0, groundT: 0, flapT: 9, landT: 9, inDraft: false, safe: { x: SPAWN.x, y: h, z: SPAWN.z } };
}
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const surface = (x, z, y) => {
  const g = groundAt(x, z, y), wet = Math.hypot(x - POND.x, z - POND.z) < POND.r + 4 && y < 3;
  const float = POND.now - 0.62;
  return wet && float > g.h ? { h: float, kind: 'water' } : g;
};
POND.now = -4; // поточний рівень води; наповнюється після пробудження Каменя Води

/** Один крок симуляції. input: {x, z, jump (натиснуто зараз), hold, sprint}. Повертає список подій. */
export function stepPlayer(p, input, dt, awakened) {
  const ev = [], mag = Math.min(1, Math.hypot(input.x, input.z)), has = mag > 0.08;
  p.buffer = input.jump ? M.buffer : p.buffer - dt;
  p.coyote = p.grounded && !p.sliding ? M.coyote : p.coyote - dt;
  p.flapT += dt; p.landT += dt;

  // стрибок і помах
  if (p.buffer > 0) {
    if (p.coyote > 0) { p.vy = M.jump; p.grounded = false; p.coyote = 0; p.buffer = 0; p.airT = 0; ev.push('jump'); }
    else if (input.jump && p.beats > 0) {
      p.beats--; p.vy = Math.max(p.vy, 0) * 0.25 + M.flap; p.flapT = 0; p.buffer = 0;
      p.vx += Math.sin(p.yaw) * M.flapForward; p.vz += Math.cos(p.yaw) * M.flapForward; ev.push('flap');
    }
  }
  p.gliding = !p.grounded && input.hold && p.vy < 1.5 && p.airT > 0.18;

  // напрямок
  const want = has ? Math.atan2(input.x, input.z) : p.yaw, dy = wrap(want - p.yaw);
  const turn = p.gliding ? M.glideTurn : M.turn;
  const dyaw = has ? dy * (1 - Math.exp(-turn * dt)) : 0;
  p.yaw = wrap(p.yaw + dyaw);
  p.bank = damp(p.bank, p.gliding ? clamp(-dyaw / dt * 0.28, -0.7, 0.7) : 0, 6, dt);

  // горизонтальна швидкість
  let sp = (input.sprint ? M.sprint : M.run) * mag * (p.swimming ? 0.62 : 1), tx = has ? Math.sin(want) * sp : 0, tz = has ? Math.cos(want) * sp : 0, k = p.sliding ? 0 : p.grounded ? M.accel : M.airAccel;
  if (p.gliding) { const g = has ? M.glideSpeed : M.glideSpeed * 0.55; tx = Math.sin(p.yaw) * g; tz = Math.cos(p.yaw) * g; k = 2.6; }
  p.vx = damp(p.vx, tx, k, dt); p.vz = damp(p.vz, tz, k, dt);

  // вертикаль
  p.inDraft = false;
  if (!p.grounded) {
    if (p.gliding && p.vy <= -M.glideFall) p.vy = damp(p.vy, -M.glideFall, 9, dt);
    else p.vy -= M.gravity * dt * (p.vy > 0 && input.hold ? 0.78 : 1);
    p.vy = Math.max(p.vy, -M.maxFall);
  }
  UPDRAFTS.forEach((u) => {
    if (awakened < u.after || Math.hypot(p.x - u.x, p.z - u.z) > u.r || p.y > u.top + 1 || p.y < u.y0 - 2) return;
    p.inDraft = true;
    if (p.grounded && !input.hold) return;
    p.grounded = false; p.airT = Math.max(p.airT, 0.2);
    p.vy = damp(p.vy, M.updraft * clamp((u.top - p.y) / 5, 0.02, 1), 5, dt); p.beats = p.maxBeats;
  });

  // крок із ковзанням уздовж крутих схилів
  const tryMove = (dx, dz) => {
    const nx = p.x + dx, nz = p.z + dz, g = surface(nx, nz, p.y), rise = g.h - p.y, run = Math.hypot(dx, dz);
    if (rise > 0.03 && rise > run * M.maxSlope && rise > (p.grounded ? 0.03 : -1)) return false;
    p.x = nx; p.z = nz; return true;
  };
  const dx = p.vx * dt, dz = p.vz * dt;
  if (!tryMove(dx, dz)) { const a = tryMove(dx, 0), b = tryMove(0, dz); if (!a) p.vx *= 0.5; if (!b) p.vz *= 0.5; }
  for (const s of SOLIDS) {
    if (p.y > s.top || p.y < s.y0) continue;
    const ox = p.x - s.x, oz = p.z - s.z, d = Math.hypot(ox, oz), min = s.r + 0.42;
    if (d < min) { const q = d || 1; p.x = s.x + ox / q * min; p.z = s.z + oz / q * min; }
  }

  p.y += p.vy * dt;
  const g = surface(p.x, p.z, p.y + (p.grounded ? 0.3 : 0.05) + Math.max(0, -p.vy * dt));
  if (p.grounded) {
    if (g.h < p.y - M.stepUp) { p.grounded = false; p.airT = 0; p.vy = 0; } else { p.y = g.h; p.vy = 0; }
  } else if (p.vy <= 0 && p.y <= g.h) {
    const v = -p.vy; p.y = g.h;
    if (g.kind === 'cap') { p.vy = M.bounce; p.beats = p.maxBeats; p.airT = 0; ev.push('bounce'); }
    else { p.grounded = true; p.vy = 0; p.landT = 0; p.groundT = 0; if (v > 3) ev.push(g.kind === 'water' ? 'splash' : 'land'); }
  }
  p.swimming = p.grounded && g.kind === 'water';
  // на прямовисному схилі не втриматися: зісковзуємо вниз і не можемо відштовхнутися
  p.sliding = false;
  if (p.grounded && g.kind === 'grass') {
    const e = 0.35, hx = groundAt(p.x + e, p.z, p.y + 1).h - groundAt(p.x - e, p.z, p.y + 1).h, hz = groundAt(p.x, p.z + e, p.y + 1).h - groundAt(p.x, p.z - e, p.y + 1).h, s = Math.hypot(hx, hz) / (2 * e);
    if (Number.isFinite(s) && s > M.maxSlope + 0.2) { const q = Math.hypot(hx, hz); p.sliding = true; p.vx = -hx / q * 7; p.vz = -hz / q * 7; p.coyote = 0; }
  }
  if (p.grounded) {
    p.groundT += dt; p.airT = 0; p.gliding = false;
    if (p.groundT > M.rechargeDelay && !p.sliding) p.beats = p.maxBeats;
    if (g.kind === 'grass' && !p.sliding) { const r = Math.hypot(p.vx, p.vz) * 0.25 + 1; if (Number.isFinite(groundAt(p.x + Math.sin(p.yaw) * r, p.z + Math.cos(p.yaw) * r, p.y + 2).h)) p.safe = { x: p.x, y: p.y, z: p.z }; }
  } else p.airT += dt;
  if (p.y < M.voidY) { Object.assign(p, { x: p.safe.x, y: p.safe.y + 9, z: p.safe.z, vx: 0, vy: -1, vz: 0, grounded: false, airT: 1 }); p.beats = p.maxBeats; ev.push('caught'); }
  return ev;
}
