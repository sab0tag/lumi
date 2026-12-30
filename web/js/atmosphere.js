// Atmospheric 2.0, перший зріз (A2.0-01): атмосферний профіль поляни Великого Дерева.
// Чиста логіка без Three.js, DOM і сховища: рішення ухвалює resolveAtmosphere(), а застосовує Lighting.
import { ATMO } from './config.js';

const T = ATMO.tree;
const base = Object.freeze({
  sun: T.sun, sunI: T.sunI, sky: T.sky, ground: T.ground, hemiI: T.hemiI,
  fog: T.fog, fogDensity: T.fogDensity, mist: T.mist, mistK: T.mistK, ray: T.ray,
});
// Профілі якості не просять того, чого сам профіль не вміє: low/mobile без променів, bloom і AO.
const low = Object.freeze({ ...base, rayK: 1, bloom: null, aoK: 1 });
const medium = Object.freeze({ ...base, rayK: T.rayK, bloom: Object.freeze([...T.bloom]), aoK: 1 });
const high = Object.freeze({ ...base, rayK: T.rayK, bloom: Object.freeze([...T.bloom]), aoK: T.aoK });
export const ATMOSPHERE_PROFILES = Object.freeze({ low, medium, high });

/** Лише точне значення `atmo=tree` у рядку запиту; відсутнє або інше -> false. */
export function atmoFlag(search = '') {
  try { const all = new URLSearchParams(String(search)).getAll('atmo'); return all.length === 1 && all[0] === 'tree'; } catch { return false; }
}

/**
 * Повертає заморожений профіль або null. Профіль статичний (не залежить від часу чи calm),
 * тож reduced-motion не додає руху. Прапорець не зберігається у сховищі.
 */
export function resolveAtmosphere({ flag, finale, dawn, distance, quality, calm, play, walking } = {}) {
  if (flag !== true) return null;
  if (finale !== true || walking === true || play !== true) return null;
  if (!Number.isFinite(dawn) || dawn < T.dawnMin) return null;
  if (!Number.isFinite(distance) || distance < 0 || distance > T.radius) return null;
  return quality === 'high' ? high : quality === 'medium' ? medium : low;
}
