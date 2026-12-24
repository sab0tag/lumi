// Настрій мешканців: коли моргати, куди дивитися, як хитаються вуха, коли махати лапкою. Чиста логіка, без Three.js.
import { clamp, damp, rng, smooth } from './world.js';
// tempo — жвавість, ears — нахил вух у спокої, calm — середня пауза між витівками (с), voice — висота голосу
export const TEMPER = {
  Рося: { tempo: 0.9, ears: 0.12, calm: 4, voice: 78, likes: ['look', 'groom', 'twitch'] },
  Мох: { tempo: 0.65, ears: 0.5, calm: 6, voice: 66, likes: ['yawn', 'look', 'twitch'] },
  Пух: { tempo: 1.35, ears: -0.05, calm: 2.6, voice: 83, likes: ['twitch', 'look', 'dance'] },
  Клен: { tempo: 1.15, ears: 0.05, calm: 3.4, voice: 71, likes: ['dance', 'look', 'groom'] },
  Зоря: { tempo: 0.8, ears: 0.28, calm: 5, voice: 81, likes: ['look', 'yawn', 'groom'] },
  Сова: { tempo: 0.9, ears: 0, calm: 4, voice: 69, likes: ['look', 'groom', 'yawn'] },
  Іскра: { tempo: 1.2, ears: 0.05, calm: 3, voice: 88, likes: ['look', 'twitch'] },
};
const LONG = { look: 2.6, twitch: 0.7, groom: 2.2, yawn: 1.9, dance: 1.8, wave: 1.7 };
export const neutral = () => ({ earLP: 0, earLR: 0, earRP: 0, earRR: 0, open: 1, happy: 0, mouth: 0, lookX: 0, lookY: 0, pawL: 0, pawR: 0, pawP: 0, footL: 0, footR: 0, footP: 0, tail: 0, cheek: 1, lean: 0 });
export function createMood(name = 'Рося', seed = 1) { return { T: TEMPER[name], r: rng(seed * 97 + 5), t: seed * 1.7, was: false, act: '', at: 0, side: 1, next: 1.5, blink: 1 + seed * 0.4, shut: 0, talk: 0, syll: 0, ear: [{ a: 0, v: 0 }, { a: 0, v: 0 }], pose: neutral() }; }
export const say = (m, text) => { m.talk = clamp(text.length / 22, 1.2, 5.5); m.act = ''; };
/** c: awake 0..1, joy с, dist до Лумі, yaw — кут на неї відносно носа, up — висота, vy — вертикальна швидкість, go — біжить, calls — кличе по допомогу. */
export function stepMood(m, c, dt) {
  const { T, pose: p } = m, woke = c.awake > 0.7, near = c.dist < 9 && Math.abs(c.yaw) < 1.9; let word = false; m.t += dt * T.tempo;
  if (woke && !m.was) { m.act = 'yawn'; m.at = 0; } m.was = woke;
  // що робить зараз: радість і розмова важливіші за дрібні витівки
  if (!woke || c.joy > 0 || m.talk > 0) { if (m.act !== 'yawn' || c.joy > 0 || !woke) m.act = ''; }
  else if (m.act) { m.at += dt; if (m.at > LONG[m.act]) { m.act = ''; m.next = T.calm * (0.6 + m.r() * 0.8); } }
  else if (c.calls && c.dist > 2.8 && c.dist < 26) { m.next -= dt * 2.5; if (m.next <= 0) { m.act = 'wave'; m.at = 0; } }
  else if (!c.go) { m.next -= dt; if (m.next <= 0) { m.act = T.likes[(m.r() * T.likes.length) | 0]; m.at = 0; m.side = m.r() < 0.5 ? -1 : 1; } }
  const k = m.act ? m.at / LONG[m.act] : 0, bell = m.act ? Math.sin(Math.min(1, k) * Math.PI) : 0, on = (a) => (m.act === a ? smooth(0, 0.6, bell) : 0), joy = woke && c.joy > 0 ? 1 : 0;
  // очі: моргають удвічі зрідка поспіль, сміються дужками, сплять
  m.blink -= dt; if (m.blink <= 0) { m.shut = 0.15; m.blink = m.r() < 0.18 ? 0.28 : 2 + m.r() * 3.5; } m.shut = Math.max(0, m.shut - dt);
  const open = !woke || joy || m.shut > 0.04 ? 0 : 1 - on('yawn') * 0.9 - on('groom') * 0.5; p.open = damp(p.open, open, woke ? 26 : 5, dt); p.happy = joy || on('groom') > 0.9 ? 1 : 0;
  // рот: сміх, позіхання або склади розмови
  let mouth = joy ? 0.75 : on('yawn'); if (m.talk > 0) { m.talk -= dt; const s = m.syll; m.syll += dt * 6.2 * T.tempo; if ((s | 0) !== (m.syll | 0)) word = m.r() > 0.12; mouth = Math.abs(Math.sin(m.syll * Math.PI)) * (0.45 + 0.4 * Math.sin(m.syll * 1.7) ** 2); } p.mouth = damp(p.mouth, mouth, 20, dt);
  // погляд: на Лумі, якщо вона поруч, інакше роззирається
  const lx = near ? clamp(c.yaw / 0.9, -1, 1) : on('look') * m.side * Math.sin(Math.min(1, k) * 6.28), ly = near ? clamp(c.up * 0.35, -0.6, 1) : on('look') * 0.3; p.lookX = damp(p.lookX, woke ? lx : 0, 9, dt); p.lookY = damp(p.lookY, woke ? ly : 0, 9, dt);
  // вуха на пружинах: відстають від стрибка, насторожуються поруч із Лумі, опадають уві сні
  const rest = !woke ? 1.15 : joy ? -0.12 : near ? T.ears * 0.4 - 0.1 : T.ears; m.ear.forEach((e, i) => { const s = i ? 1 : -1, tw = m.act === 'twitch' && m.side === s ? Math.sin(m.at * 34) * 0.32 * (1 - k) : 0, goal = rest + tw + clamp(c.vy * 0.13, -0.6, 0.75) + on('yawn') * 0.5 + Math.sin(m.t * 1.3 + i) * 0.035; for (let n = 0, h = Math.min(dt, 0.1) / 4; n < 4; n++) { e.v += ((goal - e.a) * 190 - e.v * 13) * h; e.a += e.v * h; } });
  p.earLP = m.ear[0].a; p.earRP = m.ear[1].a; const roll = !woke ? 0.35 : joy ? Math.sin(m.t * 9) * 0.12 : near ? -0.05 : 0.04; p.earLR = damp(p.earLR, roll - p.lookX * 0.1, 8, dt); p.earRR = damp(p.earRR, roll + p.lookX * 0.1, 8, dt);
  // лапки: махає, вмивається, потягується, радіє
  const wag = Math.sin(m.at * 13) * 0.38, dance = on('dance'), up = joy ? 2.1 + Math.sin(m.t * 12) * 0.3 : 0, talk = m.talk > 0 ? 0.35 + 0.3 * Math.sin(m.syll * 1.3) : 0;
  p.pawL = damp(p.pawL, up + on('yawn') * 2 + talk + dance * (1 + Math.sin(m.at * 9)) * 0.7, 13, dt); p.pawR = damp(p.pawR, up + on('yawn') * 2 + on('wave') * (2.2 + wag) + talk * 0.8 + dance * (1 - Math.sin(m.at * 9)) * 0.7, 13, dt); p.pawP = damp(p.pawP, on('groom') * (1.5 + Math.sin(m.at * 11) * 0.3) + (c.go ? 0.3 : 0), 12, dt);
  // ніжки підбираються в стрибку, хвостик тремтить, щічки рум'яніють
  const air = clamp(c.air * 2.2); p.footL = damp(p.footL, air * 0.05 + dance * Math.max(0, Math.sin(m.at * 9)) * 0.09, 18, dt); p.footR = damp(p.footR, air * 0.05 + dance * Math.max(0, -Math.sin(m.at * 9)) * 0.09, 18, dt); p.footP = damp(p.footP, clamp(c.vy * 0.12, -0.5, 0.7), 14, dt);
  p.tail = Math.sin(m.t * (joy ? 26 : 9)) * (joy ? 1 : near && woke ? 0.4 : 0); p.cheek = damp(p.cheek, joy || m.talk > 0 ? 1.3 : 1, 6, dt); p.lean = damp(p.lean, dance * Math.sin(m.at * 9) * 0.16 + on('look') * m.side * 0.07 + (m.act === 'wave' ? -0.08 : 0), 9, dt);
  return word;
}
