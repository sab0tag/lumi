// Книга II має окремий слот lumi.book2.v1 (у сховищі — lumi.book2.v2 зі знімком покоління).
// Збереження йдуть через ту саму чергу, що й Книга I: стара вкладка не перезапише новий прогрес.
import { loadMap, storeMap, wipeMap } from './save.js';

const VERSION = 1;
const FORD_DONE = 1;

/** Стан одного броду: лише завершений етап і лічильник заходів, без позиції. */
export function fordState(raw) {
  const s = raw && typeof raw === 'object' ? raw : {},
    visits = Number.isSafeInteger(s.visits) && s.visits > 0 ? Math.min(s.visits, 1e6) : 0;
  return {
    stage: s.stage === FORD_DONE ? FORD_DONE : 0,
    visits,
  };
}

/** Версія, поля й межі перевіряються при кожному читанні; невідомий запис стає порожнім. */
export function book2State(raw) {
  const s = raw && typeof raw === 'object' && raw.v === VERSION ? raw : {};
  return { v: VERSION, ford: fordState(s.ford) };
}

export const loadBook2 = () => loadMap('book2', book2State);
export const storeBook2 = (state, saved = state) => storeMap('book2', book2State(state), saved);
/** Власне скидання Книги II: Книга I, гніздо й інші слоти лишаються без змін. */
export const wipeBook2 = (source, read = book2State) => wipeMap('book2', source, read);
/** Новий захід у брід: збільшує лічильник у вже завантаженому знімку, не створюючи другий об'єкт. */
export const enterBook2 = (saved = loadBook2()) => {
  saved.ford.visits = Math.min(1e6, saved.ford.visits + 1);
  return saved;
};
