// Resonance: дует на 8 долей. Дух веде свої ноти, гравець заповнює свої. Помилки не караються:
// влучені долі лишаються, фраза повторюється, доки не зазвучить повністю. Без Three.js.
import { DUET as C } from './config.js';

// Кожна доля: null | [нота 0..2, 's' (дух) | 'p' (гравець)]
const parse = (s) => s.trim().split(/\s+/).map((c) => (c === '.' ? null : [+c[1] - 1, c[0]]));
export const SONGS = {
  water: { notes: [62, 66, 69], beats: parse('s1 . p1 . s2 . p2 .') },
  wind: { notes: [64, 69, 71], beats: parse('s1 s2 p3 . s2 s1 p2 p1') },
  star: { notes: [66, 71, 74], beats: parse('s1 p1 s2 p2 s3 p3 s2 p1') },
  tree: { notes: [62, 69, 74], beats: parse('p1 s2 p2 s3 p3 s2 p2 p1') },
};
export class Duet {
  constructor(id, t) {
    this.id = id; this.song = SONGS[id]; this.spb = 60 / C.bpm; this.t0 = t + 0.9; this.k = -1; this.done = false;
    this.filled = this.song.beats.map((b) => !b || b[1] === 's'); this.last = null;
  }
  pos(t) { return (t - this.t0) / this.spb; }
  loop(t) { return Math.floor((this.pos(t) + 0.5) / C.beats); }
  get left() { return this.filled.filter((f) => !f).length; }
  assist(t) { return this.loop(t) > C.assistAfter; }
  /** Події, що настали до часу t: ноти духа та вже заповнені долі. */
  update(t) {
    const out = [], now = Math.floor(this.pos(t));
    while (this.k < now) {
      this.k++; if (this.k < 0) continue;
      const i = this.k % C.beats, b = this.song.beats[i];
      if (b && (this.k < C.beats || this.filled[i]) && this.last !== this.k) out.push({ i, note: b[0], midi: this.song.notes[b[0]], who: b[1] });
    }
    return out;
  }
  /** Гравець зіграв ноту. */
  hit(note, t) {
    const p = this.pos(t), k = Math.round(p), i = ((k % C.beats) + C.beats) % C.beats, b = this.song.beats[i], help = this.assist(t);
    if (k < C.beats) return { ok: false, why: 'listen' };
    if (!b || b[1] !== 'p' || Math.abs(p - k) * this.spb > (help ? C.assistWindow : C.window)) return { ok: false, why: 'time' };
    if (b[0] !== note && !help) return { ok: false, why: 'note', i };
    this.last = k; const fresh = !this.filled[i]; this.filled[i] = true;
    if (this.left === 0) this.done = true;
    return { ok: true, i, fresh, done: this.done };
  }
}
