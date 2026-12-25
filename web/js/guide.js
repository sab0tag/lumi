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

/** Без сторін світу: дитина їх іще не знає, напрям показує стрілка. */
export function orbGoal(n, o, p) {
  const { near, lift } = pointer(o, p, 0), count = n === 1 ? 'Залишився 1 світлячок' : `Залишилося ${n} ${n < 5 ? 'світлячки' : 'світлячків'}`;
  return near ? `Світлячок зовсім поруч${lift > 0 ? ', угорі' : lift < 0 ? ', унизу' : ''}` : `${count}. Стрілка веде до ${n === 1 ? 'нього' : 'найближчого'}`;
}
