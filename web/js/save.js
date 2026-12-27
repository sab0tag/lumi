// Living World Memory (особистий рівень): що світ пам'ятає про гравця.
import { MEMORY } from './config.js';
import { blankChapter, sanitizeChapter } from './chapter.js';
import { allFound, storyDone } from './mission.js';
import { forestState } from './forest.js';
import { sanitizeNest } from './lake.js';
const KEY = 'lumi.v1';
const blank = () => ({ v: 1, stones: [], finale: false, memories: [], orbs: [], blossoms: [], bonds: {}, visits: 0, pos: null, mute: false, full: false, forest: false, chapter: blankChapter() });
const ints = (a) => (Array.isArray(a) ? [...new Set(a.filter(Number.isInteger))] : []);
/** Приводить будь-що прочитане зі сховища до безпечного стану. */
export function sanitize(raw) {
  const b = blank(); if (!raw || typeof raw !== 'object' || raw.v !== 1) return b;
  b.stones = ints(raw.stones).filter((i) => i >= 0 && i < 3); b.finale = raw.finale === true && b.stones.length === 3;
  b.memories = ints(raw.memories).filter((i) => i >= 0 && i < 3); b.orbs = ints(raw.orbs).filter((i) => i >= 0 && i < 99);
  if (Array.isArray(raw.blossoms)) b.blossoms = raw.blossoms.filter((f) => Array.isArray(f) && f.length === 3 && f.every(Number.isFinite)).slice(-MEMORY.maxBlossoms);
  if (raw.bonds && typeof raw.bonds === 'object') for (const [k, n] of Object.entries(raw.bonds)) if (Number.isFinite(n)) b.bonds[k] = n;
  b.chapter = sanitizeChapter(raw.chapter);
  b.visits = Number.isFinite(raw.visits) ? raw.visits : 0; b.mute = raw.mute === true; b.full = raw.full === true && allFound(b); b.forest = raw.forest === true && storyDone(b); // full — чи вже святкували повну мапу, forest — чи вже ходили крізь браму
  if (Array.isArray(raw.pos) && raw.pos.length === 3 && raw.pos.every(Number.isFinite)) b.pos = raw.pos;
  return b;
}
const KEYS = { story: KEY, walk: 'lumi.walk.v1' }; // прогулянка має своє сховище й не торкається пригоди
/** Прогулянка для найменших: світ уже прокинувся, збирати й читати нічого не треба; пам'ятаємо лише квіти, друзів і звук. */
export const walkState = (raw) => ({ ...sanitize(raw), stones: [0, 1, 2], finale: true, memories: [0, 1, 2], orbs: [], pos: null, chapter: blankChapter() });
// Знімок належить конкретній грі, не модулю: довідкове читання не оновлює його.
// Окрема позначка скидання розрізняє навіть два однакові старти та порожні слоти.
const snapshots = new WeakMap();
const epoch = key => key + '.reset';
function readSlot(key, decode) {
  let raw, generation;
  try {
    generation = localStorage.getItem(epoch(key));
    raw = localStorage.getItem(key);
  } catch { raw = generation = null; }
  let state;
  try { state = decode(JSON.parse(raw)); } catch { state = decode(null); }
  snapshots.set(state, { key, raw, generation });
  return state;
}
function changed(base) {
  return localStorage.getItem(epoch(base.key)) !== base.generation || localStorage.getItem(base.key) !== base.raw;
}
export function stale(state) {
  const base = snapshots.get(state);
  if (!base) return false;
  try { return changed(base); } catch { return false; }
}
function writeSlot(key, state, source) {
  try {
    const base = snapshots.get(source);
    if (base && (base.key !== key || changed(base))) return false;
    const raw = JSON.stringify(state);
    const generation = localStorage.getItem(epoch(key));
    localStorage.setItem(key, raw);
    snapshots.set(source, { key, raw, generation });
    return true;
  } catch { return false; }
}
function clearSlot(key) {
  try {
    localStorage.removeItem(key);
    localStorage.setItem(epoch(key), String(Number(localStorage.getItem(epoch(key))) + 1));
  } catch { /* сховище недоступне */ }
}
export const load = (kind = 'story') => readSlot(KEYS[kind], kind === 'walk' ? walkState : sanitize);
export const store = (s, kind = 'story') => writeSlot(KEYS[kind], s, s);
/** Кожна мапа має своє збереження lumi.<мапа>.v1: старі не змінюються, коли додаємо нову. */
export const MAPS = ['forest', 'lake', 'village', 'isles']; const slot = (id) => `lumi.${id}.v1`;
export const loadMap = (id, read) => readSlot(slot(id), read);
// G.state() створює новий об’єкт на кожен запис. Знімок тримаємо на початковому saved.
export const storeMap = (id, s, saved = s) => writeSlot(slot(id), s, saved);
export const wipeMap = id => clearSlot(slot(id));
export const loadForest = () => loadMap('forest', forestState);
/** Перший постійний слід гравця у світі: місце гнізда біля озера. Окремий ключ, не lumi.lake.v1,
 * тож «Почати знову» (wipeMap) його не чіпає — слід лишається навіть після повторного проходження глави. */
const NEST_KEY = 'lumi.lake.nest.v1';
export const loadLakeNest = () => { try { return sanitizeNest(JSON.parse(localStorage.getItem(NEST_KEY))); } catch { return null; } };
export const storeLakeNest = (pos) => {
  const valid = sanitizeNest(pos);
  if (!valid) return false;
  try { localStorage.setItem(NEST_KEY, JSON.stringify(valid)); return true; } catch { return false; }
};
export const wipe = () => { MAPS.forEach(wipeMap); clearSlot(KEY); try { localStorage.removeItem(NEST_KEY); } catch { /* сховище недоступне */ } return load(); };
/** Режим входу: гостьова прогулянка — лише долина, нічого з сюжету не записується.
 * Належить вкладці, не всьому браузеру: sessionStorage, а не localStorage, інакше гість в одній
 * вкладці замикає штатну гру в іншій і навпаки. Стара версія писала прапорець у спільний localStorage —
 * цей застарілий ключ лише прибираємо, а не всиновлюємо: сам факт його існування нікого не робить
 * гостем заднім числом, а чинна сесія вкладки (якщо вона вже є в sessionStorage) лишається як є. */
const GUEST_KEY = 'lumi.guest.v1';
const dropOldGuest = () => { try { if (localStorage.getItem(GUEST_KEY) !== null) localStorage.removeItem(GUEST_KEY); } catch { /* сховище недоступне */ } };
export const isGuest = () => { dropOldGuest(); try { return sessionStorage.getItem(GUEST_KEY) === '1'; } catch { return false; } };
export const setGuest = (v) => { dropOldGuest(); try { v ? sessionStorage.setItem(GUEST_KEY, '1') : sessionStorage.removeItem(GUEST_KEY); } catch { /* сховище недоступне */ } };

// Не перезавантажуємо гру автоматично: у вкладці можуть бути незбережені знахідки.
export function watchSave(current, reload = () => location.reload()) {
  const notice = document.createElement('button');
  notice.id = 'save-conflict';
  notice.style.cssText = 'position:fixed;top:12%;left:10%;width:80%;padding:12px;background:#ffd778;color:#33205c;border-radius:20px;height:auto;white-space:normal;z-index:10000;pointer-events:auto';
  notice.textContent = 'Гру змінено в іншій вкладці. Тут зміни не збережуться. Завантажити останню версію?';
  notice.onclick = () => {
    if (confirm('Незбережені зміни в цій вкладці зникнуть. Продовжити?')) reload();
  };
  const check = () => {
    if (stale(current())) {
      if (!notice.isConnected) document.body.append(notice);
    } else notice.remove();
  };
  addEventListener('storage', check);
  addEventListener('visibilitychange', check);
  addEventListener('focus', check);
  check();
  return check;
}
