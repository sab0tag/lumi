// Дороговкази: куди веде Іскра, коли світ прокинувся, а кілька світлячків ще сховані. Без Three.js.
import { GUIDE } from './config.js';

const dist = (o, p) => Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z);

/** Номери незібраних світлячків. */
export const missing = (orbs, got) => orbs.map((_, i) => i).filter((i) => !got.includes(i));

/** Найближчий із незібраних. Поточна ціль тримається, доки інша не стане помітно ближчою, щоб Іскра не металась. */
export function nextOrb(orbs, left, p, cur = -1) {
  if (!left.length || left.length > GUIDE.orbsLeft) return -1;
  const best = left.reduce((a, b) => (dist(orbs[b], p) < dist(orbs[a], p) ? b : a));
  return left.includes(cur) && dist(orbs[cur], p) - dist(orbs[best], p) < GUIDE.switchBy ? cur : best;
}

/** Стрілка в підказці: a — кут на екрані за годинниковою (0 — вперед, куди дивиться камера), near — ціль поруч, lift — вона вище (1) чи нижче (−1). was — чи була поруч: межа з запасом, щоб значок не блимав. */
export function pointer(o, p, yaw, was = false) {
  const d = Math.hypot(o.x - p.x, o.z - p.z), a = yaw - Math.atan2(o.x - p.x, o.z - p.z), dy = o.y - p.y;
  return { a: Math.atan2(Math.sin(a), Math.cos(a)), near: d < GUIDE.close + (was ? 2 : 0), lift: dy > GUIDE.level ? 1 : dy < -GUIDE.level ? -1 : 0 };
}

/** У скільки разів ширший промінь здалеку: на екрані він лишається помітним за будь-якої відстані. */
export const beamWidth = (d) => Math.min(6, Math.max(1, d / GUIDE.beamAt));

/** З яких потоків летіти до світлячків за краєм долини: номер світлячка → номери потоків у UPDRAFTS. Решта — на суходолі. */
export const VIA = { 20: [1], 21: [1, 2], 22: [1, 2], 23: [3], 24: [3], 25: [4], 26: [4], 27: [1, 2], 28: [1, 2], 29: [4] };

/**
 * Куди вести до світлячка i просто зараз. how: 'go' — просто йти; 'draft' — спершу до потоку вітру; 'rise' — потік підіймає;
 * 'leap' — стрибати з краю; 'fly' — летіти до променя. at — точка для стрілки. was — попереднє how: у польоті порада не повертає назад.
 */
export function route(i, orbs, drafts, p, was = 'go') {
  const o = orbs[i], via = VIA[i], d = Math.hypot(o.x - p.x, o.z - p.z); if (!via || ((p.grounded || was === 'go') && d < GUIDE.same && Math.abs(o.y - p.y) < GUIDE.level)) return { how: 'go', at: o };
  const far = (k) => Math.hypot(drafts[k].x - p.x, drafts[k].z - p.z), u = drafts[via.reduce((a, b) => (far(b) < far(a) ? b : a))], top = { x: u.x, y: u.top, z: u.z };
  const off = Math.hypot(u.x - p.x, u.z - p.z), slip = was === 'rise' && !p.grounded && off < u.r + 3; // трохи знесло з потоку — ще не привід міняти пораду
  if ((p.inDraft && off <= u.r) || slip) return p.y < u.top - GUIDE.leave ? { how: 'rise', at: top } : { how: 'fly', at: o };
  const can = p.y + p.beats * GUIDE.perBeat - d * GUIDE.perMeter + (was === 'leap' ? GUIDE.slack : 0) > o.y;
  if (!p.grounded && (was === 'fly' || was === 'leap')) return { how: 'fly', at: o };
  return can ? { how: p.grounded ? 'leap' : 'fly', at: o } : { how: 'draft', at: { x: u.x, y: u.y0, z: u.z } };
}

const HOW = { draft: Array(2).fill('До цього світлячка треба летіти. Стрілка веде до світлого потоку'), rise: ['Потік несе тебе вгору. Тримай пробіл', 'Потік несе тебе вгору. Тримай крила'], leap: ['Стрибай із краю до золотого променя. Падаєш — натисни пробіл ще раз', 'Стрибай із краю до золотого променя. Падаєш — торкнися крил ще раз'], fly: ['Лети до золотого променя. Падаєш — натисни пробіл ще раз', 'Лети до золотого променя. Падаєш — торкнися крил ще раз'] };

/** Без сторін світу: дитина їх іще не знає, напрям показує стрілка. */
export function orbGoal(n, o, p, how = 'go', touch = false) {
  const { near, lift } = pointer(o, p, 0); if (HOW[how] && !(near && how === 'fly')) return HOW[how][touch ? 1 : 0];
  if (how === 'fly' && p.y > o.y + 1) return touch ? 'Світлячок під тобою. Відпусти крила' : 'Світлячок під тобою. Відпусти пробіл';
  const count = n === 1 ? 'Залишився 1 світлячок' : `Залишилося ${n} ${n < 5 ? 'світлячки' : 'світлячків'}`;
  return near ? `Світлячок зовсім поруч${lift > 0 ? ', угорі' : lift < 0 ? ', унизу' : ''}` : `${count}. Стрілка веде до ${n === 1 ? 'нього' : 'найближчого'}`;
}
