// Тихі місця долини. Чиста логіка без Three.js: коли дзвенять плити саду і коли сонце сідає для того, хто просто стоїть.
import * as W from './world.js';
export const REST = { after: 3, near: 6, sink: 0.22, rise: 0.5 }; // секунд спокою; радіус мису; як швидко сідає й повертається сонце
/** S: { still, gold 0…1, quiet }. Повертає плити, яких щойно торкнулися. */
export function stepPlaces(S, P, dt, day) {
  const hit = [], slow = P.grounded && Math.hypot(P.vx, P.vz) < 0.4, here = Math.hypot(P.x - W.LOOKOUT.x, P.z - W.LOOKOUT.z) < REST.near && Math.abs(P.y - W.terrainRaw(P.x, P.z)) < 2;
  S.still = day && slow && here ? S.still + dt : 0; S.quiet = S.still > REST.after; S.gold = W.damp(S.gold, S.quiet ? 1 : 0, S.quiet ? REST.sink : REST.rise, dt); if (S.gold < 0.001) S.gold = 0;
  for (const c of W.CHIMES) { const on = Math.hypot(P.x - c.x, P.z - c.z) < 0.95 && P.y > c.y - 1 && P.y < c.y + c.h; if (on && !c.near) { c.ring = 1; hit.push(c); } c.near = on; }
  return hit;
}
