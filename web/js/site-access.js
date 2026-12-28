// Місток між каталогом сайту (`catalog.js`) й чинним профілем гравця. Єдине місце сайту, де питають
// право на вхід: саму перевірку робить canEnter() із road.js, тут нічого не вгадується з наявності посилання.
import * as Save from './save.js';
import { road, canEnter, link as roadLink } from './road.js';
import { storyDone } from './mission.js';
import { VALLEY } from './mission.js';
import { PLACES } from './catalog.js';

/** 'guest' — активна гостьова прогулянка цієї вкладки, 'story' — звичайний профіль. */
export const mode = () => (Save.isGuest() ? 'guest' : 'story');

/** Чи можна зайти в місцевість каталогу зараз: allowed/reason — завжди з canEnter(), ніколи з самого факту URL. */
export function placeState(placeId, m = mode()) {
  const valley = Save.load(), stops = road();
  return canEnter(placeId, { valley, stops }, m);
}

/** Посилання на місцевість, якщо туди справді можна — інакше null. from — звідки йдемо (для кнопки "назад"). */
export function placeUrl(placeId, from, m = mode()) {
  if (!placeState(placeId, m).allowed) return null;
  if (placeId === 'valley') return `index.html?from=${from}`;
  const stop = road().find((s) => s.id === placeId);
  return stop ? roadLink(stop, from) : null;
}

/** Чи вже є прогрес у сюжеті — є що продовжувати, а не лише починати. */
export function hasStoryProgress() {
  const v = Save.load();
  return v.visits > 0 || v.stones.length > 0 || v.chapter.q.some((q) => q > 0);
}

/** Чи вже всю книгу I пройдено: долина й кожна мапа дороги. */
export function book1Done() {
  const v = Save.load(), stops = road();
  return storyDone(v, VALLEY) && stops.every((s) => s.done);
}

/** Увійти в гостьову прогулянку: лише ця вкладка, лише долина, сюжетний прогрес не записується. */
export function enterGuest() { Save.setGuest(true); location.href = 'index.html?from=site'; }

/** Увійти в сюжет: з того місця, де гравець зупинився. Гостьовий прапорець цієї вкладки знімаємо явно, а не покладаємось на побічний ефект. */
export function enterStory() { Save.setGuest(false); location.href = 'index.html?from=site'; }

export { PLACES };
