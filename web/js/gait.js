// Крок без ковзання: лапа стає в точку й тримається за неї, доки тіло проходить над нею. Без Three.js.
// Відстані у світових метрах. Фаза ph: права лапа торкається землі при ph = π/2, ліва — на π пізніше.
export const GAIT = { reach: 0.52, width: 0.14, lift: 0.1, liftRun: 0.12, slack: 0.42, duty: 0.62 };
const TAU = Math.PI * 2, frac = (x) => x - Math.floor(x), ease = (k) => k * k * (3 - 2 * k);
/** Частота кроку однієї лапи (Гц) і частка часу, коли вона на землі. Що швидше, то довший політ між поштовхами. */
export function cadence(sp) { const f = 1.5 + sp * 0.18; return { f, duty: Math.min(GAIT.duty, (GAIT.reach * f) / Math.max(sp, 0.01)) }; }
/** Скільки разів лапи торкнулися землі між двома фазами. */
export const touches = (a, b) => Math.floor(b / Math.PI - 0.5) - Math.floor(a / Math.PI - 0.5);
/** Підскок тіла 0..1: найнижче посеред опори, найвище посеред польоту. */
export const bounce = (ph, duty) => 0.5 - 0.5 * Math.cos(TAU * (frac(ph / Math.PI - 0.5) - duty));
export const createFoot = (side) => ({ side, on: false, x: 0, z: 0, rx: 0, rz: 0, lx: 0, lz: 0 });
/** Де має бути лапа: rx, rz — зсув від точки під стегном, lift — висота, swing — 0 на опорі, далі 0..1..0. */
export function placeFoot(F, p, sp, ph, reset = false) {
  const { f, duty } = cadence(sp), u = frac(ph / TAU - 0.25 + (F.side > 0 ? 0 : 0.5)), hx = p.x + Math.cos(p.yaw) * F.side * GAIT.width, hz = p.z - Math.sin(p.yaw) * F.side * GAIT.width, dx = p.vx / (sp || 1), dz = p.vz / (sp || 1), reach = (sp * duty) / f; if (reset) F.on = false;
  if (u < duty) {
    if (!F.on) { const a = reach * (0.5 - u / duty); F.on = true; F.x = hx + dx * a; F.z = hz + dz * a; }
    F.rx = F.x - hx; F.rz = F.z - hz; const l = Math.hypot(F.rx, F.rz); if (l > GAIT.slack) { F.rx *= GAIT.slack / l; F.rz *= GAIT.slack / l; F.x = hx + F.rx; F.z = hz + F.rz; } // різкий поворот або стіна: лапа не розтягується
    return { rx: F.rx, rz: F.rz, hx, hz, lift: 0, swing: 0 };
  }
  if (F.on || reset) { F.on = false; F.lx = F.rx; F.lz = F.rz; }
  const k = (u - duty) / (1 - duty), e = ease(k), swing = Math.sin(Math.PI * k); F.rx = F.lx + (dx * reach * 0.5 - F.lx) * e; F.rz = F.lz + (dz * reach * 0.5 - F.lz) * e;
  return { rx: F.rx, rz: F.rz, hx, hz, lift: swing * (GAIT.lift + GAIT.liftRun * Math.min(sp / 7.2, 1)), swing };
}
