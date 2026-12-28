import { stops, SOLIDS, GATE } from './night-world.js';
import { NIGHT, rows, storyDone } from './mission.js';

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
  return {
    v: 1,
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
      return S.stage > 0;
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
    report: () => rows(S, NIGHT.story).map((r) => [r.label, r.have, r.need]),
  };
}
