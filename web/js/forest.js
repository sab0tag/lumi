// Макет другої мапи: послухай і повтори лапками. Без часу, програшу й штрафів. Чиста логіка, без Three.js.
import { GLADES, stumpAt, BELLS, MEMORIES } from './forest-world.js';
export const ECHO = { near: 9.5, beat: 0.62, lead: 0.7, again: 9, retry: 1.2, help: 2, call: 4.2, hint: 30, dwell: 0.35 };
/** Одна пісня. step — події «заспівай ноту», press — лапа стала на пеньок. */
export class Echo {
  constructor({ song, blind }) { this.song = song; this.blind = blind; this.k = 0; this.state = 'idle'; this.t = 0; this.i = 0; this.misses = 0; this.plays = 0; }
  get lit() { return !this.blind || this.misses >= ECHO.help; }
  sing(wait) { this.state = 'sing'; this.i = 0; this.t = -wait; this.plays++; }
  step(dt, inside) {
    if (this.state === 'done') return null; if (!inside) { this.state = 'idle'; return null; } if (this.state === 'idle') this.sing(ECHO.lead); this.t += dt;
    if (this.state === 'sing') { if (this.t < this.i * ECHO.beat) return null; if (this.i < this.song.length) return { note: this.song[this.i++], lit: this.lit }; this.state = 'wait'; this.t = 0; } else if (this.t > ECHO.again) this.sing(0); return null;
  }
  wrong(n) { return this.state === 'wait' && n !== this.song[this.k] && n !== this.song[this.k - 1]; }
  /** ok — далі, done — пісню повернуто, miss — інша нота, free — гравець бавиться, поки йому співають. */
  press(n) {
    if (this.state === 'done') return 'free'; if (n === this.song[this.k]) { this.k++; if (this.k === this.song.length) { this.state = 'done'; return 'done'; } this.state = 'wait'; this.t = 0; return 'ok'; }
    if (!this.wrong(n)) return 'free'; this.misses++; this.sing(ECHO.retry); return 'miss';
  }
}
const nat = (v, max) => (Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0), full = (S, i) => S.k[i] === GLADES[i].song.length;
/** Безпечний стан лісу з будь-чого прочитаного: k — скільки нот кожної пісні вже повернуто. */
export function forestState(raw) {
  const flags = (list, key) => list.map((_, i) => raw?.v === 1 && Array.isArray(raw[key]) && raw[key][i] === 1 ? 1 : 0);
  const S = { v: 1, bells: flags(BELLS, 'bells'), memories: flags(MEMORIES, 'memories'), k: [0, 0, 0, 0], misses: [0, 0, 0, 0], plays: [0, 0, 0, 0], spent: [0, 0, 0, 0], visits: 0, pos: null }; if (!raw || typeof raw !== 'object' || raw.v !== 1) return S;
  GLADES.forEach((g, i) => { S.k[i] = nat(raw.k?.[i], g.song.length); for (const n of ['misses', 'plays', 'spent']) S[n][i] = nat(raw[n]?.[i], 1e6); }); if (![0, 1, 2].every((i) => full(S, i))) S.k[3] = 0;
  S.visits = nat(raw.visits, 1e6); if (Array.isArray(raw.pos) && raw.pos.length === 2 && raw.pos.every(Number.isFinite)) S.pos = [...raw.pos]; return S;
}
export const voicesHome = (S) => [0, 1, 2].filter((i) => full(S, i)).length, organDone = (S) => full(S, 3);
export function createForest(saved = null) {
  const S0 = forestState(saved), E = GLADES.map((g, i) => { const e = new Echo(g); e.k = S0.k[i]; e.misses = S0.misses[i]; e.plays = S0.plays[i]; if (full(S0, i)) e.state = 'done'; return e; }), F = {
    bells: S0.bells, memories: S0.memories,
    get full() { return F.done && F.bells.every(Boolean) && F.memories.every(Boolean); },
    E, on: -1, doubt: 0, lost: 0, callT: 1.5, time: 0, spent: [...S0.spent], state: (p) => ({ v: 1, bells: [...F.bells], memories: [...F.memories], k: E.map((e) => e.k), misses: E.map((e) => e.misses), plays: E.map((e) => e.plays), spent: F.spent.map(Math.round), visits: S0.visits, pos: p ? [+p.x.toFixed(2), +p.z.toFixed(2)] : null }),
    get active() { return E.findIndex((e) => e.state === 'sing' || e.state === 'wait'); },
    /** Чий голос шукаємо: спершу три галявини, потім Орган; −1 — усе зроблено. */
    get next() { const i = [0, 1, 2].find((k) => E[k].state !== 'done'); return i ?? (E[3].state === 'done' ? -1 : 3); }, get voices() { return [0, 1, 2].filter((k) => E[k].state === 'done').length; }, open: (i) => i < 3 || F.voices === 3,
    /** Події кроку: call — голос кличе здалеку, sing — співає ноту, press — лапа на пеньку. */
    step(p, dt, stumps) {
      const out = [], nx = F.next; let here = false;
      GLADES.forEach((g, i) => { if (!F.open(i)) return; const inside = Math.hypot(p.x - g.x, p.z - g.z) < ECHO.near + (g.organ ? 3 : 0); if (inside) here = true; const e = E[i].step(dt, inside); if (e) out.push({ kind: 'sing', g: i, ...e }); });
      // Можна піти до іншого друга, ніж той, хто кличе зі стежки.
      if (nx >= 0) {
        F.time += dt;
        const active = F.active;
        F.spent[active >= 0 ? active : nx] += dt;
      }
      F.lost = here || nx < 0 ? 0 : F.lost + dt; F.callT -= dt; if (nx >= 0 && !here && F.callT <= 0) { F.callT = ECHO.call; out.push({ kind: 'call', g: nx }); }
      const at = stumpAt(p); if (at !== F.on) { F.on = at; if (at >= 0) { const s = stumps[at], e = E[s.g], no = F.open(s.g) && e.wrong(s.k); F.doubt = no ? ECHO.dwell : 0; out.push({ kind: 'press', at, g: s.g, k: s.k, how: F.open(s.g) && !no ? e.press(s.k) : 'free' }); } }
      else if (at >= 0 && F.doubt > 0 && (F.doubt -= dt) <= 0) { const s = stumps[at]; if (E[s.g].press(s.k) === 'miss') out.push({ kind: 'miss', at, g: s.g, k: s.k }); }
      // пробіг по пеньку — бавиться, зупинився — відповідає
      if (p.grounded) {
        collect(p, BELLS, F.bells, 'bell', out);
        collect(p, MEMORIES, F.memories, 'memory', out);
      }
      return out;
    },
    get done() { return F.next < 0; }, get begun() { return E.some((e) => e.k) || F.bells.some(Boolean) || F.memories.some(Boolean); },
    /** Для дорослого, який спостерігає за грою дитини. */
    report: () => GLADES.map((g, i) => [g.name + (E[i].state === 'done' ? ' ✓' : ''), Math.round(F.spent[i]), E[i].misses, E[i].plays]),
  }; return F;
}
export { hear } from './hear.js';

function collect(p, list, flags, kind, out) {
  for (let i = 0; i < list.length; i++) {
    const q = list[i];
    if (!flags[i] && Math.abs(p.y - q.y) <= 1.4 && Math.hypot(p.x - q.x, p.z - q.z) <= 1.5) {
      flags[i] = 1;
      out.push({ kind, i, ...q });
    }
  }
}
