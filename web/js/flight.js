// Політ на крилах-накидці: енергетична модель. Піке перетворює висоту на швидкість,
// вирівнювання повертає більшу частину назад; крен повертає; біля землі тримає повітряна подушка.
import { FLIGHT as F, MOVE as M } from './config.js';
import { damp, clamp, lerp, smooth } from './world.js';
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function stepGlide(p, input, dt, has, want, above) {
  if (!p.wasGliding) { p.air = clamp(Math.hypot(p.vx, p.vz) + Math.max(0, -p.vy) * 0.22, 5, F.max); }
  // крен → поворот
  const off = has ? wrap(want - p.yaw) : 0, bank = clamp(off * 1.15, -F.bank, F.bank);
  p.roll = damp(p.roll, bank, F.roll, dt);
  const turn = M.gravity * Math.tan(p.roll) / Math.max(p.air, 9) * F.steer * (p.inDraft ? 1.8 : 1);
  p.yaw = wrap(p.yaw + (Math.abs(off) < Math.abs(turn * dt) && off * turn > 0 ? off : turn * dt));
  // швидкість і зниження
  const dive = !!input.sprint && !p.inDraft, trim = p.inDraft ? 6.5 : has ? F.trim : F.slow;
  let sink = F.sink * lerp(F.low, F.high, smooth(1.5, 16, above)) * (1 + 0.3 * p.roll * p.roll) * (has ? 1 : 1.05);
  let vy = -sink; p.diving = dive;
  if (dive) { vy = -F.dive; if (p.vy < -sink) p.air += M.gravity * (-p.vy - sink) / Math.max(p.air, 6) * F.keep * dt; }
  else if (p.air > trim + 0.3 && has) { const d = Math.min(F.decel, (p.air - trim) * 3); vy = -sink * 0.4 + p.air * d / M.gravity * F.keep; p.air -= d * dt; }
  else p.air = damp(p.air, trim, p.inDraft ? 3 : 1.6, dt);
  if (above < F.ground && !dive) vy *= lerp(0.55, 1, clamp(above / F.ground));
  p.air = Math.min(p.air, F.max);
  p.vx = damp(p.vx, Math.sin(p.yaw) * p.air, 6, dt); p.vz = damp(p.vz, Math.cos(p.yaw) * p.air, 6, dt);
  // повітря підхоплює м'яко, а не миттєво
  if (dive) p.vy = damp(p.vy, vy, 2.4, dt);
  else if (p.vy > vy + 0.5 && vy <= 0) p.vy = Math.max(vy, p.vy - M.gravity * 0.8 * dt);
  else p.vy = damp(p.vy, vy, 8, dt);
}
