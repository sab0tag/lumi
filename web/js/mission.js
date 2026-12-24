// Коли мапу пройдено. «Історія» веде до фіналу, «усе знайдено» — для тих, хто любить шукати. Мапа ніколи не зачиняється. Чиста логіка.
import * as W from './world.js';
const helped = (S) => S.chapter.q.filter((v) => v === 2).length;
export const VALLEY = {
  id: 'valley', name: 'Долина Пробудження',
  story: [{ label: 'Камені', need: 3, have: (S) => S.stones.length }, { label: 'Велике Дерево', need: 1, have: (S) => (S.finale ? 1 : 0) }, { label: 'Друзі', need: 3, have: helped }],
  extra: [{ label: 'Спогади', need: W.MEMORIES.length, have: (S) => S.memories.length }, { label: 'Світлячки', need: W.ORBS.length, have: (S) => S.orbs.filter((i) => i < W.ORBS.length).length }],
};
export const rows = (S, list) => list.map(({ label, need, have }) => { const n = Math.min(need, have(S)); return { label, need, have: n, done: n === need }; });
export const storyDone = (S, M = VALLEY) => rows(S, M.story).every((r) => r.done);
export const allFound = (S, M = VALLEY) => storyDone(S, M) && rows(S, M.extra).every((r) => r.done);
