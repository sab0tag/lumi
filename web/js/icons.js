// Картинки прохань для тих, хто ще не читає: крапля, пір'їнка, ліхтарик. Знайдене зафарбоване, незнайдене — лише контур.
const LOOK = { drop: ['#58b6f5', '#1f6fb0'], feather: ['#a97be8', '#5d389c'], lamp: ['#ffc24a', '#8a5414'] };
const PATH = {
  drop: 'M0 -40C10 -20 27 -4 27 14A27 27 0 0 1 -27 14C-27 -4 -10 -20 0 -40Z',
  feather: 'M-26 40L-15 22C-24 4 -10 -24 27 -40C34 -8 18 22 -9 27Z',
  lamp: 'M-9 -30A9 9 0 0 1 9 -30L9 -24L20 -14L20 26L-20 26L-20 -14L-9 -24ZM-26 26L26 26L26 36L-26 36Z',
};
const INNER = { drop: 'M-14 14A14 14 0 0 0 0 28', feather: 'M-15 22C-4 4 6 -10 18 -26', lamp: 'M0 -4C9 6 8 16 0 16C-8 16 -9 6 0 -4Z' };
/** Три картинки в рядок усередині w × h; got — номери знайдених. */
export function drawIcons(g, w, h, kind, got, empty = '#a79cc9') {
  const s = Math.min(w / 3, h) / 100, [fill, line] = LOOK[kind];
  for (let k = 0; k < 3; k++) { const on = got.includes(k), p = new Path2D(PATH[kind]); g.save(); g.translate(w * (k + 0.5) / 3, h / 2); g.scale(s, s); g.lineJoin = g.lineCap = 'round'; g.lineWidth = 7; if (on) { g.fillStyle = fill; g.fill(p); } g.strokeStyle = on ? line : empty; g.setLineDash(on ? [] : [11, 11]); g.stroke(p); if (on) { g.lineWidth = 5; g.strokeStyle = '#fff'; g.stroke(new Path2D(INNER[kind])); } g.restore(); }
}
/** Біла хмаринка думки з картинками. */
export function drawBubble(g, w, h, kind, got) {
  g.clearRect(0, 0, w, h); const b = h * 0.8, r = b * 0.42; g.fillStyle = '#fffaf0'; g.beginPath(); g.roundRect(4, 4, w - 8, b - 4, r); g.fill(); g.beginPath(); g.moveTo(w / 2 - h * 0.12, b - 3); g.lineTo(w / 2, h - 4); g.lineTo(w / 2 + h * 0.12, b - 3); g.fill();
  g.save(); g.translate(w * 0.05, b * 0.09); drawIcons(g, w * 0.9, b * 0.86, kind, got); g.restore();
}
