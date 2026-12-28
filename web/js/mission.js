// Коли мапу пройдено. «Історія» веде до фіналу, «усе знайдено» — для тих, хто любить шукати. Мапа ніколи не зачиняється. Чиста логіка.
import * as W from './world.js';
import * as Forest from './forest-world.js';
import * as Night from './night-world.js';
import * as Isles from './isles-world.js';
import * as Village from './village-world.js';
import * as Lk from './lake-world.js';
import { voicesHome, organDone } from './forest.js';
import { homesLit, lanternLit } from './village.js';
const helped = (S) => S.chapter.q.filter((v) => v === 2).length;
export const VALLEY = {
  id: 'valley', name: 'Долина Пробудження',
  story: [{ label: 'Камені', need: 3, have: (S) => S.stones.length }, { label: 'Велике Дерево', need: 1, have: (S) => (S.finale ? 1 : 0) }, { label: 'Друзі', need: 3, have: helped }],
  extra: [{ label: 'Спогади', need: W.MEMORIES.length, have: (S) => S.memories.length }, { label: 'Світлячки', need: W.ORBS.length, have: (S) => S.orbs.filter((i) => i < W.ORBS.length).length }],
};
/** Друга мапа. Дзвіночки та спогади не відчиняють дорогу до озера. */
export const FOREST = { id: 'forest', name: 'Ліс забутих голосів', story: [{ label: 'Голоси', need: 3, have: voicesHome }, { label: 'Дерево-Орган', need: 1, have: (S) => (organDone(S) ? 1 : 0) }], extra: [
  { label: 'Дзвіночки', need: Forest.BELLS.length, have: (S) => S.bells.filter(Boolean).length },
  { label: 'Спогади', need: Forest.MEMORIES.length, have: (S) => S.memories.filter(Boolean).length },
] };
export const LAKE = {
  id: 'lake', name: 'Озеро спогадів', story: [{ label: 'Друзі, яким повернули речі', need: Lk.FRIENDS.length, have: (S) => S.got.filter(Boolean).length }, { label: 'Арка', need: 1, have: (S) => (S.done ? 1 : 0) }],
  extra: [{ label: 'Мушлі', need: Lk.SHELLS.length, have: (S) => S.shells.filter(Boolean).length }, { label: 'Спогади', need: Lk.MEMORIES.length, have: (S) => S.memories.filter(Boolean).length }],
};
export const VILLAGE = { id: 'village', name: 'Селище згаслих ліхтарів', story: [{ label: 'Хатинки', need: 3, have: homesLit }, { label: 'Великий ліхтар', need: 1, have: (S) => (lanternLit(S) ? 1 : 0) }], extra: [
  { label: 'Вогники', need: Village.LIGHTS.length, have: (S) => S.lights.filter(Boolean).length },
  { label: 'Спогади', need: Village.MEMORIES.length, have: (S) => S.memories.filter(Boolean).length },
] };
export const ISLES = { id: 'isles', name: 'Архіпелаг вітрів', story: [{ label: 'Вітряки', need: 3, have: (S) => S.mills.filter(Boolean).length }, { label: 'Арка вітрів', need: 1, have: (S) => (S.arch ? 1 : 0) }], extra: [
  { label: 'Пір’їни', need: Isles.FEATHERS.length, have: (S) => S.feathers.filter(Boolean).length },
  { label: 'Спогади', need: Isles.MEMORIES.length, have: (S) => S.memories.filter(Boolean).length },
] };
export const rows = (S, list) => list.map(({ label, need, have }) => { const n = Math.min(need, have(S)); return { label, need, have: n, done: n === need }; });
export const storyDone = (S, M = VALLEY) => rows(S, M.story).every((r) => r.done);
export const allFound = (S, M = VALLEY) => M.extra.length > 0 && storyDone(S, M) && rows(S, M.extra).every((r) => r.done);
export const NIGHT = { id: 'night', name: 'Країна тихої ночі', story: [
  { label: 'Сузір’я', need: 3, have: s => Math.min(s.stage, 3) },
  { label: 'Місячне дерево', need: 1, have: s => Number(s.stage >= 4) },
  { label: 'Друзі', need: 3, have: s => Math.max(0, s.stage - 4) },
], extra: [
  { label: 'Зорі', need: Night.STARS.length, have: s => s.stars.filter(Boolean).length },
  { label: 'Спогади', need: Night.MEMORIES.length, have: s => s.memories.filter(Boolean).length },
] };
export const HEART = { id: 'heart', name: 'Серце світу', story: [
  { label: 'Голоси', need: 6, have: s => Math.min(s.stage, 6) },
  { label: 'Спільна пісня', need: 1, have: s => Number(s.stage === 7) },
], extra: [] };
