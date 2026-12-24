// Увесь звук синтезується: дзвіночки, пад, вітер. Що більше світу прокинулося, то повніша музика.
let ac, master, rev, wind, pad, melody = 0, next = 0, chord = 0, chordAt = 0, muted = false;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const CH = [[38, 57, 62, 66, 69], [35, 54, 59, 62, 69], [43, 55, 59, 62, 66], [45, 57, 61, 64, 71]], PENTA = [62, 64, 66, 69, 71, 74, 76, 78, 81];
export function start(m) {
  if (ac) { ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ac = new AC(); muted = m; master = ac.createGain(); master.gain.value = m ? 0 : 0.75; const cp = ac.createDynamicsCompressor(); master.connect(cp).connect(ac.destination);
  rev = ac.createConvolver(); const n = ac.sampleRate * 3.2, b = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; } rev.buffer = b; const rg = ac.createGain(); rg.gain.value = 0.5; rev.connect(rg).connect(master);
  const nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const ns = ac.createBufferSource(); ns.buffer = nb; ns.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.6; wind = ac.createGain(); wind.gain.value = 0.02; ns.connect(f).connect(wind).connect(master); ns.start(); wind.f = f;
  pad = ac.createGain(); pad.gain.value = 0.5; pad.connect(master); pad.connect(rev);
}
export function mute(m) { muted = m; if (ac) master.gain.setTargetAtTime(m ? 0 : 0.75, ac.currentTime, 0.05); }
export const pause = (p) => { if (ac) p ? ac.suspend() : ac.resume(); };
function tone(f, t, { type = 'sine', a = 0.005, d = 1.6, g = 0.2, to = null, wet = 0.6, cut = 0 }) {
  if (!ac || muted) return; const o = ac.createOscillator(), e = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d * 0.7);
  e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(0.0001, t + a + d); let k = o; if (cut) { const l = ac.createBiquadFilter(); l.frequency.value = cut; o.connect(l); k = l; } k.connect(e); e.connect(master); if (wet) { const w = ac.createGain(); w.gain.value = wet; e.connect(w).connect(rev); } o.start(t); o.stop(t + a + d + 0.05);
}
export function bell(m, g = 0.2, delay = 0, d = 2) { if (!ac) return; const t = ac.currentTime + delay, f = hz(m); tone(f, t, { g, d }); tone(f * 2.003, t, { g: g * 0.35, d: d * 0.6 }); tone(f * 5.4, t, { g: g * 0.07, d: 0.25 }); }
export const spirit = (m) => { if (!ac) return; const t = ac.currentTime; tone(hz(m), t, { type: 'triangle', a: 0.04, d: 1.1, g: 0.17, wet: 1 }); tone(hz(m + 12), t, { a: 0.06, d: 0.9, g: 0.05, wet: 1 }); };
export const miss = (m) => { if (ac) tone(hz(m - 12), ac.currentTime, { g: 0.09, d: 0.35, wet: 0.3 }); };
export const sfx = {
  jump: () => ac && tone(300, ac.currentTime, { to: 520, d: 0.16, g: 0.06, wet: 0.2 }),
  flap: () => { if (!ac) return; tone(180, ac.currentTime, { type: 'triangle', to: 420, d: 0.35, g: 0.12 }); bell(86, 0.03, 0.03, 0.6); },
  land: () => ac && tone(150, ac.currentTime, { to: 70, d: 0.14, g: 0.14, wet: 0.1 }),
  splash: () => ac && tone(500, ac.currentTime, { to: 160, d: 0.25, g: 0.09 }),
  bounce: () => { bell(69, 0.12); bell(76, 0.12, 0.07); bell(81, 0.12, 0.14); },
  orb: (i) => { bell(PENTA[4 + (i % 5)], 0.12); bell(PENTA[4 + (i % 5)] + 12, 0.05, 0.08); },
  memory: () => [62, 69, 74, 78, 81].forEach((m, i) => bell(m, 0.14, i * 0.16, 3)),
  chirp: () => { if (!ac) return; const t = ac.currentTime; tone(900, t, { to: 1500, d: 0.12, g: 0.06 }); tone(1200, t + 0.13, { to: 1900, d: 0.14, g: 0.06 }); },
  caught: () => [81, 76, 74, 69, 66].forEach((m, i) => bell(m, 0.08, i * 0.07)),
  bloom: (notes) => { [...notes.map((n) => n - 12), ...notes, ...notes.map((n) => n + 12)].forEach((m, i) => bell(m, 0.15, 0.25 + i * 0.13, 4)); if (ac) tone(hz(38), ac.currentTime, { a: 0.6, d: 5, g: 0.3 }); },
};
/** Щокадру: vitality 0..1 — скільки світу прокинулося. */
export function tick(vitality, speed, quiet) {
  if (!ac || ac.state !== 'running') return; const t = ac.currentTime;
  wind.gain.setTargetAtTime(0.012 + speed * 0.12, t, 0.2); wind.f.frequency.setTargetAtTime(320 + speed * 700, t, 0.2); pad.gain.setTargetAtTime(quiet ? 0.16 : 0.5, t, 0.5);
  if (t > chordAt) { const c = CH[chord++ % CH.length], len = 9; chordAt = t + len - 1.2; if (!muted) c.slice(0, 2 + Math.round(vitality * 3)).forEach((m, i) => { for (const de of [-4, 5]) { const o = ac.createOscillator(), e = ac.createGain(), l = ac.createBiquadFilter(); o.type = i ? 'triangle' : 'sine'; o.frequency.value = hz(m); o.detune.value = de; l.frequency.value = 500 + vitality * 900; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(i ? 0.035 : 0.09, t + 3); e.gain.linearRampToValueAtTime(0, t + len); o.connect(l).connect(e).connect(pad); o.start(t); o.stop(t + len + 0.1); } }); }
  if (t > next) { next = t + (0.45 + Math.random() * 1.4) * (2.4 - vitality * 1.5); if (!quiet && Math.random() < 0.72) { melody = Math.max(0, Math.min(8, melody + (Math.random() * 5 | 0) - 2)); bell(PENTA[melody], 0.045 + vitality * 0.03, 0, 2.6); } }
}
