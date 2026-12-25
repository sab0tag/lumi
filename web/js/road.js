// Дорога між мапами: наступна відкривається, коли попередню пройдено. Відкрита мапа вже не зачиняється, доки її пам'ятають. Чиста логіка.
import * as Mission from './mission.js';
import { loadMap } from './save.js';
import { forestState } from './forest.js';
import { lakeState } from './lake.js';
import { villageState } from './village.js';
import { islesState } from './isles.js';
export const STOPS = [
  { id: 'forest', url: 'forest.html', read: forestState, M: Mission.FOREST }, { id: 'lake', url: 'map.html?m=lake', read: lakeState, M: Mission.LAKE },
  { id: 'village', url: 'map.html?m=village', read: villageState, M: Mission.VILLAGE }, { id: 'isles', url: 'map.html?m=isles', read: islesState, M: Mission.ISLES },
];
/** load(id, read) → стан мапи. Повертає зупинки по порядку: чи відкрито, чи вже там були, чи пройдено. */
export function road(load = loadMap) {
  let open = true; return STOPS.map(({ id, url, read, M }) => { const S = load(id, read), done = Mission.storyDone(S, M), seen = S.visits > 0, r = { id, url, M, S, name: M.name, done, seen, open: open || seen }; open = done; return r; });
}
/** Куди веде брама долини: перша відкрита й не пройдена мапа, а коли пройдено все — знову ліс. */
export const ahead = (stops) => stops.find((r) => r.open && !r.done) ?? stops[0];
/** Що відкрилося після мапи id; null — її не пройдено або вона остання. */
export const after = (stops, id) => { const i = stops.findIndex((r) => r.id === id); return stops[i]?.done ? stops[i + 1] ?? null : null; };
export const link = (stop, from) => `${stop.url}${stop.url.includes('?') ? '&' : '?'}from=${from}`;
/** Місцевості, які ще лише задумано: на мапі світу вони під замком. */
export const SOON = [
  { id: 'night', name: 'Країна тихої ночі', tease: 'Там сяють квіти.' },
  { id: 'heart', name: 'Серце світу', tease: 'Там зберуться всі друзі.' },
];
/** Мапа світу. state: done — пройдено, on — уже почато, open — можна йти, shut — спершу треба пройти попередню, soon — ще не зроблено. */
export function atlas(valley, stops) {
  const vDone = Mission.storyDone(valley), all = [{ id: 'valley', name: Mission.VALLEY.name, url: 'index.html?from=atlas', state: vDone ? 'done' : valley.visits > 0 ? 'on' : 'open' }];
  for (const s of stops) { const prev = all.at(-1), can = s.seen || (s.open && prev.state === 'done'); all.push({ id: s.id, name: s.name, url: link(s, 'atlas'), state: s.done ? 'done' : s.seen ? 'on' : can ? 'open' : 'shut', after: prev.name }); }
  return [...all, ...SOON.map((s) => ({ ...s, state: 'soon' }))];
}
/** Де на мапі стоїть Лумі, якщо не сказано інакше: перша місцевість, яку можна пройти, а коли пройдено все — долина. */
export const current = (places) => places.find((p) => p.state === 'on' || p.state === 'open') ?? places[0];
