// Макет четвертої мапи: принеси, постав, засвіти. Без часу, програшу й штрафів. Чиста логіка, без Three.js.
import { allFound, VILLAGE } from './mission.js';
import { LIGHTS, MEMORIES, HOUSES, SLOTS, PARTS, WELL, restNear, lies } from './village-world.js';
export const FIX = { take: 2.3, well: 3.6, hint: 30, near: 7, wrong: 1.5, settle: 0.5 };
export const FLAME = 3, FLOWERS = 2; const N = 4, D = (p, o) => Math.hypot(p.x - o.x, p.z - o.z);
const nat = (v) => (Number.isFinite(v) ? Math.max(0, Math.min(1e6, Math.floor(v))) : 0);
/** Безпечний стан із будь-чого прочитаного. lit — що вже світиться (3 — великий ліхтар), wet — чи напилися квіти, at — де лежить річ (null — там, де загубилася). */
export function villageState(raw) {
  const S = { v: 1, lights: LIGHTS.map(() => 0), memories: MEMORIES.map(() => 0), full: false, lit: [false, false, false, false], wet: false, at: [null, null, null, null], wrong: [0, 0, 0, 0], takes: [0, 0, 0, 0], spent: [0, 0, 0, 0], visits: 0, pos: null }; if (!raw || typeof raw !== 'object' || raw.v !== 1) return S;
  const pair = (q) => Array.isArray(q) && q.length === 2 && q.every(Number.isFinite);
  for (let i = 0; i < N; i++) { S.lit[i] = Array.isArray(raw.lit) && raw.lit[i] === true; for (const n of ['wrong', 'takes', 'spent']) S[n][i] = nat(raw[n]?.[i]); const q = raw.at?.[i]; if (pair(q) && lies(...q)) S.at[i] = [...q]; }
  if (!S.lit.slice(0, 3).every(Boolean)) { S.lit[FLAME] = false; S.at[FLAME] = null; } S.wet = raw.wet === true || S.lit[FLOWERS]; for (let i = 0; i < N; i++) if (S.lit[i]) S.at[i] = null;
  for (const key of ['lights', 'memories']) {
    if (Array.isArray(raw[key])) S[key] = S[key].map((_, i) => Number(raw[key][i] === 1));
  }
  S.full = allFound(S, VILLAGE);
  S.visits = nat(raw.visits); if (pair(raw.pos)) S.pos = [...raw.pos]; return S;
}
export function homesLit(S) { return S.lit.slice(0, 3).filter(Boolean).length; }
export function lanternLit(S) { return S.lit[FLAME] === true; }
export function createVillage(saved = null) {
  const S = villageState(saved), G = {
    lights: S.lights, memories: S.memories, full: S.full,
    lit: S.lit, wrong: S.wrong, takes: S.takes, spent: S.spent, parts: PARTS.map((p, i) => ({ i, x: S.at[i]?.[0] ?? p.x, z: S.at[i]?.[1] ?? p.z })), carry: -1, busy: 0, lost: 0,
    get wet() { return S.wet; }, get homes() { return homesLit(G); }, get done() { return G.lit[FLAME]; }, get begun() { return G.lights.some(Boolean) || G.memories.some(Boolean) || G.lit.some(Boolean) || S.wet || G.takes.some(Boolean); },
    /** Чи можна цю річ узяти: вогник прокидається, коли світяться всі три хатинки. */
    open: (i) => !G.lit[i] && (i < FLAME || G.homes === 3),
    /** Якою справою зайняті: тим, що несемо, або першою незакінченою; −1 — усе світиться. */
    get next() { return G.carry >= 0 ? G.carry : G.lit[0] && G.lit[1] && G.lit[2] ? (G.done ? -1 : FLAME) : G.lit.findIndex((v) => !v); },
    get thirsty() { return !S.wet && !G.lit[FLOWERS]; },
    /** Куди йти зараз: до речі, до криниці або до обрису. */
    get goal() { const i = G.next; if (i < 0) return null; if (G.carry < 0) return { kind: 'part', i, x: G.parts[i].x, z: G.parts[i].z }; if (i === FLOWERS && G.thirsty) return { kind: 'well', i, x: WELL.x, z: WELL.z }; return { kind: 'slot', i, x: SLOTS[i].x, z: SLOTS[i].z }; },
    /** Що зробить кнопка, якщо натиснути зараз. */
    can(p) {
      if (G.busy > 0) return null; const c = G.carry;
      if (c >= 0) { const s = c === FLAME ? (D(p, SLOTS[FLAME]) < SLOTS[FLAME].reach ? FLAME : -1) : [0, 1, 2].find((i) => !G.lit[i] && D(p, SLOTS[i]) < SLOTS[i].reach) ?? -1; if (s >= 0 && p.grounded) return { kind: 'put', i: c, slot: s }; if (c === FLOWERS && G.thirsty && D(p, WELL) < FIX.well) return { kind: 'fill', i: c }; }
      let best = null; for (const q of G.parts) if (q.i !== c && G.open(q.i) && D(p, q) < FIX.take && (!best || D(p, q) < D(p, best))) best = q; if (best) return { kind: c >= 0 ? 'swap' : 'take', i: best.i };
      return c >= 0 && p.grounded ? { kind: 'drop', i: c } : null;
    },
    /** Виконує дію й повертає подію: take, swap, drop, fill, dry (квіти ще сухі), wrong (не той обрис), lit. */
    act(p) {
      const a = G.can(p); if (!a) return null; G.lost = 0; const leave = (i, spot) => { const q = spot ?? restNear(p.x, p.z, p.yaw) ?? restNear(p.safe?.x, p.safe?.z) ?? [PARTS[i].x, PARTS[i].z]; [G.parts[i].x, G.parts[i].z] = q; };
      if (a.kind === 'take') { G.carry = a.i; G.takes[a.i]++; } else if (a.kind === 'swap') { const q = G.parts[a.i]; leave(G.carry, [q.x, q.z]); G.carry = a.i; G.takes[a.i]++; } else if (a.kind === 'drop') { leave(a.i); G.carry = -1; G.busy = FIX.settle; } else if (a.kind === 'fill') { S.wet = true; G.busy = 1; }
      else if (a.slot !== a.i) { G.wrong[a.i]++; G.busy = FIX.wrong; return { ...a, kind: 'wrong' }; } else if (a.i === FLOWERS && G.thirsty) { G.busy = FIX.wrong; return { ...a, kind: 'dry' }; } else { G.lit[a.i] = true; G.carry = -1; G.busy = FIX.settle; return { ...a, kind: 'lit', homes: G.homes, complete: celebrate() }; }
      return a;
    },
    /** lost — скільки секунд гравець далеко від мети й нічого не робить: після FIX.hint вмикається промінь. */
    step(p, dt) {
      const events = [];
      const collect = (list, flags, kind) => {
        list.forEach((q, i) => {
          if (!flags[i] && D(p, q) < 1.45 && Math.abs(p.y - q.y - 0.3) < 1.4) {
            flags[i] = 1;
            events.push({ kind, i, ...q, complete: celebrate() });
          }
        });
      };
      collect(LIGHTS, G.lights, 'light');
      collect(MEMORIES, G.memories, 'memory');
      G.busy = Math.max(0, G.busy - dt); const g = G.goal; if (!g) { G.lost = 0; return events; } G.spent[g.i] += dt; G.lost = D(p, g) < FIX.near ? 0 : G.lost + dt;
      return events;
    },
    /** Річ у лапках зберігається так, ніби її поклали поруч: після перезавантаження вона чекає там. */
    state(p) {
      const at = G.parts.map((q, i) => (G.lit[i] || !G.open(i) ? null : [q.x, q.z])); if (G.carry >= 0) at[G.carry] = p ? restNear(p.x, p.z) : null;
      return { v: 1, lights: [...G.lights], memories: [...G.memories], full: G.full, lit: [...G.lit], wet: S.wet, at: at.map((q, i) => (q && Math.hypot(q[0] - PARTS[i].x, q[1] - PARTS[i].z) > 0.01 ? q.map((v) => +v.toFixed(2)) : null)), wrong: [...G.wrong], takes: [...G.takes], spent: G.spent.map(Math.round), visits: S.visits, pos: p ? [+p.x.toFixed(2), +p.z.toFixed(2)] : null };
    },
    /** Для дорослого, який спостерігає за грою дитини. */
    report: () => [...HOUSES.map((h) => h.name), 'Великий ліхтар'].map((n, i) => [n + (G.lit[i] ? ' ✓' : ''), Math.round(G.spent[i]), G.wrong[i], G.takes[i]]).concat(
      VILLAGE.extra.map((r) => [`${r.label} ${r.have(G)} / ${r.need}`, '', '', '']),
      G.full ? [['Усе знайдено', '', '', '']] : []),
  };
  function celebrate() {
    if (G.full || !allFound(G, VILLAGE)) return false;
    G.full = true;
    return true;
  }
  return G;
}
