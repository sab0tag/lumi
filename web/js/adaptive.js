// Adaptive Quality Controller: тримає цільову частоту кадрів. Чиста логіка: отримує час кадру, повертає рішення.
// Порядок поступок: спершу роздільність, потім профіль; телефон, що не тягне 60, переходить на рівні 30 к/с.
export const LADDER = { desktop: ['low', 'medium', 'high'], phone: ['mobile'] };
export class Adaptive {
  /** target — бажані к/с, floor — запасні к/с (0 — немає), min — найменша частка роздільності. */
  constructor({ levels, level, target = 60, floor = 30, min = 0.65 }) { this.levels = levels; this.i = Math.max(0, levels.indexOf(level)); this.target = target; this.floor = floor; this.min = min; this.res = 1; this.fps = target; this.reset(); this.trials = 0; this.log = []; }
  reset() { this.a = []; this.t = 0; this.good = 0; }
  get level() { return this.levels[this.i]; }
  state() { return { level: this.level, res: this.res, fps: this.fps }; }
  /** ms — час кадру. Повертає новий стан, якщо щось змінилося, інакше null. */
  push(ms) {
    if (!(ms > 0) || ms > 400) { this.reset(); return null; } // вкладка спала або завантажувалась
    this.a.push(ms); this.t += ms; if (this.t < 1500 || this.a.length < 20) return null;
    const s = this.a.sort((x, y) => x - y), p75 = s[Math.floor(s.length * 0.75)], goal = 1000 / this.fps; this.a = []; this.t = 0;
    if (p75 > goal * 1.18) { this.good = 0; return this.worse(p75); }
    this.good = p75 < goal * 1.06 ? this.good + 1 : 0; return this.good >= 8 && this.trials < 2 ? this.better() : null;
  }
  worse(ms) {
    if (this.res > this.min + 0.01) this.res = Math.max(this.min, +(this.res * Math.max(0.8, Math.min(0.92, Math.sqrt(1000 / this.fps / ms)))).toFixed(2));
    else if (this.i > 0) { this.i--; this.res = 1; } else if (this.floor && this.fps > this.floor) { this.fps = this.floor; this.res = Math.min(1, this.min + 0.2); } else return null;
    return this.done('worse');
  }
  better() { if (this.res >= 1) return null; this.good = 0; this.trials++; this.res = Math.min(1, +(this.res + 0.1).toFixed(2)); return this.done('better'); }
  done(why) { const s = this.state(); this.log.push({ why, ...s }); return s; }
}
