import { voices, core, GATE } from './heart-world.js';
import { HEART, rows, storyDone } from './mission.js';

export function heartState(raw) {
  const s = raw?.v === 1 ? raw : {},
    p = s.pos;
  const safe =
    Array.isArray(p) &&
    p.length === 2 &&
    p.every(Number.isFinite) &&
    Math.hypot(...p) < 48 &&
    Math.hypot(p[0], p[1] - GATE.z) > 5;
  return {
    v: 1,
    stage: Number.isInteger(s.stage) && s.stage >= 0 && s.stage <= 7 ? s.stage : 0,
    visits: Number.isSafeInteger(s.visits) && s.visits > 0 ? Math.min(s.visits, 1e6) : 0,
    pos: safe ? [...p] : null,
  };
}
export function createHeart(saved) {
  const S = heartState(saved);
  return {
    S,
    get begun() {
      return S.stage > 0;
    },
    get done() {
      return storyDone(S, HEART);
    },
    get goal() {
      return voices[S.stage] ?? core;
    },
    near(p) {
      return p.grounded && Math.hypot(p.x - this.goal.x, p.z - this.goal.z) < 3;
    },
    sing(p) {
      if (!this.near(p)) return false;
      if (!this.done) S.stage++;
      return true;
    },
    state: (p) => heartState({ ...S, pos: p ? [p.x, p.z] : null }),
    report: () => rows(S, HEART.story).map((r) => [r.label, r.have, r.need]),
  };
}
