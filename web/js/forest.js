// Макет другої мапи: послухай і повтори лапками. Без часу, програшу й штрафів. Чиста логіка, без Three.js.
import { GLADES, stumpAt } from './forest-world.js';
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
export function createForest() {
  const E = GLADES.map((g) => new Echo(g)), F = {
    E, on: -1, doubt: 0, lost: 0, callT: 1.5, time: 0, spent: [0, 0, 0, 0],
    /** Чий голос шукаємо: спершу три галявини, потім Орган; −1 — усе зроблено. */
    get next() { const i = [0, 1, 2].find((k) => E[k].state !== 'done'); return i ?? (E[3].state === 'done' ? -1 : 3); }, get voices() { return [0, 1, 2].filter((k) => E[k].state === 'done').length; }, open: (i) => i < 3 || F.voices === 3,
    /** Події кроку: call — голос кличе здалеку, sing — співає ноту, press — лапа на пеньку. */
    step(p, dt, stumps) {
      const out = [], nx = F.next; if (nx >= 0) { F.time += dt; F.spent[nx] += dt; } let here = false;
      GLADES.forEach((g, i) => { if (!F.open(i)) return; const inside = Math.hypot(p.x - g.x, p.z - g.z) < ECHO.near + (g.organ ? 3 : 0); if (inside) here = true; const e = E[i].step(dt, inside); if (e) out.push({ kind: 'sing', g: i, ...e }); });
      F.lost = here || nx < 0 ? 0 : F.lost + dt; F.callT -= dt; if (nx >= 0 && !here && F.callT <= 0) { F.callT = ECHO.call; out.push({ kind: 'call', g: nx }); }
      const at = stumpAt(p); if (at !== F.on) { F.on = at; if (at >= 0) { const s = stumps[at], e = E[s.g], no = F.open(s.g) && e.wrong(s.k); F.doubt = no ? ECHO.dwell : 0; out.push({ kind: 'press', at, g: s.g, k: s.k, how: F.open(s.g) && !no ? e.press(s.k) : 'free' }); } }
      else if (at >= 0 && F.doubt > 0 && (F.doubt -= dt) <= 0) { const s = stumps[at]; if (E[s.g].press(s.k) === 'miss') out.push({ kind: 'miss', at, g: s.g, k: s.k }); }
      // пробіг по пеньку — бавиться, зупинився — відповідає
      return out;
    },
    /** Для дорослого, який спостерігає за грою дитини. */
    report: () => GLADES.map((g, i) => ({ name: g.name, sec: Math.round(F.spent[i]), misses: E[i].misses, plays: E[i].plays, done: E[i].state === 'done' })),
  }; return F;
}
/** Гучність і бік голосу, що кличе: yaw — куди дивиться камера. */
export function hear(p, yaw, s) { const dx = s.x - p.x, dz = s.z - p.z, d = Math.hypot(dx, dz) || 1, right = (-Math.cos(yaw) * dx + Math.sin(yaw) * dz) / d; return { gain: 0.03 + 0.2 / (1 + (d / 14) ** 2), pan: Math.max(-0.85, Math.min(0.85, right * 0.85)), d }; }
