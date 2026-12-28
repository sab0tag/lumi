// Правила макета п'ятої мапи: долетіти, піднятися, розігнатися в піке — і пролетіти крізь арку. Без часу, програшу й штрафів. Чиста логіка.
import { allFound, ISLES as mission } from './mission.js';
import { FEATHERS, MEMORIES, ISLES, MILLS, MILL, OPEN, UPDRAFTS, RIBBONS, RINGS, ARCH, U3, FAR, CLOUD, nearest, TOP, isleAt, damp, clamp, D } from './isles-world.js';
// Порядок відповідає MILLS. Єдине джерело поступу друзів — збережені вітряки.
export const FRIENDS = [
  { name: 'Дракончик', ask: 'Боюся летіти! Збуди вітряк на луці.', reply: 'Я лечу! Бачиш, навіть очі розплющив!' },
  { name: 'Зграя', ask: 'Збуди високий вітряк для нас!', reply: 'Усі в повітрі! Лови нашу стрічку вітру!' },
  { name: 'Сплюша', ask: 'Розкрути швидкий вітряк!', reply: 'Угу! Я лечу сама!' },
];
export const WIND = {
  air: 14.5, pull: 3.5, lift: 6, turn: 1.3, // стрічка: до якої швидкості розганяє, як тягне до середини й довертає
  skirt: 3.2, deep: 6, toss: 8.5, // подушка під краєм острова: ширина, глибина, поштовх угору
  glide: 6, beat: 2.3, drop: 20, back: 2.4, // політ: метрів уперед на метр висоти з запасом; метрів на помах; швидкість безнадійного падіння; з якої висоти хмарка опускає
  rush: [15.5, 13.5, 11], keep: 1.6, hint: 30, // розгін для третього вітряка (з кожним прольотом без розгону простіше, після третього вистачить і ширяння), скільки він пам'ятається; секунд до променя
};
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), flag = (v) => v === true, nat = (v, max = 1e6) => (Number.isFinite(v) ? clamp(Math.floor(v), 0, max) : 0), four = (a) => [0, 1, 2, 3].map((i) => nat(a?.[i]));
/** Безпечний стан із будь-чого прочитаного. */
export function islesState(raw) {
  const o = raw && typeof raw === 'object' && raw.v === 1 ? raw : {}, mills = [0, 1, 2].map((i) => flag(o.mills?.[i])), arch = flag(o.arch) && mills.every(Boolean);
  const flags = (list, raw) => list.map((_, i) => Number(Array.isArray(raw) && raw[i] === 1));
  const S = { v: 1, feathers: flags(FEATHERS, o.feathers), memories: flags(MEMORIES, o.memories), mills, arch, rings: RINGS.map((_, i) => flag(o.rings?.[i])), tries: nat(o.tries), spent: four(o.spent), falls: four(o.falls), rides: four(o.rides), visits: nat(o.visits), pos: Array.isArray(o.pos) && o.pos.length === 2 && o.pos.every(Number.isFinite) ? [...o.pos] : null };
  S.full = allFound(S, mission);
  return S;
}
/** Чи ще можна звідси кудись долетіти; рахуємо щедро: помахи, подушка під краєм, потоки. */
export function hopeful(p) {
  const y = p.y + p.beats * WIND.beat, ok = (d, top) => y > top + Math.max(0, d) / WIND.glide; if (Math.hypot(p.x, p.z) > FAR || p.y < CLOUD) return false;
  if (!p.gliding && p.vy < -WIND.drop) return ISLES.some((o) => D(p.x, p.z, o) < o.r + 14 && o.y < p.y);
  return ISLES.some((o) => ok(D(p.x, p.z, o) - o.r, o.y - WIND.deep)) || UPDRAFTS.some((u) => u.after === 0 && p.y < u.top && ok(D(p.x, p.z, u) - u.r, u.y0 - 2));
}
/** Вітер мапи: стрічки несуть, а край острова підсаджує того, хто трохи не долетів. Політ рахує flight.js, тут лише поштовхи. */
export function blow(p, dt) {
  if (p.grounded) return ''; const o = ISLES.find((q) => D(p.x, p.z, q) < q.r + WIND.skirt), fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
  if (o && p.y < o.y + 0.4 && p.y > o.y - WIND.deep - 1 && !p.inDraft) { const d = D(p.x, p.z, o) || 1, nx = (o.x - p.x) / d, nz = (o.z - p.z) / d; if (fx * nx + fz * nz > 0.2 && !isleAt(p.x, p.z)) { p.vy = damp(p.vy, WIND.toss, 14, dt); p.vx += nx * 5 * dt; p.vz += nz * 5 * dt; return 'lift'; } }
  const under = isleAt(p.x, p.z); if (!p.gliding || p.inDraft || p.diving || (under && under !== TOP)) return ''; // над островом стрічка відпускає, щоб сісти
  let best = null; for (const r of RIBBONS) if (r.on()) { const n = nearest(r, p.x, p.y, p.z); if (n.d < r.reach && n.k < 0.995 && (!best || n.d < best.d)) best = { ...n, r }; }
  if (!best) return ''; const s = fx * best.dir.x + fz * best.dir.z < 0 ? -1 : 1, k = clamp((best.r.reach - best.d) / 2), tx = best.dir.x * s, tz = best.dir.z * s, off = wrap(Math.atan2(tx, tz) - p.yaw);
  if (Math.abs(off) > 1.2) return ''; const side = (best.p[0] - p.x) * -tz + (best.p[2] - p.z) * tx; // відхилення впоперек
  p.air = damp(p.air, Math.max(p.air, WIND.air), 1.5 * k, dt); p.yaw = wrap(p.yaw + clamp(off * WIND.turn + side * 0.05, -1, 1) * k * dt); p.vx += -tz * clamp(side, -1, 1) * WIND.pull * 6 * k * dt; p.vz += tx * clamp(side, -1, 1) * WIND.pull * 6 * k * dt;
  p.vy = damp(p.vy, clamp((best.p[1] - p.y) * 1.5, -3.5, WIND.lift), 9 * k, dt); return 'ribbon';
}
/** Потік тримає в собі, доки не винесе нагору, і повертає обличчям до цілі: досить лише тримати крила. Піке випускає одразу. */
export function carry(p, u, aim, dt) {
  if (!p.gliding || p.diving || p.y > u.top - 4) return; p.air = damp(p.air, 1, 9, dt); const d = D(p.x, p.z, u), k = clamp(d / 2) * 30 * dt; if (d > 0.1) { p.vx += (u.x - p.x) / d * k; p.vz += (u.z - p.z) / d * k; }
  if (aim) p.yaw = wrap(p.yaw + clamp(wrap(Math.atan2(aim.x - p.x, aim.z - p.z) - p.yaw), -1, 1) * 2.4 * dt);
}
export function createIsles(saved = null) {
  const S = islesState(saved), last = { x: 0, y: 0, z: 0 }; let rush = 0, riding = null, isle = null, seen = false, flown = false, by = false;
  const G = {
    S, lost: 0, ended: false, wind: '', get rush() { return rush > 0; }, get mills() { return S.mills.filter(Boolean).length; }, get done() { return S.arch; }, get begun() { return S.mills.some(Boolean) || S.feathers.some(Boolean) || S.memories.some(Boolean); },
    get request() { return FRIENDS[G.next] ?? null; },
    /** 0–2 — вітряк, 3 — арка, −1 — усе зроблено. */
    get next() { const i = S.mills.indexOf(false); return i >= 0 ? i : S.arch ? -1 : 3; },
    state: (p) => ({ ...S, feathers: [...S.feathers], memories: [...S.memories], mills: [...S.mills], rings: [...S.rings], spent: S.spent.map(Math.round), falls: [...S.falls], rides: [...S.rides], pos: p ? [+p.x.toFixed(2), +p.z.toFixed(2)] : null }),
    sync() { OPEN.mills = [...S.mills]; OPEN.arch = S.arch; }, get need() { return WIND.rush[Math.min(S.tries, WIND.rush.length - 1)]; },
    /** Куди летіти саме зараз: {x, y, z, kind}. */
    guide(p) {
      const i = G.next; if (i < 0) return null; const T = i < 3 ? { x: MILLS[i].x, z: MILLS[i].z, y: MILLS[i].hub } : ARCH, low = i < 3 ? MILLS[i].isle.y : ARCH.y - 5, can = (y, a) => y > low + Math.max(0, D(a.x, a.z, T) - 12) / 4.9;
      if (i === 2) { const d = D(p.x, p.z, T); if (p.inDraft && D(p.x, p.z, U3) < U3.r + 1 && p.y < U3.top - 5) return { ...at(U3), kind: 'draft' }; if ((p.y > 26 || ((p.diving || rush > 0) && p.y > 15)) && d < 62) { const k = RINGS.findIndex((r, j) => !S.rings[j] && r.y < p.y - 1); return { ...(k >= 0 ? RINGS[k] : T), kind: 'dive' }; } if (d < 60 && D(p.x, p.z, U3) > U3.r && (p.grounded || p.y < 14)) return { ...at(U3), kind: 'draft' }; }
      if (i === 0) return { ...T, kind: 'ribbon' }; if (can(p.y, p)) return { ...T, kind: i === 3 ? 'arch' : 'glide' };
      const near = UPDRAFTS.filter((u) => u.after === 0 && can(u.top - 2, u) && (isleAt(p.x, p.z) === u.isle || p.y > u.y0 + (D(p.x, p.z, u) - u.r) / 4.9)).sort((a, b) => D(p.x, p.z, a) - D(p.x, p.z, b))[0]; if (near) return { ...at(near), kind: 'draft' };
      const home = MILLS[0]; return { x: home.x, y: home.hub, z: home.z, kind: 'ribbon' };
    },
    /** Один крок після stepPlayer. Події: wake, ring, arch, caught, ride, rush, slow, lift, land, end, feather, memory, full. */
    step(p, dt) {
      G.sync(); const out = [], i = G.next, slot = i < 0 ? 3 : i; if (i >= 0) { S.spent[i] += dt; G.lost += dt; } if (!seen) { Object.assign(last, { x: p.x, y: p.y, z: p.z }); isle = isleAt(p.x, p.z); seen = true; }
      const w = blow(p, dt); if (w === 'lift' && G.wind !== 'lift') out.push({ kind: 'lift' }); G.wind = w;
      rush = p.gliding && p.diving && p.air >= G.need ? WIND.keep : Math.max(0, rush - dt); if (rush === WIND.keep && !G.hot) out.push({ kind: 'rush' }); G.hot = rush > 0;
      const u = p.inDraft ? UPDRAFTS.find((q) => q.after === 0 && D(p.x, p.z, q) <= q.r) : null; if (u && !p.grounded && riding !== u) { riding = u; S.rides[slot]++; out.push({ kind: 'ride', u: u.id }); } else if (!u && p.grounded) riding = null;
      if (u && !p.grounded) carry(p, u, i < 0 ? null : i < 3 ? MILLS[i] : ARCH, dt);
      if (S.mills[1]) RINGS.forEach((r, k) => { const near = Math.hypot(p.x - r.x, p.y + 0.7 - r.y, p.z - r.z) < r.r + (S.tries ? 1.6 : 0.4); if (near && !p.grounded && !p.inDraft && !r.in) { const fresh = !S.rings[k]; S.rings[k] = true; if (p.gliding) p.air = Math.min(21, p.air + 1.5); out.push({ kind: 'ring', k, fresh }); } r.in = near; });
      MILLS.forEach((m, k) => { if (S.mills[k]) return; if (D(p.x, p.z, m) > MILL.near + 1 || p.y < m.isle.y - 1 || p.y > m.isle.y + (k === 2 ? MILL.swoop : MILL.tall)) { if (k === 2 && by && D(p.x, p.z, m) > MILL.near + 4) { by = false; } return; }
        if (k === 2 && !rush && !S.rings.every(Boolean) && !(S.tries >= WIND.rush.length && p.gliding)) { if (!by && !p.grounded && !p.inDraft) { by = true; S.tries++; out.push({ kind: 'slow' }); } return; } S.mills[k] = true; G.lost = 0; G.sync(); out.push({ kind: 'wake', k, friend: FRIENDS[k] }); });
      if (p.grounded) { const o = isleAt(p.x, p.z); if (o && o !== isle) { isle = o; G.lost = 0; out.push({ kind: 'land', isle: o.id }); } if (flown && !G.ended) { G.ended = true; out.push({ kind: 'end' }); } }
      const side = (q) => (q.x - ARCH.x) * ARCH.n.x + (q.z - ARCH.z) * ARCH.n.z, across = Math.hypot((p.x - ARCH.x) * ARCH.t.x + (p.z - ARCH.z) * ARCH.t.z, p.y + 0.7 - ARCH.y); if (OPEN.all && !p.grounded && side(p) * side(last) <= 0 && side(p) !== side(last) && across < ARCH.hole && D(p.x, p.z, last) < 3) { const fresh = !S.arch; S.arch = true; G.lost = 0; G.sync(); if (fresh) flown = true; out.push({ kind: 'arch', fresh }); }
      if (!p.grounded && !p.inDraft && w !== 'lift' && !hopeful(p)) { S.falls[slot]++; G.save(p); out.push({ kind: 'caught' }); }
      if (p.grounded) {
        const collect = (list, flags, kind) => list.forEach((q, k) => {
          if (flags[k] || D(p.x, p.z, q) > 1.7 || Math.abs(p.y - q.y) > 1) return;
          flags[k] = 1;
          out.push({ kind, k, ...q });
        });
        collect(FEATHERS, S.feathers, 'feather');
        collect(MEMORIES, S.memories, 'memory');
      }
      if (!S.full && out.length && allFound(S, mission)) {
        S.full = true;
        out.push({ kind: 'full' });
      }
      Object.assign(last, { x: p.x, y: p.y, z: p.z }); return out;
    },
    /** Хмарка підхоплює й опускає на останній безпечний острів, обличчям до цілі. */
    save(p) { const s = p.safe; Object.assign(p, { x: s.x, y: s.y + WIND.back, z: s.z, vx: 0, vy: 0, vz: 0, air: 0, grounded: false, gliding: false, wasGliding: false, diving: false, prep: 0, airT: 0, beats: p.maxBeats, roll: 0, bank: 0 }); rush = 0; if (UPDRAFTS.some((u) => D(s.x, s.z, u) < u.r + 0.5)) Object.assign(p, { y: s.y, grounded: true }); // у потоці одразу на землю, щоб не понесло знову
      const g = G.guide(p); if (g) p.yaw = Math.atan2(g.x - p.x, g.z - p.z); },
    report: () => [
      ...[...MILLS.map((m) => m.name), 'Арка вітрів'].map((n, i) => [n + ((i < 3 ? S.mills[i] : S.arch) ? ' ✓' : ''), Math.round(S.spent[i]), S.rides[i], S.falls[i]]),
      ...mission.extra.map((r) => [r.label + ' ' + r.have(S) + ' / ' + r.need, '', '', '']),
      ...(S.full ? [['Усе знайдено ✓', '', '', '']] : []),
    ],
  }; G.sync(); return G;
}
const at = (u) => ({ x: u.x, y: u.y0 + 6, z: u.z });
export { hear } from './hear.js';
