// Увесь звук синтезується: дзвіночки, пад, вітер. Що більше світу прокинулося, то повніша музика.
let ac, master, rev, wind, pad, cape, stream, noiseB, birdAt = 0, melody = 0, next = 0, chord = 0, chordAt = 0, muted = false;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const CH = [[38, 57, 62, 66, 69], [35, 54, 59, 62, 69], [43, 55, 59, 62, 66], [45, 57, 61, 64, 71]], PENTA = [62, 64, 66, 69, 71, 74, 76, 78, 81];
// ---------- запуск і відновлення ----------
// iOS вмикає звук лише з дотику, глушить Web Audio в беззвучному режимі, а після згортання може лишити контекст «interrupted»
// або «running» без руху часу. Тому кожен дотик перевіряє звук, а якщо resume() не допоміг, наступний дотик збирає контекст заново.
let want = false, bad = false, builds = 0, gestures = 0, checking = 0, tap = null, silent = null, tell = () => {}; const log = [], t0 = performance.now();
const note = (s) => { log.push(`${((performance.now() - t0) / 1000).toFixed(1)} с  ${s}`); if (log.length > 40) log.shift(); tell(); };
const live = () => ac?.state === 'running' && !muted;
/** Беззвучний перемикач глушить Web Audio. Категорія playback мала б грати й з ним, але на iPhone у Chrome її не вистачило (перевірено на телефоні), тому поруч завжди крутиться тихий <audio>. */
function session() {
  try { if (navigator.audioSession) { navigator.audioSession.type = 'playback'; } } catch (e) { note('audioSession: ' + e.message); }
  if (!silent && /iPhone|iPad|iPod/.test(navigator.userAgent)) { const n = 8000, b = new Uint8Array(44 + n).fill(128), v = new DataView(b.buffer), w = (o, q) => [...q].forEach((c, k) => { b[o + k] = c.charCodeAt(0); }); w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true); silent = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))); silent.loop = true; silent.setAttribute('playsinline', ''); silent.disableRemotePlayback = true; }
}
const hush = () => { if (silent?.paused && want && !document.hidden) silent.play().then(() => { if (!want || document.hidden) silent.pause(); }).catch((e) => { if (e.name !== 'AbortError') note('тихий <audio>: ' + e.message); }); };
function drop() { const old = ac; ac = null; bad = false; if (old) { old.onstatechange = null; old.close().catch(() => {}); } }
/** gesture — виклик зсередини дотику чи клавіші; лише тоді iOS дозволяє почати звук. */
function wake(why, gesture = false) {
  if (!want || document.hidden) return; if (gesture && bad) { note('контекст завис, збираю новий'); drop(); } if (!ac) build(); if (!ac) return;
  if (gesture) { hush(); try { const o = ac.createBufferSource(); o.buffer = ac.createBuffer(1, 1, ac.sampleRate); o.connect(ac.destination); o.start(); } catch (e) { note('розблокування: ' + e.message); } }
  if (ac.state !== 'running') { note(`resume: ${why}, стан ${ac.state}`); ac.resume().catch((e) => note('resume відхилено: ' + e.message)); } verify(gesture);
}
/** Стану «running» не віримо: дивимось, чи справді йде час контексту. */
function verify(gesture) {
  if (checking) return; const c = ac, from = c.currentTime; checking = setTimeout(() => {
    checking = 0; if (c !== ac || !want || document.hidden) return; if (c.currentTime > from) { if (bad) note('звук відновився'); bad = false; tell(); return; }
    note(`час контексту стоїть, стан ${c.state}`); if (gesture || c.state === 'running') bad = true; tell();
    if (c.state === 'running') c.suspend().then(() => new Promise((r) => setTimeout(r, 200))).then(() => { if (c === ac && want) return c.resume(); }).then(() => { if (c === ac && want) verify(false); }).catch((e) => note('перезапуск: ' + e.message));
  }, 1000);
}
function listen() {
  if (tap) return; tap = (e) => { gestures++; hush(); if (want && (bad || ac?.state !== 'running')) wake(e.type, true); };
  for (const n of ['touchend', 'pointerup', 'click', 'keydown']) addEventListener(n, tap, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => note(document.hidden ? 'сторінку сховано' : 'сторінка знову на екрані')); addEventListener('pageshow', (e) => { if (e.persisted) wake('pageshow'); }); addEventListener('focus', () => wake('focus'));
}
/** Стан для кнопки «Увімкнути звук»: off — звук не потрібен, wait — потрібен дотик, on — грає. */
export const status = () => (!want ? 'off' : ac?.state === 'running' && !bad ? 'on' : 'wait');
export const onChange = (f) => { tell = f; };
export const unlock = () => { gestures++; wake('кнопка', true); };
export const rebuild = () => { want = true; drop(); wake('перезбирання', true); };
export const isMuted = () => muted;
/** Усе, що треба знати про звук на чужому пристрої. peak — найгучніший відлік на виході: 0 означає, що гра мовчить сама, а не пристрій. */
export function diagnostics() { let peak = 0; if (meter) { const a = new Float32Array(meter.fftSize); meter.getFloatTimeDomainData(a); for (const v of a) peak = Math.max(peak, Math.abs(v)); } return { state: ac?.state ?? 'немає', wanted: want, status: status(), muted, time: ac ? +ac.currentTime.toFixed(2) : null, peak: +peak.toFixed(4), rate: ac?.sampleRate ?? null, latency: ac?.baseLatency ?? null, builds, gestures, session: navigator.audioSession ? navigator.audioSession.type : 'API немає', sessionState: navigator.audioSession?.state ?? null, fallback: silent ? (silent.paused ? 'на паузі' : 'грає') : 'не потрібен', activated: navigator.userActivation?.hasBeenActive ?? null, visible: !document.hidden, secure: isSecureContext, assets: 'файлів немає: звук синтезується', log: [...log] }; }
let meter = null;
export function start(m) { want = true; muted = m; listen(); wake('старт', navigator.userActivation?.isActive ?? false); }
function build() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) { note('браузер не має AudioContext'); return; } session();
  try { ac = new AC(); } catch (e) { note('AudioContext: ' + e.message); return; } builds++; birdAt = next = chordAt = 0; const c = ac; ac.onstatechange = () => { if (c !== ac) return; note('стан ' + c.state); if (c.state === 'running' && bad) verify(false); };
  master = ac.createGain(); master.gain.value = loud(); const cp = ac.createDynamicsCompressor(); master.connect(cp).connect(ac.destination); meter = ac.createAnalyser(); meter.fftSize = 2048; cp.connect(meter);
  rev = ac.createConvolver(); const n = ac.sampleRate * 3.2, b = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; } rev.buffer = b; const rg = ac.createGain(); rg.gain.value = 0.5; rev.connect(rg).connect(master);
  const nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const ns = ac.createBufferSource(); ns.buffer = nb; ns.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.6; wind = ac.createGain(); wind.gain.value = 0.02; ns.connect(f).connect(wind).connect(master); ns.start(); wind.f = f; noiseB = nb;
  const loop = (type, freq, q, rate) => { const o = ac.createBufferSource(), l = ac.createBiquadFilter(), e = ac.createGain(); o.buffer = nb; o.loop = true; o.playbackRate.value = rate; l.type = type; l.frequency.value = freq; l.Q.value = q; e.gain.value = 0; o.connect(l).connect(e).connect(master); o.start(); e.f = l; return e; }; cape = loop('bandpass', 180, 1.2, 0.6); stream = loop('bandpass', 900, 0.5, 0.45);
  pad = ac.createGain(); pad.gain.value = 0.5; pad.connect(master); pad.connect(rev);
}
let quiet = false; const loud = () => (muted ? 0 : quiet ? 0.3 : 0.75);
export function mute(m) { muted = m; if (ac) master.gain.setTargetAtTime(loud(), ac.currentTime, 0.05); }
const CLIP_SLACK = 1500; // мс понад довжину запису
/** Записана репліка: повз загальну гучність, бо музика в цей час відступає. Повертає, як її спинити. */
export function clip(url, began, ended) {
  let src = null, off = false, watch = 0; const halt = () => { off = true; clearInterval(watch); try { src?.stop(); } catch { /* уже скінчилася */ } }, over = () => { if (!off) { halt(); ended(); } };
  fetch(url).then((r) => { if (!r.ok) throw Error(`${r.status}`); return r.arrayBuffer(); }).then((b) => ac.decodeAudioData(b)).then((b) => {
    if (off) return; const c = ac, from = c.currentTime; let since = 0; src = c.createBufferSource(); src.buffer = b; src.connect(c.destination); src.onended = over; src.start();
    // Контекст може зависнути або його зберуть заново, і тоді onended не прийде. Почалася — коли пішов час; не скінчилася вчасно — відпускаємо.
    watch = setInterval(() => { if (c !== ac) return over(); if (!since) { if (c.currentTime > from) { since = performance.now(); began(); } } else if (performance.now() - since > b.duration * 1000 + CLIP_SLACK) { note('репліка зависла'); over(); } }, 60);
  }).catch((e) => { note('репліка: ' + e.message); over(); });
  return halt;
}
/** Поки хтось говорить, музика й вітер відступають. */
export function duck(on) { if (on === quiet) return; quiet = on; if (ac) master.gain.setTargetAtTime(loud(), ac.currentTime, on ? 0.12 : 0.5); }
export const pause = (p) => { if (!tap) return; want = !p; if (p) { silent?.pause(); ac?.suspend().catch(() => {}); tell(); } else wake('продовження', navigator.userActivation?.isActive ?? false); };
let side = null;
/** Усе, що зазвучить усередині play, чути з одного боку: pan від −1 (ліворуч) до 1. */
export function from(pan, play) { if (!ac?.createStereoPanner) return play(); side = ac.createStereoPanner(); side.pan.value = pan; side.connect(master); try { play(); } finally { side = null; } }
function tone(f, t, { type = 'sine', a = 0.005, d = 1.6, g = 0.2, to = null, wet = 0.6, cut = 0 }) {
  if (!live()) return; const o = ac.createOscillator(), e = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d * 0.7);
  e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(0.0001, t + a + d); let k = o; if (cut) { const l = ac.createBiquadFilter(); l.frequency.value = cut; o.connect(l); k = l; } k.connect(e); e.connect(side ?? master); if (wet) { const w = ac.createGain(); w.gain.value = wet; e.connect(w).connect(rev); } o.start(t); o.stop(t + a + d + 0.05);
}
export function bell(m, g = 0.2, delay = 0, d = 2) { if (!ac) return; const t = ac.currentTime + delay, f = hz(m); tone(f, t, { g, d }); tone(f * 2.003, t, { g: g * 0.35, d: d * 0.6 }); tone(f * 5.4, t, { g: g * 0.07, d: 0.25 }); }
export const spirit = (m) => { if (!ac) return; const t = ac.currentTime; tone(hz(m), t, { type: 'triangle', a: 0.04, d: 1.1, g: 0.17, wet: 1 }); tone(hz(m + 12), t, { a: 0.06, d: 0.9, g: 0.05, wet: 1 }); };
export const miss = (m) => { if (ac) tone(hz(m - 12), ac.currentTime, { g: 0.09, d: 0.35, wet: 0.3 }); };
/** Короткий шум: кроки, шурхіт, сплески. */
function puff(freq, d, g, { type = 'bandpass', q = 0.8, to = 0, wet = 0.15, rate = 1 } = {}) {
  if (!live()) return; const t = ac.currentTime, o = ac.createBufferSource(), l = ac.createBiquadFilter(), e = ac.createGain(); o.buffer = noiseB; o.playbackRate.value = rate * (0.9 + Math.random() * 0.2); l.type = type; l.frequency.setValueAtTime(freq, t); if (to) l.frequency.exponentialRampToValueAtTime(to, t + d); l.Q.value = q; e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(g, t + 0.008); e.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(l).connect(e).connect(master); if (wet) { const w = ac.createGain(); w.gain.value = wet; e.connect(w).connect(rev); } o.start(t, Math.random() * 1.5); o.stop(t + d + 0.02);
}
const STEP = { grass: [1900, 0.09, 0.045], path: [520, 0.08, 0.075], sand: [1100, 0.12, 0.05], rock: [2600, 0.045, 0.06], water: [700, 0.2, 0.06], cap: [300, 0.12, 0.06] };
export function step(surf, k = 1) { const [f, d, g] = STEP[surf] ?? STEP.grass; puff(f, d, g * k); if (ac && surf !== 'water' && surf !== 'grass') tone(surf === 'rock' ? 240 : 120, ac.currentTime, { to: 70, d: 0.06, g: 0.04 * k, wet: 0.05 }); }
export const landing = (surf, v) => { const k = Math.min(1.6, v / 9); if (!ac) return; tone(140, ac.currentTime, { to: 55, d: 0.16, g: 0.13 * k, wet: 0.1 }); step(surf, 1.8 * k); };
export const rustle = (k) => puff(2600, 0.22, 0.05 * k, { q: 0.5, to: 1500 });
export const sfx = {
  jump: () => { if (!ac) return; tone(300, ac.currentTime, { to: 520, d: 0.16, g: 0.045, wet: 0.2 }); puff(700, 0.2, 0.05, { to: 1600 }); },
  flap: () => { if (!ac) return; puff(260, 0.38, 0.22, { to: 900, q: 0.6 }); tone(180, ac.currentTime, { type: 'triangle', to: 420, d: 0.35, g: 0.12 }); bell(86, 0.03, 0.03, 0.6); },
  splash: () => { if (!ac) return; tone(500, ac.currentTime, { to: 160, d: 0.25, g: 0.07 }); puff(1500, 0.5, 0.2, { to: 500, q: 0.4 }); },
  bounce: () => { if (ac) tone(130, ac.currentTime, { type: 'triangle', to: 330, d: 0.28, g: 0.16 }); bell(69, 0.12); bell(76, 0.12, 0.07); bell(81, 0.12, 0.14); },
  orb: (i) => { bell(PENTA[4 + (i % 5)], 0.12); bell(PENTA[4 + (i % 5)] + 12, 0.05, 0.08); },
  memory: () => [62, 69, 74, 78, 81].forEach((m, i) => bell(m, 0.14, i * 0.16, 3)),
  chirp: () => { if (!ac) return; const t = ac.currentTime; tone(900, t, { to: 1500, d: 0.12, g: 0.06 }); tone(1200, t + 0.13, { to: 1900, d: 0.14, g: 0.06 }); },
  hoot: () => { if (!ac) return; const t = ac.currentTime; for (const [d, f, l] of [[0, 430, 0.16], [0.24, 400, 0.36]]) tone(f, t + d, { to: f * 0.86, a: 0.04, d: l, g: 0.1, wet: 0.35 }); },
  babble: (m) => { if (!ac) return; const f = hz(m + ((Math.random() * 5) | 0) - 2); tone(f, ac.currentTime, { type: 'triangle', to: f * (0.88 + Math.random() * 0.26), a: 0.012, d: 0.11, g: 0.055, wet: 0.2 }); },
  caught: () => [81, 76, 74, 69, 66].forEach((m, i) => bell(m, 0.08, i * 0.07)),
  bloom: (notes) => { [...notes.map((n) => n - 12), ...notes, ...notes.map((n) => n + 12)].forEach((m, i) => bell(m, 0.15, 0.25 + i * 0.13, 4)); if (ac) tone(hz(38), ac.currentTime, { a: 0.6, d: 5, g: 0.3 }); },
};
/** Щокадру: vitality 0..1 — скільки світу прокинулося; fly — швидкість у польоті 0..1; water — близькість озера. */
export function tick(vitality, speed, quiet, fly = 0, water = 0) {
  if (!ac || ac.state !== 'running') return; const t = ac.currentTime;
  wind.gain.setTargetAtTime(0.012 + speed * 0.12, t, 0.2); wind.f.frequency.setTargetAtTime(320 + speed * 700, t, 0.2); cape.gain.setTargetAtTime(fly * 0.16 * (0.7 + 0.3 * Math.sin(t * 9)), t, 0.06); cape.f.frequency.setTargetAtTime(150 + fly * 260, t, 0.1); stream.gain.setTargetAtTime(water * 0.022, t, 0.4);
  if (t > birdAt) { birdAt = t + 2.5 + Math.random() * 6 / Math.max(0.3, vitality); if (vitality > 0.4 && !quiet) { const f = 2100 + Math.random() * 1500, n = 2 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++) tone(f * (1 + (i % 2) * 0.12), t + i * 0.13, { to: f * 1.25, d: 0.07, g: 0.012 * vitality, wet: 1 }); } }
  pad.gain.setTargetAtTime(quiet ? 0.16 : 0.5, t, 0.5);
  if (t > chordAt) { const c = CH[chord++ % CH.length], len = 9; chordAt = t + len - 1.2; if (!muted) c.slice(0, 2 + Math.round(vitality * 3)).forEach((m, i) => { for (const de of [-4, 5]) { const o = ac.createOscillator(), e = ac.createGain(), l = ac.createBiquadFilter(); o.type = i ? 'triangle' : 'sine'; o.frequency.value = hz(m); o.detune.value = de; l.frequency.value = 500 + vitality * 900; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(i ? 0.035 : 0.09, t + 3); e.gain.linearRampToValueAtTime(0, t + len); o.connect(l).connect(e).connect(pad); o.start(t); o.stop(t + len + 0.1); } }); }
  if (t > next) { next = t + (0.45 + Math.random() * 1.4) * (2.4 - vitality * 1.5); if (!quiet && Math.random() < 0.72) { melody = Math.max(0, Math.min(8, melody + (Math.random() * 5 | 0) - 2)); bell(PENTA[melody], 0.045 + vitality * 0.03, 0, 2.6); } }
}
