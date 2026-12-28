// Жива природа для будь-якої мапи: ті самі дерева, трава, квіти, скелі, хмари й гори, що в долині, але зі своїми породами й кольорами.
// Мапа описує себе (world), а тут лише вигляд. Як користуватися: docs/1.2/living-maps.md
import * as THREE from 'three';
import { U, mat, shader } from './gfx.js';
import * as N from './nature.js';
import { buildMaps, grassColor, grassField, Trail, Bushes, Butterflies } from './environment.js';
import { sky, motes, underside, farIslands, ground } from './scenery.js';
import { mountains, ribbon, brookMat, sheet, fallMat } from './valley-view.js';
import { undergrowth, horizon, rng, smooth, noise } from './biome.js';
const col = (h) => new THREE.Color(h), D = (x, z, o) => Math.hypot(x - o.x, z - o.z);
const both = (touch, n) => (touch ? [`${n}-lo`] : [n, `${n}-lo`]);
export const MODELS = (touch) => ['bunny', 'nature', ...both(touch, 'proto-oak'), ...both(touch, 'proto-trees')];
/** Природа й додаткові набори: homes — хатинки та вітряки, beasts — звірята. */
export const withKits = (...kits) => (touch) => [...MODELS(touch), ...kits.flatMap((n) => both(touch, n))];
/** Відтінок трави мапи: tint — колір, k — скільки його додати. */
export const toned = (tint, k, spots = null) => { const t = col(tint), s = spots && col(spots); return (x, z, c) => { grassColor(x, z, c).lerp(t, k); if (s) c.lerp(s, smooth(0.55, 0.85, Math.sin(x * 0.09 + 2) * 0.5 + Math.cos(z * 0.11 + x * 0.04) * 0.5) * 0.4); return c; }; };

/**
 * Доповнює світ мапи тим, чого чекають рослини долини.
 * o.trees — дерева з породами; o.keep — [x, z, радіус, частка голої землі] вільних місць; o.count — скільки кущів, каменів, папороті; решта полів переходить як є.
 */
export function world(W, { trees, keep = [], count = {}, seed = 41, far = 1, R = 54, ...o }) {
  const none = { d: 99, y: -99 }, flow = W.flow ?? (() => none), edge = o.rimD ?? ((x, z) => W.edge(Math.atan2(z, x)) - Math.hypot(x, z)), path = W.pathDist ?? (() => 99);
  const pathDist = (x, z) => { let d = path(x, z); for (const [a, b, q] of keep) d = Math.min(d, Math.hypot(x - a, z - b) - q); return d; };
  /** Гола земля: стежки й ті місця, де четверте число каже, яку частку кола витоптано. */
  const bareDist = (x, z) => { let d = path(x, z); for (const [a, b, q, bare] of keep) if (bare) d = Math.min(d, Math.hypot(x - a, z - b) - q * bare); return d; };
  const free = (x, z, pad) => edge(x, z) > 1.2 + pad && pathDist(x, z) > 0.9 + pad && flow(x, z).d > 1.5 + pad && Number.isFinite(W.terrainRaw(x, z)) && !(o.sandy?.(x, z) > 0.3);
  const land = o.land ?? ((r) => { const a = r() * 6.283, d = Math.sqrt(r()) * R; return [Math.cos(a) * d, Math.sin(a) * d]; });
  const grown = undergrowth({ seed, land, height: W.terrainRaw, free, trees, bushes: count.bushes ?? 44, rocks: count.rocks ?? 90, ferns: count.ferns ?? 120 });
  return { HOUSES: [], STONES: [], MUSHROOMS: [], ISLETS: [], BEDS: [], TREE: { x: 9999, z: 9999 }, SLICE: { x: 0, z: 0, r: R }, FLOWERS: { all: 900, dense: 1500, R }, LEAFY: 0.62, ...W, ...horizon(far), ...grown, flow, TREES: trees, ...o, pathDist, bareDist,
    /** Квіти не ростуть за краєм, у воді й на піску. */
    blooms: (x, z) => edge(x, z) > 0.6 && !(o.sandy?.(x, z) > 0.3) };
}

/** Обкатаний валун без граней. */
export function boulder(R, seed) { const g = new THREE.SphereGeometry(1, 20, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = R * (0.88 + 0.26 * noise(x * 1.5 + seed * 3 + 9, z * 1.5 + y * 1.2 + seed)), q = (v) => Math.sign(v) * Math.abs(v) ** 0.78; p.setXYZ(i, q(x) * k, q(y) * k, q(z) * k); } g.computeVertexNormals(); return g; }

/** Стрічка струмка й водоспад там, де він залишає острів. */
function stream(root, W, fall) {
  const B = W.BROOK, on = []; if (!B) return on; let i = B.pts.length - 1; while (i > 1 && W.edge(Math.atan2(B.pts[i][1], B.pts[i][0])) < Math.hypot(B.pts[i][0], B.pts[i][1]) - 0.3) i--;
  const m = new THREE.Mesh(ribbon(B.pts.slice(0, i + 1).filter((_, k) => k % 2 === 0 || k === i).map(([x, z, y]) => [x, z, y]), B.w * 1.45, 1.5, fall ? 0.2 : 1.4), brookMat()); m.renderOrder = 2; m.frustumCulled = false; root.add(m); on.push(m); if (!fall) return on;
  const p = B.pts[i], q = B.pts[i - 2], a = Math.atan2(p[0] - q[0], p[1] - q[1]);
  const f = new THREE.Mesh(sheet({ x: p[0] + Math.sin(a) * 0.6, y: p[2] - 0.1, z: p[1] + Math.cos(a) * 0.6, a, w: B.w * 3, h: 38, out: 4.5 }), fallMat(true)); f.renderOrder = 3; f.frustumCulled = false; root.add(f); on.push(f); return on;
}

/**
 * Будує природу. V — результат world(); G — моделі; o.land: false — мапа малює землю сама; o.sky: 'own' — небо своє.
 * Повертає step(P, dt), draw(cam, rig) і список посаджених сіток для відображення у воді.
 */
export function grow(scene, V, G, Q, o = {}) {
  const root = new THREE.Group(); scene.add(root); U.uWake.value = o.wake ?? 0.86; U.uFlow.value = 1; buildMaps(V);
  if (o.land !== false) { const g = ground(V, 110, 260); root.add(g); const rock = new THREE.Mesh(underside(V.edge, (x, z) => { const k = Math.hypot(x, z), e = V.edge(Math.atan2(z, x)) * 0.9999 / (k || 1); return V.terrainRaw(x * e, z * e); }, 38, 260, 22, V.seed ?? 3), mat({ std: true, detail: 'cliff' })); root.add(rock); }
  const n0 = root.children.length, shade = N.trees(root, G, V); N.shadeProxies(root, shade); N.plants(root, G, V); N.mushrooms(root, G, V); const planted = root.children.slice(n0);
  const hole = o.hole ? `if(${o.hole})discard;` : ''; farIslands(root, V, hole ? ['', `{vec3 w=vLW;${hole}}`] : undefined); if (o.clouds !== false) sky(root, { dome: o.sky !== 'own', hole }); mountains(root, { hole, k: o.peaks }); stream(root, V, o.fall !== false);
  const grass = grassField(); root.add(grass); grass.setDensity(Q.grass * (o.grass ?? 1)); const dust = motes(root); dust.geometry.setDrawRange(0, Math.round(420 * Q.motes)); if (o.cascades) { const f = new THREE.Mesh(o.cascades(sheet), fallMat(true)); f.renderOrder = 3; f.frustumCulled = false; root.add(f); }
  N.lodScale(Q.detail); N.foliageQuality(Q); N.refreshSets();
  const trail = new Trail(), bushes = new Bushes(V), flies = V.BUSHES.length ? new Butterflies(18, V) : null; if (flies) root.add(flies.m); let sway = 0, dir = 0;
  return { root, V, planted, grass, /** Дерево хитнулося: крона гойдається й заспокоюється. */ shake(t) { sway = 1; dir = Math.random() * 6.28; U.uSway.value.set(t.x, t.z, 0, 0); },
    /** Сліди в траві, пружні кущі, метелики. Повертає, як сильно шурхоче листя. */
    step(P, dt) { const v = Math.hypot(P.vx, P.vz); if (P.grounded && !P.swimming) trail.stamp(P.x, P.z, 0.62, v > 1 ? 0.95 : 0.8, P.vx, P.vz); trail.update(dt); flies?.update(dt, P, () => 1); if (sway > 0) { sway = Math.max(0, sway - dt * 0.8); const k = Math.sin((1 - sway) * 26) * sway * sway * 0.5; U.uSway.value.z = Math.cos(dir) * k; U.uSway.value.w = Math.sin(dir) * k; } return bushes.update(dt, P); },
    draw(cam, rig) { N.cullSectors(cam.position.x, cam.position.z, Q.view, Q.detail, Math.atan2(rig.look.x - cam.position.x, rig.look.z - cam.position.z), false); } };
}
export { rng, smooth, col, D, shader };
