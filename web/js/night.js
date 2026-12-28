import { STARS, MEMORIES, stops, SOLIDS, GATE } from './night-world.js';
import { NIGHT, allFound, rows, storyDone } from './mission.js';

export function nightState(raw) {
  const s = raw?.v === 1 ? raw : {},
    p = s.pos;
  const safe =
    Array.isArray(p) &&
    p.length === 2 &&
    p.every(Number.isFinite) &&
    Math.hypot(...p) < 54 &&
    Math.hypot(p[0] - GATE.x, p[1] - GATE.z) > 4 &&
    SOLIDS.every((o) => Math.hypot(p[0] - o.x, p[1] - o.z) > o.r + 0.6);
  const flags = (list, raw) => list.map((_, i) => Number(Array.isArray(raw) && raw[i] === 1));
  return {
    v: 1,
    stars: flags(STARS, s.stars),
    memories: flags(MEMORIES, s.memories),
    stage: Number.isInteger(s.stage) && s.stage >= 0 && s.stage <= stops.length ? s.stage : 0,
    visits: Number.isSafeInteger(s.visits) && s.visits > 0 ? Math.min(1e6, s.visits) : 0,
    pos: safe ? [...p] : null,
  };
}

export function createNight(saved) {
  const S = nightState(saved);
  return {
    S,
    get begun() {
      return S.stage > 0 || S.stars.some(Boolean) || S.memories.some(Boolean);
    },
    get full() {
      return allFound(S, NIGHT);
    },
    collect(p) {
      if (!p.grounded) return;
      for (const [key, list] of [['stars', STARS], ['memories', MEMORIES]]) {
        const i = list.findIndex((q, i) => !S[key][i] && Math.hypot(p.x - q.x, p.z - q.z) < 1.8);
        if (i < 0) continue;
        S[key][i] = 1;
        return { item: list[i], count: S[key].filter(Boolean).length, total: list.length };
      }
    },
    get done() {
      return storyDone(S, NIGHT);
    },
    get goal() {
      return stops[S.stage];
    },
    near(p) {
      const g = this.goal;
      return !!g && p.grounded && Math.hypot(p.x - g.x, p.z - g.z) < 3.5;
    },
    advance(p, action) {
      if (!this.near(p) || action !== S.stage >= 3) return false;
      S.stage++;
      return true;
    },
    state: (p) => nightState({ ...S, pos: p ? [p.x, p.z] : null }),
    report() {
      const table = rows(S, [...NIGHT.story, ...NIGHT.extra]).map((r) => [r.label, r.have, r.need]);
      if (this.full) table.push(['Усе знайдено ✓', '', '']);
      return table;
    },
  };
}
