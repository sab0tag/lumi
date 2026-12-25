// Living World Memory (особистий рівень): що світ пам'ятає про гравця.
import { MEMORY } from './config.js';
import { blankChapter, sanitizeChapter } from './chapter.js';
import { allFound, storyDone } from './mission.js';
import { forestState } from './forest.js';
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
export const load = (kind = 'story') => { const f = kind === 'walk' ? walkState : sanitize; try { return f(JSON.parse(localStorage.getItem(KEYS[kind]))); } catch { return f(null); } };
export const store = (s, kind = 'story') => { try { localStorage.setItem(KEYS[kind], JSON.stringify(s)); return true; } catch { return false; } };
/** Кожна мапа має своє збереження lumi.<мапа>.v1: старі не змінюються, коли додаємо нову. */
export const MAPS = ['forest', 'lake', 'village', 'isles']; const slot = (id) => `lumi.${id}.v1`;
export const loadMap = (id, read) => { try { return read(JSON.parse(localStorage.getItem(slot(id)))); } catch { return read(null); } };
export const storeMap = (id, s) => { try { localStorage.setItem(slot(id), JSON.stringify(s)); return true; } catch { return false; } };
export const wipeMap = (id) => { try { localStorage.removeItem(slot(id)); } catch { /* сховище недоступне */ } };
export const loadForest = () => loadMap('forest', forestState);
export const wipe = () => { MAPS.forEach(wipeMap); try { localStorage.removeItem(KEY); } catch { /* сховище недоступне */ } return blank(); };
/** Режим входу: гостьова прогулянка — лише долина, нічого з сюжету не записується.
 * Належить вкладці, не всьому браузеру: sessionStorage, а не localStorage, інакше гість в одній
 * вкладці замикає штатну гру в іншій і навпаки. Стара версія писала прапорець у спільний localStorage —
 * раз у раз переносимо його в sessionStorage цієї вкладки й прибираємо, щоб він не тримав чужі вкладки замкненими. */
const GUEST_KEY = 'lumi.guest.v1';
const migrateGuest = () => { try { const old = localStorage.getItem(GUEST_KEY); if (old !== null) { localStorage.removeItem(GUEST_KEY); if (sessionStorage.getItem(GUEST_KEY) === null) sessionStorage.setItem(GUEST_KEY, old); } } catch { /* сховище недоступне */ } };
export const isGuest = () => { migrateGuest(); try { return sessionStorage.getItem(GUEST_KEY) === '1'; } catch { return false; } };
export const setGuest = (v) => { migrateGuest(); try { v ? sessionStorage.setItem(GUEST_KEY, '1') : sessionStorage.removeItem(GUEST_KEY); } catch { /* сховище недоступне */ } };
