// Дороговкази: куди веде Іскра, коли світ прокинувся, а кілька світлячків ще сховані. Без Three.js.
import { GUIDE } from './config.js';

const DIRS = ['на півночі', 'на північному сході', 'на сході', 'на південному сході', 'на півдні', 'на південному заході', 'на заході', 'на північному заході'];
const dist = (o, p) => Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z);

/** Номери незібраних світлячків. */
export const missing = (orbs, got) => orbs.map((_, i) => i).filter((i) => !got.includes(i));

/** Найближчий із незібраних. Поточна ціль тримається, доки інша не стане помітно ближчою, щоб Іскра не металась. */
export function nextOrb(orbs, left, p, cur = -1) {
  if (!left.length || left.length > GUIDE.orbsLeft) return -1;
  const best = left.reduce((a, b) => (dist(orbs[b], p) < dist(orbs[a], p) ? b : a));
  return left.includes(cur) && dist(orbs[cur], p) - dist(orbs[best], p) < GUIDE.switchBy ? cur : best;
}

/** Північ — це -z, схід — +x. */
export const direction = (o, p) => DIRS[((Math.round(Math.atan2(o.x - p.x, p.z - o.z) / (Math.PI / 4)) % 8) + 8) % 8];

export function orbGoal(n, o, p) {
  const count = n === 1 ? 'Залишився 1 світлячок' : `Залишилося ${n} ${n < 5 ? 'світлячки' : 'світлячків'}`, who = n === 1 ? 'Він' : 'Найближчий —', dy = o.y - p.y;
  const where = Math.hypot(o.x - p.x, o.z - p.z) < GUIDE.close ? 'зовсім поруч' : direction(o, p);
  return `${count}. ${who} ${where}${dy > GUIDE.level ? ', вище' : dy < -GUIDE.level ? ', нижче' : ''}`;
}
