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
// Єдина черга для всього профілю: «Забути все» торкається кількох слотів.
// readwrite-транзакції одного сховища не перетинаються навіть на HTTP без Web Locks.
// Самі дані лишаються у v1. У критичній секції немає await.
let database;
function serial(action) {
  const run = () => { try { recover(); return action(); } catch { return false; } };
  if (typeof window === 'undefined') return run(); // синхронне сховище модульних тестів
  return new Promise((resolve, reject) => {
    const start = db => {
      const tx = db.transaction('writers', 'readwrite');
      let result = false;
      tx.objectStore('writers').get(0).onsuccess = () => { result = run(); };
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => resolve(false);
    };
    if (database) return start(database);
    const open = indexedDB.open('lumi.save.queue', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('writers');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      database = open.result;
      database.onversionchange = () => { open.result.close(); database = null; };
      try { start(database); } catch (error) { reject(error); }
    };
  }).catch(() => { database = null; return false; });
}

// pagehide не може дочекатися черги. Кожна сторінка залишає окремий останній
// знімок. Його приймає інша вкладка або наступне відкриття, лише на тій самій базі.
const pending = 'lumi.exit.';
function recover() {
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const id = localStorage.key(i);
    if (!id?.startsWith(pending)) continue;
    let job;
    try { job = JSON.parse(localStorage.getItem(id)); } catch { continue; }
    if (!job || ![KEY, KEYS.walk, ...MAPS.map(slot)].includes(job.key) || typeof job.next !== 'string') continue;
    if (!changed(job)) localStorage.setItem(job.key, job.next);
    localStorage.removeItem(id);
  }
}
export function saveExit(source, state = source) {
  try {
    const base = snapshots.get(source);
    if (!base || changed(base)) return false;
    const next = JSON.stringify(state);
    if (next === base.raw && !base.writing) return 'unchanged';
    const id = pending + crypto.getRandomValues(new Uint32Array(4)).join('-');
    const { key, raw, generation } = base;
    localStorage.setItem(id, JSON.stringify({ key, raw, generation, next }));
    return 'queued';
  } catch { return false; }
}
function writeSlot(key, state, source) {
  let raw;
  try { raw = JSON.stringify(state); } catch { return false; }
  // Новий об’єкт без знімка може лише створити ще не використаний слот.
  const base = snapshots.get(source) ?? { key, raw: null, generation: null };
  if (base.key !== key) return false;
  snapshots.set(source, base);
  base.writing = (base.writing || 0) + 1;
  return serial(() => {
    base.writing--;
    if (changed(base)) return false;
    localStorage.setItem(key, raw);
    base.raw = raw;
    return true;
  });
}
function clearSlots(keys) {
  // Підготуємо всі позначки до видалення даних: за браку місця прогрес лишається.
  for (const key of keys) localStorage.setItem(epoch(key), String(Number(localStorage.getItem(epoch(key))) + 1));
  for (const key of keys) localStorage.removeItem(key);
}
export const load = (kind = 'story') => readSlot(KEYS[kind], kind === 'walk' ? walkState : sanitize);
export const store = (s, kind = 'story') => writeSlot(KEYS[kind], s, s);
/** Кожна мапа має своє збереження lumi.<мапа>.v1: старі не змінюються, коли додаємо нову. */
export const MAPS = ['forest', 'lake', 'village', 'isles']; const slot = (id) => `lumi.${id}.v1`;
export const loadMap = (id, read) => readSlot(slot(id), read);
// G.state() створює новий об’єкт на кожен запис. Знімок тримаємо на початковому saved.
export const storeMap = (id, s, saved = s) => writeSlot(slot(id), s, saved);
export const wipeMap = (id, source, read) => serial(() => {
  if (source && changed(snapshots.get(source))) return false;
  clearSlots([slot(id)]);
  return read ? loadMap(id, read) : true;
});
export const loadForest = () => loadMap('forest', forestState);
/** Перший постійний слід гравця у світі: місце гнізда біля озера. Окремий ключ, не lumi.lake.v1,
 * тож «Почати знову» (wipeMap) його не чіпає — слід лишається навіть після повторного проходження глави. */
const NEST_KEY = 'lumi.lake.nest.v1';
export const loadLakeNest = () => { try { return sanitizeNest(JSON.parse(localStorage.getItem(NEST_KEY))); } catch { return null; } };
export const storeLakeNest = (pos, source) => serial(() => {
  const valid = sanitizeNest(pos);
  if (!valid || (source && (changed(snapshots.get(source)) || loadLakeNest()))) return false;
  localStorage.setItem(NEST_KEY, JSON.stringify(valid));
  return true;
});
export const wipe = source => serial(() => {
  if (source && changed(snapshots.get(source))) return false;
  clearSlots([...MAPS.map(slot), KEY]);
  localStorage.removeItem(NEST_KEY);
  return load();
});
if (typeof window !== 'undefined') {
  addEventListener('storage', e => {
    if (e.key?.startsWith(pending) && e.newValue) serial(() => true);
  });
  await serial(() => true);
}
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
export const leaveAnyway = () => confirm('Зміни не збережено. Вийти без збереження?');
