// Книга II має окремий слот lumi.book2.v1 (у сховищі — lumi.book2.v2 зі знімком покоління).
// Збереження йдуть через ту саму чергу, що й Книга I: стара вкладка не перезапише новий прогрес.
import { loadMap, storeMap, wipeMap } from './save.js';
import { allSent, cleanPulses } from './ford-pulse.js';

const VERSION = 2;
const FORD_DONE = 2;

/**
 * Стан одного броду: етап 0/1/2, лічильник заходів і три підтверджені імпульси, без позиції.
 * 0 — до золотого дерева, 1 — струмок перейдено, квест імпульсів активний,
 * 2 — усі три імпульси почуто, мапу пройдено.
 * Зміст 2: старий етап 1 (колишній фінал) став початком квесту імпульсів.
 */
export function fordState(raw) {
  const s = raw && typeof raw === 'object' ? raw : {},
    visits = Number.isSafeInteger(s.visits) && s.visits > 0 ? Math.min(s.visits, 1e6) : 0,
    pulses = cleanPulses(s.pulses);
  let stage = s.stage === 1 || s.stage === FORD_DONE ? s.stage : 0;
  // Старі записи {stage, visits} без pulses читаються як три false.
  if (stage === 0) pulses.fill(false); // до переходу через струмок імпульсів ще немає
  else if (allSent(pulses)) stage = FORD_DONE;
  else if (stage === FORD_DONE) stage = 1; // етап 2 без усіх трьох імпульсів нечинний
  return { stage, visits, pulses };
}

/**
 * Версія, поля й межі перевіряються при кожному читанні; невідомий запис стає порожнім.
 * v1 (лише stage/visits) мігрує у v2 з трьома false. v2 старий клієнт не приймає, тож
 * він не може мовчки перезаписати імпульси своїм v1-станом.
 */
export function book2State(raw) {
  const s = raw && typeof raw === 'object' && (raw.v === 1 || raw.v === VERSION) ? raw : {};
  // v1 не знав pulses: навіть якщо поле випадково є, воно не є частиною старого контракту.
  // Старий v1 знав лише етапи 0 і 1; будь-який інший (зокрема зіпсований 2) стає 0.
  const ford =
    raw?.v === 1 && s.ford && typeof s.ford === 'object'
      ? { stage: s.ford.stage === 1 ? 1 : 0, visits: s.ford.visits }
      : s.ford;
  return { v: VERSION, ford: fordState(ford) };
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
