// Спільна природа мап: струмок із руслом і підлісок. Чиста логіка, без Three.js. Вигляд — у lush.js.
import { rng, noise, smooth, lerp, clamp, FAR, FAR_CAP, FAR_TREES } from './world.js';
const D = (x, z, o) => Math.hypot(x - o.x, z - o.z);
/** Струмок від витоку до краю світу. base — рельєф без русла. Вода ніколи не тече вгору, а мілина завжди прохідна. */
export function makeBrook(way, base, w = 1) {
  const P = [], at = (i) => way[Math.max(0, Math.min(way.length - 1, i))], cat = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
  for (let i = 0; i < way.length - 1; i++) { const n = Math.ceil(Math.hypot(at(i + 1)[0] - at(i)[0], at(i + 1)[1] - at(i)[1]) / 1.5); for (let k = 0; k < n; k++) P.push([0, 1].map((q) => cat(at(i - 1)[q], at(i)[q], at(i + 1)[q], at(i + 2)[q], k / n))); } P.push(way.at(-1).slice());
  let y = 1e9; for (const p of P) { y = Math.min(y - 0.004, base(p[0], p[1]) - 0.1); p.push(y); }
  const x0 = Math.min(...P.map((p) => p[0])) - 5, x1 = Math.max(...P.map((p) => p[0])) + 5, z0 = Math.min(...P.map((p) => p[1])) - 5, z1 = Math.max(...P.map((p) => p[1])) + 5, FARAWAY = { d: 99, y: -99 };
  const flow = (x, z) => { if (x < x0 || x > x1 || z < z0 || z > z1) return FARAWAY; let b = 1e9, h = 0; for (let i = 1; i < P.length; i++) { const [ax, az, ay] = P[i - 1], [bx, bz, by] = P[i], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)), d = (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2; if (d < b) { b = d; h = ay + (by - ay) * t; } } return { d: Math.sqrt(b), y: h }; };
  /** Вирізає русло з похилими берегами: крізь струмок можна перейти будь-де. */
  const carve = (x, z, h) => { const f = flow(x, z); if (f.d > 5) return h; h = Math.min(h, lerp(f.y - 0.28, h, smooth(w * 0.6, 4.6, f.d))); return f.d < 2.8 ? Math.max(h, f.y - 0.28 + 0.42 * smooth(w * 0.7, w * 1.5, f.d)) : h; };
  return { pts: P, w, flow, carve };
}
/** Дерева мапи отримують породу. kinds: [[порода, частка, розмір]…]; тягнеться до води — перша порода зі списку wet. */
export function species(trees, kinds, { seed = 5, near = null, wet = null } = {}) {
  const r = rng(seed); return trees.map((t) => { let q = r(), k = kinds[0]; for (const o of kinds) { k = o; if ((q -= o[1]) < 0) break; } if (wet && near && near(t.x, t.z) < 6 && r() < 0.7) k = wet; return { ...t, kind: k[0], s: t.s * k[2], src: t }; });
}
/** Підлісок: кущі, каміння, папороть. keep — [x, z, радіус], де має лишатися вільно; land(r) — випадкова точка суші. */
export function undergrowth({ seed, land, height, free, bushes, rocks, ferns, trees }) {
  const r = rng(seed), out = { BUSHES: [], ROCKS: [], FERNS: [] };
  const put = (list, n, pad, make, around) => { for (let k = 0; k < n * 40 && list.length < n; k++) { let p = around && r() < 0.6 ? around() : land(r); if (!p || !free(p[0], p[1], pad)) continue; const y = height(p[0], p[1]); if (Number.isFinite(y) && !list.some((o) => D(p[0], p[1], o) < pad * 1.3)) list.push({ x: p[0], z: p[1], y, ...make() }); } };
  const byTree = () => { const t = trees[(r() * trees.length) | 0], a = r() * 6.283, d = 1.3 + r() * 2.4; return t && [t.x + Math.cos(a) * d, t.z + Math.sin(a) * d]; };
  put(out.BUSHES, bushes, 1, () => ({ s: 0.6 + r() * 0.65, c: (r() * 3) | 0 }), byTree);
  put(out.ROCKS, rocks, 0.7, () => ({ s: 0.16 + r() * r() * 0.42, k: (r() * 4) | 0, a: r() * 6.28 }));
  put(out.FERNS, ferns, 0.45, () => ({ s: 0.6 + r() * 0.75, a: r() * 6.28 }), byTree); return out;
}
/** Обрій: ті самі острови, що й у долини; k відсуває їх туди, куди не долетіти. */
export function horizon(k = 1) { const far = FAR.map((o) => ({ ...o, x: o.x * k, z: o.z * k })); return { FAR: far, FAR_CAP, FAR_TREES: FAR_TREES.map((t) => { let b = 0, d = 1e9; FAR.forEach((o, i) => { const q = D(t.x, t.z, o); if (q < d && Math.abs(t.y - o.y) < 5) { d = q; b = i; } }); return { ...t, x: t.x + far[b].x - FAR[b].x, z: t.z + far[b].z - FAR[b].z }; }) }; }
export { noise, smooth, lerp, clamp, rng };
